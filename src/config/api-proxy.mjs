import {createHash,createHmac,randomBytes} from 'node:crypto'
export const cap=4000000
const methods=new Set(['GET','HEAD','POST','PATCH','OPTIONS'])
const requestHeaders=['cookie','origin','x-caresync','content-type','accept']
const responseHeaders=['content-type','content-language','vary','retry-after','ratelimit','ratelimit-policy','ratelimit-limit','ratelimit-remaining','ratelimit-reset','strict-transport-security','x-content-type-options','x-frame-options','referrer-policy','content-security-policy','cross-origin-resource-policy','access-control-allow-origin','access-control-allow-credentials','access-control-allow-headers','access-control-allow-methods','access-control-expose-headers']
function origin(value,suffix){
  const url=URL.parse(value??'')
  if(!url||url.origin!==value||url.protocol!=='https:'||url.port||url.username||url.password||
      !new RegExp('^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.'+suffix.replace('.','\\.')+'$').test(url.hostname))
    throw Error('Invalid staging origin')
  return url.origin
}
export function proxyConfig(env=process.env){
  if(env.NEXT_PUBLIC_CARESYNC_ENV!=='staging'||env.NEXT_PUBLIC_API_URL!=='/api')throw Error('Explicit staging configuration required')
  const frontend=origin(env.CARESYNC_STAGING_ORIGIN,'vercel.app')
  const upstream=origin(env.CARESYNC_RENDER_ORIGIN,'onrender.com')
  const secret=env.CARESYNC_PROXY_SECRET
  if(!secret||!/^[A-Za-z0-9_-]{43,128}$/.test(secret)||new Set(secret).size<16)throw Error('Invalid proxy secret')
  return {frontend,upstream,secret}
}
export function targetPath(path){
  // Application route identifiers use URL-safe ASCII; query encoding remains byte-preserved.
  const [pathname]=path.split('?')
  if(!/^\/api(?:\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)+$/.test(pathname)||
    /[\x00-\x20\x7f#\\]/.test(path)||/%(?![0-9a-f]{2})/i.test(path))throw Error('Invalid API path')
  return path
}
export function proofHeaders(secret,method,path,body,headers,now=Date.now(),nonce=randomBytes(16).toString('hex')){
  const ts=String(now)
  const payload=JSON.stringify([method,path,ts,nonce,createHash('sha256').update(body).digest('hex'),...requestHeaders.map(k=>headers.get(k)||'')])
  return {'x-caresync-proxy-time':ts,'x-caresync-proxy-nonce':nonce,'x-caresync-proxy-proof':createHmac('sha256',secret).update(payload).digest('hex')}
}
const noStore={'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store'}
function error(status){return Response.json({success:false,message:'Request unavailable'},{status,headers:noStore})}
async function bytes(stream,limit,signal){
  if(!stream)return new Uint8Array()
  const reader=stream.getReader(),chunks=[];let size=0
  const abort=()=>void reader.cancel().catch(()=>{})
  signal.addEventListener('abort',abort,{once:true})
  try{
    while(true){
      signal.throwIfAborted()
      const {done,value}=await reader.read()
      signal.throwIfAborted()
      if(done)break
      size+=value.byteLength
      if(size>limit){void reader.cancel().catch(()=>{});throw new RangeError('Payload too large')}
      chunks.push(value)
    }
    return Buffer.concat(chunks,size)
  }finally{signal.removeEventListener('abort',abort);reader.releaseLock()}
}
export async function forward(request,settings,send=fetch,timeoutMs=15000){
  if(!methods.has(request.method))return new Response(null,{status:405,headers:{...noStore,Allow:[...methods].join(', ')}})
  const url=new URL(request.url)
  // Next may synthesize its Request URL from the internal listener. Host is only
  // checked against the fixed public host; neither Host nor URL selects the upstream.
  const host=request.headers.get('host')
  if(host!==null?host!==new URL(settings.frontend).host:url.origin!==settings.frontend)return error(403)
  let path
  try{path=targetPath(url.pathname+url.search)}catch{return error(400)}
  if(request.headers.has('content-encoding'))return error(415)
  const declared=request.headers.get('content-length')
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>cap))return error(413)
  const timeout=AbortSignal.timeout(timeoutMs),signal=AbortSignal.any([timeout,request.signal])
  try{
    signal.throwIfAborted()
    const body=await bytes(request.body,cap,signal)
    if(declared!==null&&Number(declared)!==body.byteLength)return error(400)
    if(['GET','HEAD'].includes(request.method)&&body.byteLength)return error(400)
    const headers=new Headers({accept:'*/*'})
    for(const k of requestHeaders){const v=request.headers.get(k);if(v!==null)headers.set(k,v)}
    for(const [k,v] of Object.entries(proofHeaders(settings.secret,request.method,path,body,headers)))headers.set(k,v)
    const upstream=await send(settings.upstream+path,{method:request.method,headers,body:body.byteLength?body:undefined,signal,cache:'no-store',redirect:'manual'})
    const out=new Headers(noStore)
    for(const k of responseHeaders){const v=upstream.headers.get(k);if(v!==null)out.set(k,v)}
    for(const c of upstream.headers.getSetCookie())out.append('set-cookie',c)
    const location=upstream.headers.get('location')
    if(location){
      const next=URL.parse(location,settings.frontend)
      // Only the application-owned frontend is permitted; no callback/provider activation.
      if(!next||next.origin!==settings.frontend||next.username||next.password||!['/login','/account','/dashboard/patient'].includes(next.pathname)){
        await upstream.body?.cancel();return error(502)
      }
      out.set('location',next.href)
    }
    if(request.method==='HEAD'||[204,205,304].includes(upstream.status)){await upstream.body?.cancel();return new Response(null,{status:upstream.status,headers:out})}
    // Bound both directions; discard stale transfer/content length and encoding headers.
    let responseBody
    try{responseBody=await bytes(upstream.body,cap,signal)}catch(e){if(e instanceof RangeError)return error(502);throw e}
    return new Response(responseBody,{status:upstream.status,headers:out})
  }catch(e){return error(timeout.aborted?504:request.signal.aborted?499:e instanceof RangeError?413:502)}
}
export async function publicRead(path,settings,send=fetch){
  const p=targetPath('/api'+path)
  if(!/^\/api\/(?:specialists(?:\/[A-Za-z0-9_-]+)?|clinics)(?:\?|$)/.test(p))throw Error('Unsupported public read')
  return forward(new Request(settings.frontend+p),settings,send,6000)
}
