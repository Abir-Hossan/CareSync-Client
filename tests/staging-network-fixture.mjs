// Test-process-only transport adapter. Never imported by application code.
const real=globalThis.fetch
const target='https://fixture.onrender.com'
const port=process.env.FIXTURE_UPSTREAM_PORT
if(!/^\d+$/.test(port??''))throw Error('Missing loopback fixture')
globalThis.fetch=(input,init)=>{
  const u=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url)
  if(u.origin!==target||!u.pathname.startsWith('/api/'))throw Error('External fixture request blocked')
  return real('http://127.0.0.1:'+port+u.pathname+u.search,input instanceof Request?{method:input.method,headers:input.headers,signal:input.signal,body:input.body,...init,...(input.body?{duplex:'half'}:{})}:init)
}
