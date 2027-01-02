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
async function waitForRetry(ms,signals){
  const signal=AbortSignal.any(signals.filter(Boolean))
  signal.throwIfAborted()
  await new Promise((resolve,reject)=>{
    let timer
    const cleanup=()=>{
      clearTimeout(timer)
      signal.removeEventListener('abort',onAbort)
    }
    const onAbort=()=>{
      cleanup()
      reject(signal.reason??Error('Aborted'))
    }
    timer=setTimeout(()=>{cleanup();resolve()},ms)
    signal.addEventListener('abort',onAbort,{once:true})
    if(signal.aborted)onAbort()
  })
}

const transientStatuses=new Set([502,503,504])
const retryDelays=[1000,2000]
const transientNetworkCodes=new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAI_AGAIN',
  'ETIMEDOUT',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_SOCKET'
])
function isTransientNetworkError(value){
  if(!(value instanceof TypeError))return false
  let cause=value.cause
  for(let depth=0;cause&&typeof cause==='object'&&depth<4;depth++,cause=cause.cause){
    if(typeof cause.code==='string'&&transientNetworkCodes.has(cause.code))return true
  }
  return false
}

function validGoogleAuthorization(next,settings){
  const names=[...next.searchParams.keys()].sort()
  const expected=['client_id','redirect_uri','response_type','scope','state'].sort()
  const state=next.searchParams.get('state')??''
  return next.protocol==='https:'&&next.origin==='https://accounts.google.com'&&
    next.pathname==='/o/oauth2/v2/auth'&&!next.username&&!next.password&&!next.hash&&
    names.length===expected.length&&names.every((name,index)=>name===expected[index])&&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(state)&&
    (next.searchParams.get('client_id')??'').length>0&&
    (next.searchParams.get('client_id')??'').length<=255&&
    next.searchParams.get('redirect_uri')===settings.frontend+'/api/auth/google/callback'&&
    next.searchParams.get('response_type')==='code'&&
    next.searchParams.get('scope')==='openid email profile'
}

export async function forward(request,settings,send=fetch,timeoutMs){
  if(!methods.has(request.method))return new Response(null,{status:405,headers:{...noStore,Allow:[...methods].join(', ')}})
  const url=new URL(request.url)
  const host=request.headers.get('host')
  if(host!==null?host!==new URL(settings.frontend).host:url.origin!==settings.frontend)return error(403)
  let path
  try{path=targetPath(url.pathname+url.search)}catch{return error(400)}
  if(request.headers.has('content-encoding'))return error(415)
  const declared=request.headers.get('content-length')
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>cap))return error(413)

  const safeRead=['GET','HEAD'].includes(request.method)
  const automaticRecovery=safeRead&&timeoutMs===undefined
  const attemptTimeoutMs=timeoutMs??(safeRead?28000:15000)
  const budgetMs=automaticRecovery?90000:attemptTimeoutMs
  const maxAttempts=automaticRecovery?3:1
  const started=Date.now()
  const budgetSignal=automaticRecovery?AbortSignal.timeout(budgetMs):undefined
  const bodyTimeout=AbortSignal.timeout(budgetMs)

  try{
    const bodySignal=AbortSignal.any([bodyTimeout,request.signal])
    const body=await bytes(request.body,cap,bodySignal)
    if(declared!==null&&Number(declared)!==body.byteLength)return error(400)
    if(safeRead&&body.byteLength)return error(400)

    for(let attempt=0;attempt<maxAttempts;attempt++){
      if(request.signal.aborted)return error(499)

      const remaining=budgetMs-(Date.now()-started)
      if(remaining<=0||budgetSignal?.aborted)return error(504)

      const timeout=AbortSignal.timeout(Math.max(1,Math.min(attemptTimeoutMs,remaining)))
      const signals=[timeout,request.signal]
      if(budgetSignal)signals.push(budgetSignal)
      const signal=AbortSignal.any(signals)

      let upstream
      try{
        const headers=new Headers({accept:'*/*'})
        for(const k of requestHeaders){
          const v=request.headers.get(k)
          if(v!==null)headers.set(k,v)
        }

        // Generate a completely fresh HMAC proof for every attempt.
        for(const [k,v] of Object.entries(
          proofHeaders(settings.secret,request.method,path,body,headers)
        )){
          headers.set(k,v)
        }

        upstream=await send(settings.upstream+path,{
          method:request.method,
          headers,
          body:body.byteLength?body:undefined,
          signal,
          cache:'no-store',
          redirect:'manual'
        })
      }catch(e){
        if(request.signal.aborted)return error(499)
        if(e instanceof RangeError)return error(413)

        const timedOut=timeout.aborted||budgetSignal?.aborted

        const retryable=timedOut||isTransientNetworkError(e)

        if(automaticRecovery&&retryable&&attempt<maxAttempts-1){
          try{
            await waitForRetry(retryDelays[attempt],[request.signal,budgetSignal])
          }catch{
            return error(request.signal.aborted?499:504)
          }
          continue
        }

        return error(timedOut?504:502)
      }

      // Retry only safe reads on explicitly transient upstream statuses.
      if(automaticRecovery&&transientStatuses.has(upstream.status)&&attempt<maxAttempts-1){
        if(upstream.body)await upstream.body.cancel().catch(()=>{})
        try{
          await waitForRetry(retryDelays[attempt],[request.signal,budgetSignal])
        }catch{
          return error(request.signal.aborted?499:504)
        }
        continue
      }
      const out=new Headers(noStore)
      for(const k of responseHeaders){
        const v=upstream.headers.get(k)
        if(v!==null)out.set(k,v)
      }
      for(const c of upstream.headers.getSetCookie())out.append('set-cookie',c)

      const location=upstream.headers.get('location')
      if(location){
        const next=URL.parse(location,settings.frontend)
        const localRedirect=!!next&&next.origin===settings.frontend&&!next.username&&!next.password&&
          ['/login','/account','/dashboard/patient'].includes(next.pathname)
        const googleRedirect=!!next&&request.method==='GET'&&upstream.status===302&&
          validGoogleAuthorization(next,settings)
        if(!localRedirect&&!googleRedirect){
          await upstream.body?.cancel()
          return error(502)
        }
        out.set('location',next.href)
      }

      if(request.method==='HEAD'||[204,205,304].includes(upstream.status)){
        await upstream.body?.cancel()
        return new Response(null,{status:upstream.status,headers:out})
      }

      let responseBody
      try{
        responseBody=await bytes(upstream.body,cap,signal)
      }catch(e){
        if(e instanceof RangeError)return error(502)
        if(request.signal.aborted)return error(499)

        const timedOut=timeout.aborted||budgetSignal?.aborted

        const retryable=timedOut||isTransientNetworkError(e)

        if(automaticRecovery&&retryable&&attempt<maxAttempts-1){
          try{
            await waitForRetry(retryDelays[attempt],[request.signal,budgetSignal])
          }catch{
            return error(request.signal.aborted?499:504)
          }
          continue
        }
        return error(timedOut?504:502)
      }

      return new Response(responseBody,{status:upstream.status,headers:out})
    }

    return error(504)
  }catch(e){
    return error(bodyTimeout.aborted?504:request.signal.aborted?499:e instanceof RangeError?413:502)
  }
}
export async function publicRead(path,settings,send=fetch){
  const p=targetPath('/api'+path)
  if(!/^\/api\/(?:specialists(?:\/[A-Za-z0-9_-]+)?|clinics)(?:\?|$)/.test(p))throw Error('Unsupported public read')
  return forward(new Request(settings.frontend+p),settings,send)
}
