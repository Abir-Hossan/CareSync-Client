import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import {pilot} from '../../CareSync-Server/tests/pilot.mjs'
import {evidence} from '../../CareSync-Server/tests/evidence.mjs'

test('role dashboards and private settings using a loopback API',{timeout:100000},async t=>{
  const {base,doctor,patient,account,store,call,clinicId,time}=await pilot(t,Number(process.env.CARESYNC_TEST_API_PORT||4000))
  const operator=await account('CLINIC_OPERATOR')
  await store.operators.insertOne({_id:randomUUID(),userId:operator.id,clinicId})
  const otherClinic=randomUUID()
  await store.clinics.insertOne({_id:otherClinic,status:'active',name:'Unassigned clinic fixture',description:'Original fixture'})
  assert.equal((await call(operator,'clinics/'+otherClinic,'PATCH',{description:'Forbidden edit'})).status,403)
  assert.equal((await call(doctor,'clinics/'+clinicId,'PATCH',{description:'Forbidden edit'})).status,403)
  assert.equal((await call(patient,'clinics/'+clinicId,'PATCH',{description:'Forbidden edit'})).status,403)
  assert.equal((await call(doctor,'availability','POST',{clinicId,at:time(2)})).status,201)
  const offer=(await call(null,'specialists/'+doctor.profileId)).data.offers[0]
  const booking=await call(patient,'appointments','POST',{profileId:doctor.profileId,slotId:offer.slotId,terms:offer.terms,requestId:randomUUID()})
  assert.equal(booking.status,201)
  await store.appointments.insertOne({_id:'synthetic-receipt',patientUserId:patient.id,doctorUserId:doctor.id,
    feeCents:1200,currency:'USD',charge:{id:'fixture-only',status:'paid',paidAt:new Date(),created:new Date()}})
  const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3350'],{windowsHide:true})
  t.after(()=>server.kill())
  while(!(await once(server.stdout,'data'))[0].toString().includes('Ready'))assert.equal(server.exitCode,null)
  const browser=await chromium.launch()
  t.after(()=>browser.close())
  for(const [actor,path,title] of [[doctor,'operator','My practice'],[operator,'operator','Clinic activity'],
    [await account('ADMIN'),'admin','Platform overview'],[patient,'patient','My care']]){
    const ctx=await browser.newContext()
    await ctx.addCookies([{name:'caresync',value:actor.raw,url:base,httpOnly:true,sameSite:'Lax'}])
    const page=await ctx.newPage()
    page.setDefaultTimeout(10000)
    await page.goto(base+'/dashboard/'+path)
    await page.getByRole('heading',{name:title,exact:true}).waitFor()
    for(const chosen of ['dark','light']){
      await page.evaluate(v=>localStorage.setItem('caresync.theme',v),chosen)
      await page.emulateMedia({colorScheme:chosen==='dark'?'light':'dark'})
      await page.reload()
      await page.getByRole('heading',{name:title,exact:true}).waitFor()
      assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),chosen)
    }
    await page.evaluate(()=>localStorage.removeItem('caresync.theme'))
    await page.reload()
    await page.waitForLoadState('networkidle')
    assert.equal(await page.locator('main').getByRole('alert').allTextContents().then(items=>items.filter(Boolean).length),0,title)
    for(const colorScheme of ['dark','light'])for(const width of [320,360,375,390,430,768,1024,1440,1920,1280]){
      await page.emulateMedia({colorScheme})
      await page.setViewportSize({width,height:800})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' '+width)
      if(actor===patient&&[390,1280].includes(width)){
        const card=page.locator('#appointments .visit-card').first()
        await card.getByRole('button',{name:'Cancel appointment'}).waitFor()
        const info=await card.locator('.visit-card-info').boundingBox(),actions=await card.locator('.visit-card-actions').boundingBox()
        assert.ok(info&&actions,'Appointment information and action area should be visible')
        if(width===1280)assert.ok(actions.x>=info.x+info.width-1,'Desktop actions should sit beside appointment details')
        else assert.ok(actions.y>=info.y+info.height-1,'Mobile actions should stack below appointment details')
      }
      if(process.env.CAPTURE&&[390,1280].includes(width))await page.screenshot({path:join(process.env.DASHBOARD_CAPTURE_DIR||'../CareSync-Reports',title+'-'+colorScheme+'-'+width+'.png'),fullPage:true})
    }
    assert.ok(await page.locator('.role-heading .role-actions').isVisible(),title)
    if(actor===patient){
      await page.locator('#profile-summary').getByText(patient.email,{exact:true}).waitFor()
      await page.locator('#appointments').getByText('Fixture Specialist',{exact:true}).waitFor()
    }
    if(actor===doctor||actor===operator){
      await page.locator('#monthly').getByText('1 visits',{exact:true}).waitFor()
      await page.locator('#clinic-association').getByText('Test Clinic',{exact:true}).waitFor()
      if(actor===doctor){
        await page.locator('#clinic-association').getByText(/Published listing/).waitFor()
        assert.equal(await page.getByRole('button',{name:'Save clinic description'}).count(),0)
      }else{
        assert.equal(await page.locator('#clinic-association').getByText('Unassigned clinic fixture').count(),0)
        await page.getByLabel('Public clinic description').fill('Updated synthetic clinic description')
        await page.getByRole('button',{name:'Save clinic description'}).click()
        await page.getByText('Clinic description saved.').waitFor()
        assert.equal((await store.clinics.findOne({_id:clinicId})).description,'Updated synthetic clinic description')
        assert.equal((await store.clinics.findOne({_id:otherClinic})).description,'Original fixture')
        await page.reload()
        await page.getByLabel('Public clinic description').waitFor()
        assert.equal(await page.getByLabel('Public clinic description').inputValue(),'Updated synthetic clinic description')
      }
    }
    if(path==='admin'){
      await page.getByRole('button',{name:'Manage accounts and clinics'}).click()
      await page.getByLabel('Clinic name').fill('Browser booking clinic')
      await page.getByLabel('Public description').fill('Synthetic test clinic')
      await page.getByLabel('City',{exact:true}).fill('Dhaka')
      await page.getByLabel('Clinic address').fill('Synthetic address')
      const zone=page.getByLabel(/Time zone \(IANA/)
      await page.getByRole('button',{name:'Create active clinic'}).click()
      assert.equal(await zone.evaluate(el=>el.validity.valueMissing),true)
      assert.equal(await store.clinics.countDocuments({name:'Browser booking clinic'}),0)
      await zone.fill('Not/AZone')
      const rejected=page.waitForResponse(r=>r.url().endsWith('/api/admin/clinics')&&r.request().method()==='POST')
      await page.getByRole('button',{name:'Create active clinic'}).click()
      assert.equal((await rejected).status(),400)
      await page.getByText('Update could not be confirmed. Reload before retrying.',{exact:true}).waitFor()
      assert.equal(await store.clinics.countDocuments({name:'Browser booking clinic'}),0)
      await page.getByLabel(/Time zone \(IANA/).fill('Asia/Dhaka')
      await page.getByRole('button',{name:'Create active clinic'}).click()
      await page.getByText('Changes saved.',{exact:true}).waitFor()
      const created=await store.clinics.findOne({name:'Browser booking clinic'})
      assert.equal(created?.city,'Dhaka')
      assert.equal(created?.timeZone,'Asia/Dhaka')
      assert.equal(created?.address,'Synthetic address')
      // Fixture affiliation only; the venue itself was created exclusively via the browser.
      const specialist=await account('DOCTOR'),profileId=randomUUID()
      await store.doctors.insertOne({_id:profileId,userId:specialist.id,professionalName:'Browser Venue Specialist',verificationStatus:'verified',published:true,
        listing:{modes:['in-person'],clinicIds:[created._id],feeCents:1250,slots:[]}})
      assert.equal((await call(specialist,'availability','POST',{clinicId:created._id,at:time(3)})).status,201)
      const venueOffer=(await call(null,'specialists/'+profileId)).data.offers[0]
      assert.equal(venueOffer.venue.address,'Synthetic address')
      assert.equal(venueOffer.venue.timeZone,'Asia/Dhaka')
      const visitor=await account('PATIENT')
      const reservation=await call(visitor,'appointments','POST',{profileId,slotId:venueOffer.slotId,terms:venueOffer.terms,requestId:randomUUID()})
      assert.equal(reservation.status,201)
      assert.equal((await call(visitor,'appointments/'+reservation.data.reference,'PATCH',{state:'cancelled'})).status,200)
    }
    if(process.env.CAPTURE)await page.screenshot({path:join(process.env.DASHBOARD_CAPTURE_DIR||'../CareSync-Reports','Corrected-'+title+'.png'),fullPage:true})
    if(path==='patient'){
      await page.getByText('View transactions').click()
      const download=page.waitForEvent('download')
      await page.getByText('Download receipt').click()
      const receipt=await download
      assert.equal(receipt.suggestedFilename(),'receipt-fixture-only.txt')
      await page.goto(base+'/settings')
      await page.locator('input[type=file]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(evidence.credential,'base64')})
      await page.getByText('Save photo',{exact:true}).click()
      await page.getByText('Account photo saved.').waitFor()
      await page.reload()
      await page.getByAltText('Account photo').waitFor()
      await page.goto(base+'/dashboard/admin')
      await page.locator('main').getByRole('alert').getByText(/unavailable to your account/).waitFor()
    }
    await ctx.close()
  }
})





