import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {forward} from '../src/config/api-proxy.mjs'

const settings={
  frontend:'https://caresync-fixture.vercel.app',
  upstream:'https://caresync-fixture.onrender.com',
  secret:'A'.repeat(43)
}
function authorizationUrl(overrides={}){
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth')
  const values={
    state:randomUUID(),
    client_id:'fixture-client-id.apps.googleusercontent.com',
    redirect_uri:settings.frontend+'/api/auth/google/callback',
    response_type:'code',
    scope:'openid email profile',
    ...overrides
  }
  for(const [key,value] of Object.entries(values)){
    if(Array.isArray(value))for(const entry of value)url.searchParams.append(key,entry)
    else if(value!==null)url.searchParams.set(key,value)
  }
  return url.href
}
const getRequest=()=>new Request(settings.frontend+'/api/auth/google')
const redirect=location=>forward(getRequest(),settings,async()=>new Response(null,{status:302,headers:{Location:location}}))

test('Google OAuth authorization redirect is forwarded only to the exact approved endpoint and callback',async()=>{
  const location=authorizationUrl()
  const response=await redirect(location)
  assert.equal(response.status,302)
  assert.equal(response.headers.get('location'),location)
  assert.match(response.headers.get('cache-control'),/no-store/)
})

test('Google OAuth redirect rejects lookalike hosts, paths, callback destinations and query manipulation',async()=>{
  const invalid=[
    authorizationUrl().replace('https://accounts.google.com/','https://accounts.google.com.evil.example/'),
    authorizationUrl().replace('/o/oauth2/v2/auth','/o/oauth2/v2/authorize'),
    authorizationUrl({redirect_uri:'https://attacker.example/callback'}),
    authorizationUrl().replace('response_type=code','response_type=token'),
    authorizationUrl().replace('scope=openid+email+profile','scope=openid+email'),
    authorizationUrl().replace('https://accounts.google.com','http://accounts.google.com'),
    authorizationUrl({state:'not-a-random-state'}),
    authorizationUrl({state:[randomUUID(),randomUUID()]}),
    authorizationUrl({extra:'unexpected'}),
    authorizationUrl().replace('https://accounts.google.com','https://user:pass@accounts.google.com')
  ]
  for(const location of invalid){
    const response=await redirect(location)
    assert.equal(response.status,502,location)
    assert.equal(response.headers.get('location'),null)
  }
})

test('external OAuth redirects are restricted to GET 302 responses',async()=>{
  const location=authorizationUrl()
  const post=new Request(settings.frontend+'/api/auth/google',{method:'POST',body:'{}'})
  const wrongMethod=await forward(post,settings,async()=>new Response(null,{status:302,headers:{Location:location}}))
  assert.equal(wrongMethod.status,502)
  const wrongStatus=await forward(getRequest(),settings,async()=>new Response(null,{status:303,headers:{Location:location}}))
  assert.equal(wrongStatus.status,502)
})

test('same-origin authentication completion redirects remain available',async()=>{
  const location=settings.frontend+'/account?google=linked'
  const response=await redirect(location)
  assert.equal(response.status,302)
  assert.equal(response.headers.get('location'),location)
})
