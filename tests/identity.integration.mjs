import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {parseEnv} from 'node:util'
import {readFileSync,mkdirSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright'
import {createApp} from '../../CareSync-Server/src/app.ts'
import {config} from '../../CareSync-Server/src/config.ts'
import {liveStore} from '../../CareSync-Server/tests/live.mjs'
import {memory} from '../../CareSync-Server/tests/store.mjs'

test('Next and Express: registration, login, session, logout, recovery and responsive forms',{timeout:90000},async t=>{
  const base='http://127.0.0.1:3345'
  const settings=config({...parseEnv(readFileSync('../CareSync-Server/.env.example','utf8')),
    CLIENT_URL:base,ALLOWED_ORIGINS:base,LOG_LEVEL:'error',NODE_ENV:'test'})
  let resetLink
  const store=process.env.CARESYNC_LIVE==='1'?await liveStore(t):memory()
  const api=createApp(settings,store,async(_,url)=>{resetLink=url}).listen(Number(process.env.CARESYNC_TEST_API_PORT||4000),'127.0.0.1')
  await once(api,'listening')
  t.after(()=>api.close())
  const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3345'])
  t.after(()=>server.kill())
  server.stderr.pipe(process.stderr)
  while(!(await once(server.stdout,'data'))[0].toString().includes('Ready')){
    if(server.exitCode!==null)throw Error('Next failed')
  }
  const browser=await chromium.launch()
  t.after(()=>browser.close())
  const page=await browser.newPage()
  page.setDefaultTimeout(6000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const visit=async path=>{await page.goto(base+path);await page.waitForLoadState('networkidle')}
  const submit=()=>page.locator('button[type=submit]').click()
  const fill=(id,value)=>page.locator('#'+id).fill(value)
  const email='user@example.org',password=randomUUID()+'Aa'
  await visit('/account')
  await page.waitForURL(base+'/login')
  for(const path of ['/login','/register']){
    await visit(path)
    assert.equal(await page.locator('.view-switch').count(),0,'No development-only state control in production')
    assert.equal(await page.getByRole('button',{name:path==='/login'?'Continue with Google':'Register with Google'}).isDisabled(),true)
    if(path==='/login')await page.getByRole('link',{name:'Forgot password?'}).waitFor()
    await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
    for(const colorScheme of ['light','dark']){
      await page.emulateMedia({colorScheme})
      for(const width of [360,390,768,1024,1280,1440]){
        await page.setViewportSize({width,height:1024})
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        const violations=await page.evaluate(async()=> (await window.axe.run()).violations.map(x=>[x.id,x.nodes.map(n=>n.target)]))
        assert.deepEqual(violations,[])
        if(process.env.CAPTURE&&[360,1280].includes(width)){
          mkdirSync('docs/phase-02',{recursive:true})
          await page.screenshot({path:'docs/phase-02'+path+'-'+colorScheme+'-'+width+'.png',fullPage:true})
        }
      }
    }
    await submit()
    assert.equal(await page.locator('form').evaluate(f=>f.checkValidity()),false)
  }
  await fill('fullName','Browser Test')
  await fill('dob','1990-01-01')
  await fill('email',email)
  await fill('password',password)
  await fill('confirm','different')
  await submit()
  await page.getByText('Passwords do not match.').waitFor()
  await fill('confirm',password)
  await submit()
  await page.getByText(/Account created/).waitFor()
  await visit('/login')
  await fill('email',email)
  await fill('password','wrong')
  await submit()
  await page.getByText(/Check your credentials/).waitFor()
  await fill('password',password)
  let release
  const hold=new Promise(resolve=>{release=resolve})
  await page.route('**/api/auth/login',async route=>{await hold;await route.continue()},{times:1})
  await submit()
  await page.getByText('Please wait…').waitFor()
  release()
  await page.waitForURL(base+'/account')
  await page.getByText(email).waitFor()
  assert.ok(!(await page.evaluate(()=>document.cookie)).includes('caresync='))
  const updated=await page.evaluate(async port=>{
    const response=await fetch('http://127.0.0.1:'+port+'/api/auth/me',{
      method:'PATCH',credentials:'include',headers:{'X-CareSync':'1','Content-Type':'application/json'},
      body:JSON.stringify({fullName:'Updated Browser User'})})
    return response.status
  },Number(process.env.CARESYNC_TEST_API_PORT||4000))
  assert.equal(updated,200)
  await page.reload()
  await page.getByText('Updated Browser User').waitFor()
  await page.getByText(email).waitFor()
  await submit()
  await page.waitForURL(base+'/login')
  await visit('/account')
  await page.waitForURL(base+'/login')
  await visit('/forgot')
  await fill('email',email)
  await submit()
  await page.getByText(/eligible/).waitFor()
  assert.ok(resetLink)
  await visit(resetLink.slice(base.length))
  assert.equal(page.url(),base+'/reset')
  await fill('password',password+'x')
  await fill('confirm',password+'x')
  await submit()
  await page.getByText(/Password changed/).waitFor()
  await visit('/login')
  await fill('email',email)
  await fill('password',password+'x')
  await submit()
  await page.waitForURL(base+'/account')
  await page.getByText('Updated Browser User').waitFor()
  assert.deepEqual(errors,[])
})

