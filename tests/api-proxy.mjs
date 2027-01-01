import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes,randomUUID} from 'node:crypto'
import {forward,publicRead,proxyConfig,proofHeaders,cap} from '../src/config/api-proxy.mjs'
import {stagingEnv,stagingClient} from '../../CareSync-Server/tests/staging-fixture.mjs'
import {createApp} from '../../CareSync-Server/src/app.ts'
import {config} from '../../CareSync-Server/src/config.ts'
import {memory} from '../../CareSync-Server/tests/store.mjs'
import {once} from 'node:events'
const env=stagingEnv(),settings=proxyConfig({NEXT_PUBLIC_CARESYNC_ENV:'staging',NEXT_PUBLIC_API_URL:'/api',CARESYNC_STAGING_ORIGIN:stagingClient,CARESYNC_RENDER_ORIGIN:'https://fixture.onrender.com',CARESYNC_PROXY_SECRET:env.CARESYNC_PROXY_SECRET})
test('signed actual Express upstream: session, revocation, recovery, CSRF, public SSR read, spoof and direct bypass',async t=>{
  const store=memory(),server=createApp(config(env),store,undefined,async()=>{}).listen(0,'127.0.0.1')
  await once(server,'listening');t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()}))
  const local='http://127.0.0.1:'+server.address().port
  const send=(url,init)=>{assert.ok(url.startsWith(settings.upstream+'/api/'));return fetch(local+url.slice(settings.upstream.length),init)}
  const call=(path,body,cookie='',extra={})=>forward(new Request(settings.frontend+'/api'+path,{method:body?'POST':'GET',headers:{...(body?{Origin:settings.frontend,'Content-Type':'application/json','X-CareSync':'1'}:{}),...(cookie?{Cookie:cookie}:{}),...extra},...(body?{body:JSON.stringify(body)}:{})}),settings,send)
  const credentials={email:'fixture@example.test',password:randomUUID()+'Aa'}
  assert.equal((await call('/auth/register',{...credentials,fullName:'Synthetic Fixture User'})).status,201)
  const login=await call('/auth/login',credentials);assert.equal(login.status,200)
  assert.match(login.headers.get('cache-control'),/no-store/)
  const [header]=login.headers.getSetCookie();for(const flag of ['__Host-caresync=','Secure','HttpOnly','SameSite=Lax','Path=/'])assert.ok(header.includes(flag));assert.doesNotMatch(header,/Domain=/i)
  const cookie=header.split(';')[0]
  assert.equal((await call('/auth/me',undefined,cookie,{'X-Forwarded-For':'1.2.3.4','X-CareSync-Proxy-Proof':'fake'})).status,200)
  assert.equal((await call('/auth/me')).status,401)
  assert.equal((await call('/auth/logout',{},cookie,{Origin:'https://other.example'})).status,403)
  assert.equal((await call('/auth/logout',{},cookie,{'X-CareSync':'0'})).status,403)
  assert.equal((await call('/auth/forgot-password',{email:credentials.email})).status,503)
  assert.equal((await call('/capabilities').then(r=>r.json())).data.recovery,false)
  const logout=await call('/auth/logout',{},cookie);assert.equal(logout.status,200);assert.match(logout.headers.getSetCookie()[0],/Expires=Thu, 01 Jan 1970/)
  assert.equal((await call('/auth/me',undefined,cookie)).status,401)
  assert.equal((await fetch(local+'/api/auth/me',{headers:{Cookie:cookie}})).status,403)
  assert.equal((await fetch(local+'/api/ready')).status,200)
  assert.equal((await publicRead('/clinics',settings,send)).status,200)
  assert.equal((await call('/auth/google')).status,302)
  const h=new Headers({Accept:'*/*'})
  for(const [k,v] of Object.entries(proofHeaders(settings.secret,'GET','/api/capabilities',Buffer.alloc(0),h)))h.set(k,v)
  assert.equal((await fetch(local+'/api/capabilities',{headers:h})).status,200)
  assert.equal((await fetch(local+'/api/capabilities',{headers:h})).status,403)
  assert.equal((await fetch(local+'/api/auth/me',{headers:h})).status,403)
})
test('transport contract: repeated query, method/body, multiple cookies, headers, status and no cache',async()=>{
 const req=new Request(settings.frontend+'/api/appointments?q=a%20b&q=c%2Fd',{method:'PATCH',headers:{'Content-Type':'application/json',Origin:settings.frontend,'X-CareSync':'1',Cookie:'session=synthetic','X-Forwarded-For':'1.2.3.4','X-CareSync-Proxy-Proof':'bad'},body:'{"a": 1}'})
 const result=await forward(req,settings,async(url,init)=>{
  assert.equal(url,settings.upstream+'/api/appointments?q=a%20b&q=c%2Fd');assert.equal(init.method,'PATCH');assert.equal(Buffer.from(init.body).toString(),'{"a": 1}')
  assert.equal(init.headers.get('cookie'),'session=synthetic');assert.equal(init.headers.get('origin'),settings.frontend);assert.equal(init.headers.has('host'),false);assert.equal(init.headers.has('x-forwarded-for'),false);assert.notEqual(init.headers.get('x-caresync-proxy-proof'),'bad')
  const h=new Headers({'Retry-After':'10','RateLimit-Remaining':'0','Cache-Control':'public, max-age=999','Content-Length':'999'})
  h.append('Set-Cookie','one=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure; HttpOnly; SameSite=Lax; Path=/')
  h.append('Set-Cookie','two=value; Secure; HttpOnly; SameSite=Lax; Path=/')
  return new Response('fixture',{status:429,headers:h})
 })
 assert.equal(result.status,429);assert.equal(result.headers.getSetCookie().length,2);assert.match(result.headers.getSetCookie()[0],/Thu, 01 Jan/)
 assert.match(result.headers.get('cache-control'),/no-store/);assert.equal(result.headers.has('content-length'),false);assert.equal(result.headers.get('retry-after'),'10')
})
test('safe GET retries transient responses with fresh HMAC proofs',async()=>{
  const seen=[]
  const result=await forward(
    new Request(settings.frontend+'/api/capabilities'),
    settings,
    async(url,init)=>{
      seen.push({
        timestamp:init.headers.get('x-caresync-proxy-time'),
        nonce:init.headers.get('x-caresync-proxy-nonce'),
        proof:init.headers.get('x-caresync-proxy-proof')
      })
      if(seen.length===1)return new Response('warming',{status:503})
      return Response.json({success:true})
    }
  )
  assert.equal(result.status,200)
  assert.equal(seen.length,2)
  assert.notEqual(seen[0].nonce,seen[1].nonce)
  assert.notEqual(seen[0].proof,seen[1].proof)
  assert.ok(Number(seen[1].timestamp)>Number(seen[0].timestamp))
})

test('write requests and authorization failures are never automatically retried',async()=>{
  let postCalls=0
  const post=new Request(settings.frontend+'/api/auth/register',{
    method:'POST',
    headers:{
      Origin:settings.frontend,
      'Content-Type':'application/json',
      'X-CareSync':'1'
    },
    body:'{}'
  })
  const postResult=await forward(post,settings,async()=>{
    postCalls++
    return new Response('warming',{status:503})
  })
  assert.equal(postResult.status,503)
  assert.equal(postCalls,1)

  let deniedCalls=0
  const denied=await forward(
    new Request(settings.frontend+'/api/capabilities'),
    settings,
    async()=>{
      deniedCalls++
      return new Response('denied',{status:401})
    }
  )
  assert.equal(denied.status,401)
  assert.equal(deniedCalls,1)
})
test('only known transient network errors retry and retry attempts are bounded',async()=>{
  const makeRequest=()=>new Request(settings.frontend+'/api/capabilities')

  let networkCalls=0
  const recovered=await forward(makeRequest(),settings,async()=>{
    networkCalls++
    if(networkCalls===1){
      throw new TypeError('fetch failed',{cause:{code:'ECONNRESET'}})
    }
    return Response.json({success:true})
  })

  assert.equal(recovered.status,200)
  assert.equal(networkCalls,2)

  let bodyCalls=0
  const bodyRecovered=await forward(makeRequest(),settings,async()=>{
    bodyCalls++
    if(bodyCalls===1){
      const body=new ReadableStream({
        start(controller){
          controller.error(new TypeError('terminated',{cause:{code:'UND_ERR_SOCKET'}}))
        }
      })
      return new Response(body,{status:200})
    }
    return Response.json({success:true})
  })

  assert.equal(bodyRecovered.status,200)
  assert.equal(bodyCalls,2)

  let permanentBodyCalls=0
  const permanentBody=await forward(makeRequest(),settings,async()=>{
    permanentBodyCalls++
    const body=new ReadableStream({
      start(controller){
        controller.error(Error('permanent body failure'))
      }
    })
    return new Response(body,{status:200})
  })

  assert.equal(permanentBody.status,502)
  assert.equal(permanentBodyCalls,1)

  let permanentCalls=0
  const permanent=await forward(makeRequest(),settings,async()=>{
    permanentCalls++
    throw Error('permanent configuration error')
  })

  assert.equal(permanent.status,502)
  assert.equal(permanentCalls,1)

  let limitedCalls=0
  const limited=await forward(makeRequest(),settings,async()=>{
    limitedCalls++
    return new Response('gateway',{status:502,headers:{'retry-after':'7'}})
  })

  assert.equal(limited.status,502)
  assert.equal(limitedCalls,3)
  assert.equal(await limited.text(),'gateway')
  assert.equal(limited.headers.get('retry-after'),'7')
})
test('limits, no external redirects, timeout, cancellation and errors',async()=>{
 const r=(path='/api/health',init)=>new Request(settings.frontend+path,init)
 const send=()=>{throw Error('unexpected upstream')}
 assert.equal((await forward(r('/api/health',{method:'DELETE'}),settings,send)).status,405)
 assert.equal((await forward(r('/api/x%2fy'),settings,send)).status,400)
 assert.equal((await forward(new Request('https://evil.example/api/health'),settings,send)).status,403)
 assert.equal((await forward(r('/api/health',{headers:{Host:'foreign.example'}}),settings,send)).status,403)
 assert.equal((await forward(r('/api/auth/login',{method:'POST',body:new Uint8Array(cap+1)}),settings,send)).status,413)
 assert.equal((await forward(r(),settings,async()=>new Response(null,{status:302,headers:{Location:'https://evil.example'}}))).status,502)
 assert.equal((await forward(r(),settings,async()=>{throw Error('private error')})).status,502)
 assert.equal((await forward(r(),settings,async(_u,{signal})=>new Promise((_,reject)=>{signal.addEventListener('abort',()=>reject(signal.reason));setTimeout(()=>reject(Error('fixture deadline')),100).unref()}),10)).status,504)
 const controller=new AbortController();controller.abort()
 assert.equal((await forward(r('/api/health',{signal:controller.signal}),settings,send)).status,499)
 assert.equal((await forward(r(),settings,async()=>new Response(null,{status:503}))).status,503)
})
