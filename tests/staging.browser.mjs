// Run after a staging-target build, with the matching Server branch as a sibling.
// All browser traffic to both canonical hostnames is tunneled to local TLS fixtures.
// No DNS, hosted resources, or MongoDB connections; use only generated synthetic credentials.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer as httpsServer} from 'node:https'
import {createServer as tcpServer,connect as tcpConnect} from 'node:net'
import {request as httpRequest,createServer as httpServer} from 'node:http'
import {once} from 'node:events'
import {spawn,execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright'
import {createApp} from '../../CareSync-Server/src/app.ts'
import {config} from '../../CareSync-Server/src/config.ts'
import {register} from '../../CareSync-Server/src/auth.ts'
import {memory} from '../../CareSync-Server/tests/store.mjs'
import {stagingEnv} from '../../CareSync-Server/tests/staging-fixture.mjs'

const ui='https://app-staging.abirhossan.com',api='https://api-staging.abirhossan.com'
const listen=async server=>{server.listen(0,'127.0.0.1');await once(server,'listening');return server.address().port}
test('actual Next staging login and SameSite=Lax session across HTTPS sibling origins',{timeout:90000},async t=>{
  assert.equal(process.env.NEXT_PUBLIC_CARESYNC_ENV,'staging','Build and run with explicit staging configuration')
  assert.equal(process.env.NEXT_PUBLIC_API_URL,api+'/api')
  const dir=mkdtempSync(join(tmpdir(),'cs-staging-tls-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=app-staging.abirhossan.com',
    '-addext','subjectAltName=DNS:app-staging.abirhossan.com,DNS:api-staging.abirhossan.com',
    '-keyout',join(dir,'key.pem'),'-out',join(dir,'cert.pem')],{stdio:'ignore'})
  const tls={key:readFileSync(join(dir,'key.pem')),cert:readFileSync(join(dir,'cert.pem'))}
  const store=memory(),credentials={email:'browser-staging@example.test',password:randomUUID()+'Aa'}
  await register(store,{...credentials,fullName:'Synthetic Browser User',role:'PATIENT'})
  const backend=httpsServer(tls,createApp(config(stagingEnv()),store))
  const apiPort=await listen(backend);t.after(()=>backend.close())
  const reservation=tcpServer();const port=await listen(reservation)
  await new Promise(resolve=>reservation.close(resolve))
  const next=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],
    {env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'},stdio:['ignore','pipe','pipe']})
  t.after(()=>next.kill())
  await new Promise((resolve,reject)=>{
    let stdout=''
    next.stdout.on('data',chunk=>{stdout+=chunk;if(stdout.includes('Ready'))resolve()})
    next.on('error',reject);next.on('exit',()=>reject(Error('Local Next process exited')))
  })
  // Local TLS termination in front of the real production Next build.
  const front=httpsServer(tls,(req,res)=>{
    const upstream=httpRequest({hostname:'127.0.0.1',port,path:req.url,method:req.method,headers:req.headers},response=>{
      res.writeHead(response.statusCode,response.headers);response.pipe(res)
    })
    upstream.on('error',()=>{res.writeHead(502).end()});req.pipe(upstream)
  })
  const uiPort=await listen(front);t.after(()=>front.close())
  // A private CONNECT tunnel preserves the exact HTTPS URLs/hosts while ensuring
  // no DNS lookup or request reaches a public endpoint. Unknown targets fail closed.
  const tunnel=httpServer((_req,res)=>res.writeHead(403).end())
  tunnel.on('connect',(req,socket,head)=>{
    const target=req.url==='app-staging.abirhossan.com:443'?uiPort:req.url==='api-staging.abirhossan.com:443'?apiPort:undefined
    if(!target){socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');return}
    const upstream=tcpConnect({host:'127.0.0.1',port:target},()=>{
      socket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      if(head.length)upstream.write(head)
      socket.pipe(upstream);upstream.pipe(socket)
    })
    upstream.on('error',()=>socket.destroy());socket.on('error',()=>upstream.destroy())
    socket.on('close',()=>upstream.destroy());upstream.on('close',()=>socket.destroy())
  })
  const tunnelPort=await listen(tunnel);t.after(()=>tunnel.close())
  const browser=await chromium.launch({...(process.env.CARESYNC_CHROMIUM_PATH?{executablePath:process.env.CARESYNC_CHROMIUM_PATH}:{}),
    proxy:{server:'http://127.0.0.1:'+tunnelPort},
    env:Object.fromEntries(Object.entries(process.env).filter(([key])=>!/(^|_)(?:https?|all|no)_proxy$/i.test(key)))})
  t.after(()=>browser.close())
  // Self-signed fixture certificates only; no public certificate acceptance claim.
  const context=await browser.newContext({ignoreHTTPSErrors:true})
  await context.route('**/*',route=>[ui,api].includes(new URL(route.request().url()).origin)?route.continue():route.abort())
  const page=await context.newPage()
  page.setDefaultTimeout(12000)
  await page.goto(ui+'/login')
  await page.locator('#email').fill(credentials.email)
  await page.locator('#password').fill(credentials.password)
  const login=page.waitForResponse(r=>r.url()===api+'/api/auth/login'&&r.request().method()==='POST')
  await page.locator('button[type=submit]').click()
  assert.equal((await login).status(),200)
  await page.waitForURL(ui+'/account')
  await page.getByText(credentials.email,{exact:true}).waitFor()
  const [cookie]=await context.cookies(api)
  assert.equal(cookie.name,'__Host-caresync')
  assert.equal(cookie.domain,'api-staging.abirhossan.com')
  assert.equal(cookie.path,'/');assert.equal(cookie.secure,true);assert.equal(cookie.httpOnly,true);assert.equal(cookie.sameSite,'Lax')
  assert.equal((await context.cookies(ui)).some(c=>c.name===cookie.name),false)
  const me=()=>page.evaluate(async base=>{
    const r=await fetch(base+'/api/auth/me',{credentials:'include',cache:'no-store'})
    return r.status
  },api)
  assert.equal(await me(),200)
  await page.reload()
  await page.getByText(credentials.email,{exact:true}).waitFor()
  assert.equal(await me(),200)
  const noCredentials=await page.evaluate(async base=>(await fetch(base+'/api/auth/me',{credentials:'omit'})).status,api)
  assert.equal(noCredentials,401)
  await page.getByRole('button',{name:'Sign out'}).click()
  await page.waitForURL(ui+'/login')
  assert.equal(await me(),401)
  assert.equal((await context.cookies(api)).some(c=>c.name===cookie.name),false)
  // Deliberately replay the old cookie in the fixture; server-side revocation must deny it.
  await context.addCookies([cookie])
  assert.equal(await me(),401)
  assert.equal(store.sessions.rows.length,0)
})
