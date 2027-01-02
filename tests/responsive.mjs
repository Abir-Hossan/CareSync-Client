// Isolated UI checks. The API fixture is local to this test and never connects to a database.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright'

test('responsive pilot screens and navigation with an isolated API fixture',{timeout:180000},async t=>{
  const origin='http://127.0.0.1:3351'
  const venue={name:'Test Clinic',address:'1 Test Street',timeZone:'UTC'}
  const offer={at:'2099-06-21T14:00:00.000Z',slotId:'slot-1',terms:'test-terms',venue}
  const specialist={_id:'profile-1',professionalName:'Dr. Test Example',biography:'Test profile',
    specialization:'Cardiology',department:'Cardiology',feeCents:5000,rating:null,reviewCount:0,
    clinics:[{name:venue.name,city:'Test City'}],modes:['in-person'],slots:[{at:offer.at,mode:'in-person'}],
    offers:[offer],reviews:[]}
  const receipt={reference:'visit-1',startAt:offer.at,endAt:'2099-06-21T14:30:00.000Z',
    durationMinutes:30,state:'confirmed',venue,specialist:specialist.professionalName,feeCents:5000,
    currency:'USD',payment:'at-clinic'}
  let booked=false
  let cancelled=false
  let open=[offer]
  const api=createServer(async(req,res)=>{
    res.setHeader('Access-Control-Allow-Origin',origin)
    res.setHeader('Access-Control-Allow-Credentials','true')
    res.setHeader('Access-Control-Allow-Headers','Content-Type, X-CareSync')
    res.setHeader('Access-Control-Allow-Methods','GET, POST, PATCH, OPTIONS')
    if(req.method==='OPTIONS'){res.writeHead(204).end();return}
    const path=new URL(req.url,'http://localhost').pathname
    let data
    if(path==='/api/specialists')data={items:[specialist],departments:['Cardiology'],total:1,page:1,pageSize:6}
    else if(path==='/api/specialists/profile-1')data=specialist
    else if(path==='/api/clinics')data=[venue]
    else if(path==='/api/auth/profile')data={fullName:'Test Patient',phone:'',bio:''}
    else if(path==='/api/auth/me')data={fullName:'Test Patient',email:'test@example.test',role:'PATIENT'}
    else if(path==='/api/appointments'&&req.method==='POST'){booked=true;data=receipt}
    else if(path==='/api/appointments/visit-1'&&req.method==='PATCH'){cancelled=true;data={...receipt,state:'cancelled'}}
    else if(path==='/api/appointments'){
      const view=new URL(req.url,'http://localhost').searchParams.get('view')
      data={items:booked&&((view==='cancelled')===cancelled)&&view!=='past'?[{...receipt,state:cancelled?'cancelled':'confirmed'}]:[],more:false}
    }
    else if(path==='/api/doctor/onboarding-status')data={eligible:true,checks:{},next:'Manage schedule'}
    else if(path==='/api/availability'&&req.method==='POST'){
      let body=''
      for await(const chunk of req)body+=chunk
      open=[...open,{...offer,slotId:'slot-2',at:JSON.parse(body).at}]
      data=null
    }
    else if(path==='/api/availability/slot-2'&&req.method==='PATCH'){open=open.filter(o=>o.slotId!=='slot-2');data=null}
    else if(path==='/api/availability')data={venues:[{...venue,clinicId:'clinic-1'}],offers:open,enabled:true,unavailable:[]}
    else {res.writeHead(404).end();return}
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify({success:true,data}))
  })
  api.listen(3352,'127.0.0.1')
  await once(api,'listening')
  t.after(()=>api.close())
  const app=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','-H','127.0.0.1','-p','3351'],
    {env:{...process.env,NEXT_PUBLIC_API_URL:'http://127.0.0.1:3352/api'},stdio:['ignore','pipe','pipe']})
  t.after(()=>app.kill())
  let output=''
  app.stderr.on('data',chunk=>{output+=chunk})
  await new Promise((resolve,reject)=>{
    app.stdout.on('data',chunk=>{output+=chunk;if(output.includes('Ready'))resolve()})
    app.on('exit',code=>reject(Error('Next exited '+code+' '+output)))
  })
  const browser=await chromium.launch()
  t.after(()=>browser.close())
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const widths=[320,360,375,390,430,768,1024,1280,1440,1920]
  const paths=['/','/specialists','/specialists/profile-1','/login','/register','/forgot','/reset',
    '/account','/appointments','/schedule','/clinics','/about','/contact','/assistant','/settings']
  await page.goto(origin)
  for(const chosen of ['dark','light']){
    await page.evaluate(v=>localStorage.setItem('caresync.theme',v),chosen)
    await page.emulateMedia({colorScheme:chosen==='dark'?'light':'dark'})
    for(const path of paths){
      await page.goto(origin+path)
      await page.locator('h1').first().waitFor()
      assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),chosen,path)
    }
  }
  await page.evaluate(()=>localStorage.removeItem('caresync.theme'))
  for(const path of paths){
    await page.goto(origin+path)
    await page.locator('h1').first().waitFor()
    for(const colorScheme of ['light','dark'])for(const width of widths){
      await page.emulateMedia({colorScheme})
      await page.setViewportSize({width,height:900})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' overflow at '+width)
      if(path==='/clinics'&&width===1280){
        const card=await page.locator('.clinics-page .dash-grid>a').first().boundingBox()
        assert.ok(card&&card.width>=220&&card.width<=260,'A single department should retain its desktop card width')
      }
      if(path==='/about'&&[390,1280].includes(width)){
        const contrast=await page.getByRole('link',{name:'Explore clinics and departments'}).evaluate(link=>{
          const luminance=color=>{
            const channels=color.match(/\d+(?:\.\d+)?/g).slice(0,3).map(Number).map(value=>{
              const s=value/255
              return s<=0.04045?s/12.92:((s+0.055)/1.055)**2.4
            })
            return channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722
          }
          const style=getComputedStyle(link)
          const [dark,light]=[luminance(style.color),luminance(style.backgroundColor)].sort((a,b)=>a-b)
          return (light+0.05)/(dark+0.05)
        })
        assert.ok(contrast>=4.5,`About clinic link contrast ${contrast.toFixed(2)} in ${colorScheme} at ${width}`)
      }
      if(process.env.RESPONSIVE_CAPTURE&&[390,1280].includes(width)){
        mkdirSync(process.env.RESPONSIVE_CAPTURE,{recursive:true})
        await page.screenshot({path:join(process.env.RESPONSIVE_CAPTURE,(path.replaceAll('/','-')||'home')+'-'+colorScheme+'-'+width+'.png'),fullPage:true})
      }
      if(!['/login','/register','/forgot','/reset','/account'].includes(path)){
        assert.equal(await page.locator('.menu-toggle').isVisible(),width<=1100,path+' menu at '+width)
      }
    }
  }
  await page.setViewportSize({width:390,height:800})
  await page.goto(origin)
  const toggle=page.getByRole('button',{name:'Open navigation menu'})
  await toggle.click()
  assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'),'true')
  const bounds=await page.locator('.menu-toggle').boundingBox()
  assert.ok(bounds.width>=44&&bounds.height>=44)
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'),'false')
  assert.ok(await page.locator('.menu-toggle').evaluate(el=>el===document.activeElement))
  await toggle.click()
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByText('Specialists').click()
  await page.waitForURL('**/specialists')
  assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'),'false')
  await page.getByText('View Profile',{exact:true}).click()
  await page.waitForLoadState('networkidle')
  await page.locator('#visit-time').selectOption('slot-1')
  await page.getByRole('heading',{name:'Appointment summary'}).waitFor()
  for(const value of [venue.name,venue.address,venue.timeZone,'$50']){
    await page.locator('.booking-details dd').getByText(value,{exact:true}).waitFor()
  }
  for(const colorScheme of ['dark','light'])for(const width of [1280,390]){
    await page.emulateMedia({colorScheme})
    await page.setViewportSize({width,height:800})
    // System mode advertises both supported schemes. Check the active media query.
    assert.equal(await page.evaluate(scheme=>matchMedia('(prefers-color-scheme: '+scheme+')').matches,colorScheme),true)
    assert.equal(await page.locator('html').getAttribute('data-theme'),null)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.ok(await page.locator('.booking-fee dd').evaluate(fee=>parseFloat(getComputedStyle(fee).fontSize)>parseFloat(getComputedStyle(fee.closest('dl').querySelector('dt')).fontSize)), 'Selected visit fee should be visually emphasized')
    if(process.env.RESPONSIVE_CAPTURE)await page.screenshot({path:join(process.env.RESPONSIVE_CAPTURE,'-booking-'+colorScheme+'-'+width+'.png'),fullPage:true})
  }
  await page.getByRole('button',{name:'Confirm appointment'}).click()
  await page.getByText('Appointment confirmed').waitFor()
  await page.getByText('View appointments').click()
  await page.getByText('Dr. Test Example').waitFor()
  await page.getByRole('button',{name:'Cancel appointment'}).click()
  await page.getByRole('button',{name:'Yes, cancel'}).click()
  await page.getByText('No upcoming appointments.').waitFor()
  await page.getByRole('button',{name:'Cancelled'}).click()
  await page.getByText('Dr. Test Example').waitFor()
  await page.route('**/api/doctor/onboarding-status',route=>route.fulfill({
    headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true'},
    json:{success:true,data:{eligible:false,checks:{'Published listing':false},next:'Request review.'}}}))
  await page.goto(origin+'/schedule')
  await page.getByText('Required · Published listing').waitFor()
  assert.equal(await page.getByRole('button',{name:'Add time'}).count(),0)
  await page.unroute('**/api/doctor/onboarding-status')
  await page.goto(origin+'/schedule')
  await page.getByLabel('Date (UTC)').fill('2099-06-22')
  await page.getByLabel('Time (UTC, 30-minute intervals)').fill('14:30')
  await page.getByRole('button',{name:'Add time'}).click()
  await page.getByText('Clinic time added.').waitFor()
  await page.getByRole('button',{name:'Remove'}).last().click()
  await page.getByText('Clinic time removed.').waitFor()
  await page.route('**/api/appointments?*',route=>route.fulfill({status:503,
    headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true'},
    contentType:'application/json',body:'{}'}))
  await page.goto(origin+'/appointments')
  await page.getByRole('alert').getByText(/temporarily unavailable/).waitFor()
  await page.unroute('**/api/appointments?*')
  await page.route('**/api/appointments?*',route=>route.fulfill({status:200,
    headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true'},
    contentType:'application/json',body:JSON.stringify({success:true,data:{items:null}})}))
  await page.reload()
  await page.getByRole('alert').getByText(/unexpected response/).waitFor()
  assert.deepEqual(errors,[])
})



