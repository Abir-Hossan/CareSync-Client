import {test} from 'node:test'
import assert from 'node:assert/strict'
import {apiBase} from '../src/config/api.mjs'
import {proxyConfig,targetPath} from '../src/config/api-proxy.mjs'
import {randomBytes} from 'node:crypto'
const env={NEXT_PUBLIC_CARESYNC_ENV:'staging',NEXT_PUBLIC_API_URL:'/api',CARESYNC_STAGING_ORIGIN:'https://fixture.vercel.app',CARESYNC_RENDER_ORIGIN:'https://fixture.onrender.com',CARESYNC_PROXY_SECRET:randomBytes(32).toString('base64url')}
test('hosted staging only uses relative /api; local HTTP loopback retained',()=>{
  assert.equal(apiBase('/api','staging',true),'/api')
  assert.equal(apiBase('http://127.0.0.1:4000/api','local',false),'http://127.0.0.1:4000/api')
  for(const x of ['','/api/','//api','https://foreign.example/api','http://127.0.0.1:4000/api'])assert.throws(()=>apiBase(x,'staging',true))
  assert.throws(()=>apiBase('/api',undefined,true))
  assert.throws(()=>apiBase('http://example.test/api','local',false))
})
test('only canonical configured provider origins, strict paths and secret',()=>{
  assert.equal(proxyConfig(env).upstream,env.CARESYNC_RENDER_ORIGIN)
  for(const x of ['https://evil.example','http://fixture.onrender.com','https://127.0.0.1','https://fixture.onrender.com.evil.test','https://fixture.onrender.com:444','https://u@fixture.onrender.com','https://fixture.onrender.com/','https://fixture.onrender.com?x=1'])assert.throws(()=>proxyConfig({...env,CARESYNC_RENDER_ORIGIN:x}))
  assert.throws(()=>proxyConfig({...env,CARESYNC_PROXY_SECRET:''}))
  assert.throws(()=>proxyConfig({...env,CARESYNC_STAGING_ORIGIN:'https://foreign.example'}))
  assert.equal(targetPath('/api/specialists?q=a%20b&q=c%2Fd'),'/api/specialists?q=a%20b&q=c%2Fd')
  for(const x of ['/api/../test','/api//x','/api/%2e%2e','/api/x%2fy','/api/x%5cy','/api/x?%q','//api/x'])assert.throws(()=>targetPath(x))
})
