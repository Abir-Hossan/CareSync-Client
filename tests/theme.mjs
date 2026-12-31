import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

test('theme, keyboard, reload, layout and hydration', {timeout:45000},async t=>{
  const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3341'])
  t.after(()=>server.kill())
  server.stderr.pipe(process.stderr)
  while(!(await once(server.stdout,'data'))[0].toString().includes('Ready')) {
    if(server.exitCode!==null) throw Error('Startup failed')
  }
  const browser=await chromium.launch()
  t.after(()=>browser.close())
  const page=await browser.newPage({colorScheme:'dark'})
  // Keep the theme test independent of a running identity service.
  await page.route('**/api/auth/me',route=>route.fulfill({status:200,contentType:'application/json',
    body:JSON.stringify({success:true,data:null})}))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(['warning','error'].includes(m.type())) errors.push(m.text())})
  await page.goto('http://127.0.0.1:3341/')
  await page.waitForLoadState('networkidle')
  const bg=()=>page.evaluate(()=>getComputedStyle(document.body).backgroundColor)
  const dark=await bg()
  await page.emulateMedia({colorScheme:'light'})
  assert.notEqual(await bg(),dark)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  for(const href of ['/','/specialists','/clinics','/assistant','/#how']){
    assert.equal(await page.locator(':focus').getAttribute('href'),href)
    await page.keyboard.press('Tab')
  }
  const picker=page.locator('.desktop-actions').getByLabel('Theme',{exact:true})
  assert.ok(await picker.evaluate(el=>el===document.activeElement))
  await page.keyboard.press('End')
  await page.waitForFunction(()=>localStorage.getItem('caresync.theme')==='dark')
  await page.addInitScript(()=>{
    window.firstFrame=new Promise(resolve=>{
      function sample(){
        if(document.body) resolve(getComputedStyle(document.body).backgroundColor)
        else requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
  })
  await page.reload()
  await page.waitForLoadState('networkidle')
  assert.equal(await page.evaluate(()=>window.firstFrame),await bg())
  await page.waitForFunction(()=>document.querySelector('.theme select').value==='dark'&&document.documentElement.dataset.theme==='dark')
  assert.equal(await bg(),dark)
  for(const width of [360,390,768,1024,1280,1440]){
    await page.setViewportSize({width,height:800})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(process.env.CAPTURE) await page.screenshot({path:'docs/phase-01b/explicit-'+width+'.png'})
  }
  await picker.selectOption('light')
  await page.waitForFunction(()=>localStorage.getItem('caresync.theme')==='light')
  await page.emulateMedia({colorScheme:'dark'})
  await page.addInitScript(()=>{
    window.firstFrame=new Promise(resolve=>{
      function sample(){
        if(document.body) resolve(getComputedStyle(document.body).backgroundColor)
        else requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
  })
  await page.reload()
  await page.waitForLoadState('networkidle')
  assert.equal(await page.evaluate(()=>window.firstFrame),await bg())
  assert.notEqual(await bg(),dark)
  await page.waitForFunction(()=>document.querySelector('.theme select').value==='light'&&document.documentElement.dataset.theme==='light')
  if(process.env.CAPTURE) await page.screenshot({path:'docs/phase-01b/explicit-light.png'})
  assert.deepEqual(errors,[])
})

