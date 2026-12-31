import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {parseEnv} from 'node:util'
import {chromium} from 'playwright'
import {fixture} from '../../CareSync-Server/tests/live.mjs'
import {createApp} from '../../CareSync-Server/src/app.ts'
import {config} from '../../CareSync-Server/src/config.ts'

test('public directory and profile with isolated development fixtures', {timeout:90000},async t=>{
  assert.ok(process.env.TEST_MONGODB_URI?.startsWith('mongodb://127.0.0.1:'))
  assert.ok(!process.env.CARESYNC_ATLAS)
  const {store}=await fixture(t)
  const base='http://127.0.0.1:3350'
  const settings=config({...parseEnv(readFileSync('../CareSync-Server/.env.example','utf8')),
    ALLOWED_ORIGINS:base,CLIENT_URL:base,NODE_ENV:'test',LOG_LEVEL:'error'})
  const app=createApp(settings,store)
  // Keep the first real read pending long enough to inspect the streamed shell.
  const gate=Promise.withResolvers()
  const api=createServer(async(req,res)=>{
    if(req.url?.split('?')[0]==='/api/specialists')await gate.promise
    app(req,res)
  }).listen(Number(process.env.CARESYNC_TEST_API_PORT||4000),'127.0.0.1')
  await once(api,'listening')
  t.after(()=>api.close())
  const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3350'])
  t.after(()=>server.kill())
  server.stderr.pipe(process.stderr)
  while(!(await once(server.stdout,'data'))[0].toString().includes('Ready')) {
    if(server.exitCode!==null)throw Error('Startup failed')
  }
  const browser=await chromium.launch()
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width:1280,height:900}})
  page.setDefaultTimeout(7000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  // AccountLinks checks the session in an effect after the directory shell hydrates.
  const navigate=action=>Promise.all([page.waitForRequest('**/api/auth/me'),action()])
  const visit=async path=>{await page.goto(base+path);await page.locator('main h1').first().waitFor()}
  await page.goto(base+'/specialists',{waitUntil:'commit'})
  try{
    await page.getByText('Loading specialist information…').waitFor({timeout:4000})
  }finally{gate.resolve()}
  await page.getByText('No published specialists yet').waitFor()
  const clinic=randomUUID()
  await store.clinics.insertOne({_id:clinic,status:'active',name:'Development Clinic',city:'London'})
  const people=['Elena Vance','Marcus Sterling','Nadia Al Mansoor','Priya Nair','Henrik Lindqvist','Claire Beaumont','Test Physician']
  const photos=['elena-vance','marcus-sterling','nadia-al-mansoor','priya-nair','henrik-lindqvist','claire-beaumont']
  for(const [i,person] of people.entries()){
    const userId=randomUUID()
    await store.users.insertOne({_id:userId,accountStatus:'active',role:'DOCTOR',normalizedEmail:userId})
    const listing={department:'Cardiology',clinicIds:[clinic],photo:photos[i]+'.png',feeCents:(i+1)*4000,
      modes:['online','in-person'],conditions:['Test condition'],years:7,registration:'TEST-123',
      title:'Consultant',qualifications:['Development qualification'],slots:[{at:new Date('2099-06-21T14:00:00Z'),mode:'online'}],
      reviews:[{published:true,date:'2026-04-05',text:'Test review only',score:5}]}
    await store.doctors.insertOne({_id:randomUUID(),userId,professionalName:'Dr. '+person,
      specialization:'Cardiology',biography:'Development fixture for directory and profile verification.',
      verificationStatus:'verified',published:true,...(i<6?{listing}:{listing:{modes:['in-person'],clinicIds:[clinic]}})})
  }
  const check=async label=>{
    await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
    for(const colorScheme of ['light','dark']){
      await page.emulateMedia({colorScheme})
      for(const width of [1280,1024,768,360]){
        await page.setViewportSize({width,height:900})
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' overflow '+width)
        if(process.env.CAPTURE&&colorScheme==='light')await page.screenshot({path:'/tmp/'+label+width+'.png',fullPage:true})
        const violations=await page.evaluate(async()=>(await window.axe.run(document)).violations.map(v=>[v.id,v.nodes[0]?.target]))
        assert.deepEqual(violations,[],label+' '+colorScheme+' '+width+' '+JSON.stringify(violations))
      }
    }
    await page.emulateMedia({colorScheme:'light'})
    await page.setViewportSize({width:1280,height:900})
  }
  await visit('/')
  await page.locator('#specialists input[name=q]').fill('Test condition')
  await navigate(()=>page.locator('#specialists input[name=q]').press('Enter'))
  await page.getByText('Showing 1–6 of 6 verified specialists').waitFor()
  await page.locator('[name=department]').selectOption('Cardiology')
  await page.locator('input[type=date]').fill('2099-06-21')
  assert.equal(await page.locator('[name=mode]').inputValue(),'in-person')
  await navigate(()=>page.getByText('Apply filters').click())
  await page.getByText('No specialists match your search').waitFor()
  await navigate(()=>page.getByText('Clear all').click())
  await page.getByText('Showing 1–6 of 7 verified specialists').waitFor()
  await visit('/specialists?sort=fee')
  assert.equal(await page.locator('.specialist-card').count(),6)
  await check('directory')
  await page.getByText('Next',{exact:true}).click()
  await page.getByText('Dr. Test Physician').waitFor()
  await page.getByText('View Profile').click()
  await page.getByText('No bookable clinic times are currently published.').waitFor()
  await navigate(()=>page.getByText('Back to Find Specialists').click())
  await page.getByText('Dr. Test Physician').waitFor()
  await page.getByPlaceholder(/migraine/).fill('Elena')
  await page.getByRole('button',{name:'Search',exact:true}).click()
  await page.getByText('Dr. Elena Vance').waitFor()
  assert.equal(await page.locator('.specialist-card').count(),1)
  await page.getByText('View Profile').click()
  await page.getByText('Test review only').waitFor()
  await page.getByText('Development qualification').waitFor()
  await page.getByText('No bookable clinic times are currently published.').waitFor()
  assert.equal(await page.getByText(/14:00/).count(),0)
  await check('specialist')
  await navigate(()=>page.getByText('Back to Find Specialists').click())
  await page.getByText('Dr. Elena Vance').waitFor()
  assert.equal(await page.getByPlaceholder(/migraine/).inputValue(),'Elena')
  await page.locator('[name=max]').fill('10')
  await navigate(()=>page.getByText('Apply filters').click())
  await page.getByText('No specialists match your search').waitFor()
  await visit('/specialists/'+randomUUID())
  await page.getByText('Profile unavailable').waitFor()
  api.close()
  await page.goto(base+'/specialists',{waitUntil:'commit'})
  await page.getByText(/Unable to load specialists/).waitFor()
  assert.deepEqual(errors,[])
})





