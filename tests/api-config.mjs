import {test} from 'node:test'
import assert from 'node:assert/strict'
import {apiBase} from '../src/config/api.mjs'
const canonical='https://api-staging.abirhossan.com/api'
test('hosted staging requires exact absolute HTTPS API URL',()=>{
  assert.equal(apiBase(canonical,'staging',true),canonical)
  for(const value of ['', '/api','http://api-staging.abirhossan.com/api','https://api-staging.abirhossan.com',
    canonical+'/',canonical+'?x=1',canonical+'#x',canonical+'?',canonical+'#',' '+canonical,'https:api-staging.abirhossan.com/api','https://api-staging.abirhossan.com/x/../api','https://name:password@api-staging.abirhossan.com/api',
    'https://api-staging.abirhossan.com:8443/api','https://different.example/api','http://127.0.0.1:4000/api'])
    assert.throws(()=>apiBase(value,'staging',true))
  assert.throws(()=>apiBase(canonical,'local',true))
  assert.throws(()=>apiBase(canonical,'unexpected',false))
  assert.throws(()=>apiBase('http://localhost:4000/api','production',true))
  assert.equal(apiBase('https://api.example.org/api','production',true),'https://api.example.org/api')
})
test('loopback HTTP only for local development or tests',()=>{
  for(const value of ['http://localhost:4000/api','http://127.0.0.1:4000/api','http://[::1]:4000/api'])
    assert.equal(apiBase(value,'local',false),value)
  for(const value of ['http://localhost.evil.com/api','http://192.168.1.2/api','http://127.0.0.1:4000/other','ftp://localhost/api'])
    assert.throws(()=>apiBase(value,'local',false))
})
