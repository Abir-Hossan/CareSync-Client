// Run only against an isolated staging build and in-memory local upstream.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer as httpsServer} from 'node:https'
import {connect as tcpConnect,createServer as tcpServer} from 'node:net'
import {request as httpRequest,createServer as httpServer} from 'node:http'
import {once} from 'node:events'
import {spawn,execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright'
import {createApp} from '../../CareSync-Server/src/app.ts'
import {config} from '../../CareSync-Server/src/config.ts'
import {register} from '../../CareSync-Server/src/auth.ts'
import {memory} from '../../CareSync-Server/tests/store.mjs'
import {stagingEnv,stagingClient as ui} from '../../CareSync-Server/tests/staging-fixture.mjs'
const wait=ms=>new Promise(r=>setTimeout(r,ms))
test('built Next same-origin TLS login, SSR and session revocation through signed local upstream',{timeout:90000},async()=>{
  const sockets=new Set(),servers=[],children=[]
  let browser,dir
  async function listen(server){
    servers.push(server);server.on('connection',s=>{sockets.add(s);s.once('close',()=>sockets.delete(s))})
    server.listen(0,'127.0.0.1');await once(server,'listening');return server.address().port
  }
  try{
    dir=mkdtempSync(join(tmpdir(),'cs-proxy-tls-'))
    const host=new URL(ui).hostname
    execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN='+host,'-addext','subjectAltName=DNS:'+host,'-keyout',join(dir,'key.pem'),'-out',join(dir,'cert.pem')],{stdio:'ignore',timeout:10000})
    const tls={key:readFileSync(join(dir,'key.pem')),cert:readFileSync(join(dir,'cert.pem'))}
    const env=stagingEnv(),store=memory(),credentials={email:'browser-staging@example.test',password:randomUUID()+'Aa'}
    await register(store,{...credentials,fullName:'Synthetic Browser User',role:'PATIENT'})
    // The memory store does not implement Mongo aggregation; stub an empty public listing.
    store.doctors.aggregate=()=>({toArray:async()=>[{items:[],total:[],publishedTotal:[],departments:[]}]})
    const apiPort=await listen(httpServer(createApp(config(env),store,undefined,async()=>{})))
    let port,child,tail=''
    for(let attempt=0;attempt<3;attempt++){
      const reservation=tcpServer()
      reservation.listen(0,'127.0.0.1');await once(reservation,'listening');port=reservation.address().port
      await new Promise(r=>reservation.close(r))
      child=spawn(process.execPath,['--import',new URL('./staging-network-fixture.mjs',import.meta.url).href,'node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{
        env:{PATH:process.env.PATH,HOME:dir,NEXT_TELEMETRY_DISABLED:'1',NEXT_PUBLIC_CARESYNC_ENV:'staging',NEXT_PUBLIC_API_URL:'/api',
          CARESYNC_STAGING_ORIGIN:ui,CARESYNC_RENDER_ORIGIN:'https://fixture.onrender.com',CARESYNC_PROXY_SECRET:env.CARESYNC_PROXY_SECRET,FIXTURE_UPSTREAM_PORT:String(apiPort)},
        stdio:['ignore','pipe','pipe']})
      children.push(child);tail=''
      for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{tail=(tail+chunk).slice(-3000)})
      const deadline=Date.now()+20000
      while(Date.now()<deadline&&child.exitCode===null){
        try{const response=await fetch('http://127.0.0.1:'+port+'/login',{signal:AbortSignal.timeout(500)});if(response.ok)break}catch{}
        await wait(150)
      }
      if(child.exitCode===null&&Date.now()<deadline)break
      if(child.exitCode!==null&&tail.includes('EADDRINUSE'))continue
      throw Error('Next startup failed or timed out: '+tail.replaceAll(env.CARESYNC_PROXY_SECRET,'[redacted]'))
    }
    assert.equal(child.exitCode,null)
    const front=httpsServer(tls,(req,res)=>{
      const headers={...req.headers,host:host,'x-forwarded-host':host,'x-forwarded-proto':'https','x-forwarded-port':'443'}
      const upstream=httpRequest({hostname:'127.0.0.1',port,path:req.url,method:req.method,headers},response=>{res.writeHead(response.statusCode,response.headers);response.pipe(res)})
      upstream.on('error',()=>res.destroy());req.pipe(upstream)
    })
    const uiPort=await listen(front)
    const tunnel=httpServer((_r,res)=>res.writeHead(403).end())
    tunnel.on('connect',(req,socket,head)=>{
      if(req.url!==host+':443'){socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');return}
      const upstream=tcpConnect({host:'127.0.0.1',port:uiPort},()=>{
        socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');if(head.length)upstream.write(head);socket.pipe(upstream);upstream.pipe(socket)
      })
      sockets.add(upstream);upstream.once('close',()=>sockets.delete(upstream))
      socket.on('error',()=>upstream.destroy());upstream.on('error',()=>socket.destroy());socket.on('close',()=>upstream.destroy());upstream.on('close',()=>socket.destroy())
    })
    const tunnelPort=await listen(tunnel)
    browser=await chromium.launch({...(process.env.CARESYNC_CHROMIUM_PATH?{executablePath:process.env.CARESYNC_CHROMIUM_PATH}:{}),
      args:['--disable-background-networking','--disable-quic'],proxy:{server:'http://127.0.0.1:'+tunnelPort},env:{PATH:process.env.PATH,HOME:dir}})
    const context=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:'block'})
    await context.route('**/*',route=>new URL(route.request().url()).origin===ui?route.continue():route.abort())
    const page=await context.newPage();page.setDefaultTimeout(10000)
    await page.goto(ui+'/login')
    await page.locator('#email').fill(credentials.email);await page.locator('#password').fill(credentials.password)
    const login=page.waitForResponse(r=>r.url()===ui+'/api/auth/login'&&r.request().method()==='POST')
    await page.locator('button[type=submit]').click();assert.equal((await login).status(),200)
    await page.waitForURL(ui+'/account')
    const [cookie]=await context.cookies(ui)
    assert.equal(cookie.name,'__Host-caresync');assert.equal(cookie.domain,host);assert.equal(cookie.path,'/');assert.equal(cookie.secure,true);assert.equal(cookie.httpOnly,true);assert.equal(cookie.sameSite,'Lax')
    const me=(credentials='include')=>page.evaluate(async credentials=>(await fetch('/api/auth/me',{credentials,cache:'no-store'})).status,credentials)
    assert.equal(await me(),200);assert.equal(await me('omit'),401);await page.reload();assert.equal(await me(),200)
    await page.goto(ui+'/clinics');assert.equal(await page.getByText('Clinics and departments',{exact:true}).count(),1);assert.equal(await page.getByText('Clinics could not be loaded.',{exact:true}).count(),0,await page.locator('main').innerText());assert.equal(await page.getByText('Departments could not be loaded.',{exact:true}).count(),0,await page.locator('main').innerText());assert.equal(await page.getByText('No active clinics are currently listed.',{exact:false}).count(),1)
    await page.goto(ui+'/account');await page.getByRole('button',{name:'Sign out'}).click()
    await page.waitForURL(ui+'/login');assert.equal(await me(),401)
    assert.equal((await context.cookies(ui)).some(c=>c.name===cookie.name),false)
    await context.addCookies([cookie]);assert.equal(await me(),401)
    assert.equal(store.sessions.rows.length,0)
  }finally{
    await browser?.close()
    for(const child of children)if(child.exitCode===null&&child.signalCode===null){
      const closed=once(child,'close');child.kill('SIGTERM')
      await Promise.race([closed,wait(3000)])
      if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await closed}
    }
    for(const s of sockets)s.destroy()
    await Promise.all(servers.map(server=>new Promise(r=>server.close(r))))
    if(dir)rmSync(dir,{recursive:true,force:true})
  }
})
