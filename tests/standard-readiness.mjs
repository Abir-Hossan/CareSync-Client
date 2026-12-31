import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'

// Read-only verification of an already running standard-port CareSync stack.
// It does not seed accounts, change database records, or restart services.
const base='http://127.0.0.1:3000',api='http://127.0.0.1:4000/api'
const browser=await chromium.launch()
let context
try{
  context=await browser.newContext()
  const page=await context.newPage()
  page.setDefaultTimeout(12000)
  const health=await context.request.get(api+'/health')
  assert.equal(health.status(),200)
  assert.equal((await health.json()).success,true)
  const capability=await context.request.get(api+'/capabilities')
  assert.equal(capability.status(),200)
  const caps=(await capability.json()).data
  assert.deepEqual(Object.keys(caps).sort(),['assistant','google','payments','recovery'])
  assert.ok(Object.values(caps).every(v=>typeof v==='boolean'))
  console.log('PASS standard health and configuration-only capabilities')
  const directory=await context.request.get(api+'/specialists?mode=in-person')
  assert.equal(directory.status(),200)
  const data=(await directory.json()).data
  assert.ok(Number.isInteger(data.publishedTotal)&&Array.isArray(data.departments))
  assert.equal((await context.request.get(api+'/clinics')).status(),200)
  assert.equal((await context.request.get(api+'/auth/me')).status(),401)
  assert.equal((await context.request.get(api+'/admin/overview')).status(),401)
  console.log('PASS standard directory, clinics and unauthenticated API access denial')
  for(const [path,selector] of [['/','h1'],['/login','form'],['/register','form'],['/specialists','main h1'],['/clinics','main h1'],['/assistant','main h1']]){
    const response=await page.goto(base+path,{waitUntil:'domcontentloaded'})
    assert.equal(response.status(),200,path)
    await page.locator(selector).first().waitFor()
    for(const width of [320,768,1440,1920]){
      await page.setViewportSize({width,height:900})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' overflow '+width)
    }
    if(path==='/login'){
      assert.equal(await page.locator('.view-switch').count(),0)
      if(!caps.google){
        await page.getByText('Google sign-in is currently unavailable. Use email instead.').waitFor()
        assert.equal(await page.getByRole('button',{name:'Continue with Google'}).isDisabled(),true)
      }
      // Reject a running old production build before testing hydrated controls.
      const manifest=JSON.parse(readFileSync('.next/app-build-manifest.json','utf8'))
      const layout=(manifest.pages['/layout']??[]).find(chunk=>chunk.startsWith('static/chunks/app/layout-'))
      const scripts=await page.locator('script[src]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('src')))
      const matches=!!layout&&scripts.includes('/_next/'+layout)
      console.log('Runtime layout matches current built chunk:',matches)
      assert.ok(matches,'Running standard Client uses an older layout chunk; restart the identified CareSync Client from the canonical build')
      // These are page-local, nonmutating checks. Never submit credentials.
      const picker=page.getByLabel('Theme',{exact:true})
      for(const choice of ['dark','light']){
        await picker.selectOption(choice)
        await page.waitForFunction(v=>localStorage.getItem('caresync.theme')===v,choice)
        await page.reload({waitUntil:'domcontentloaded'})
        await page.waitForFunction(v=>document.documentElement.dataset.theme===v&&document.querySelector('.theme select')?.value===v,choice)
        assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),choice)
        console.log('PASS standard browser persisted '+choice+' theme and selected control')
      }
    }
    if(path==='/assistant'&&!caps.assistant){
      await page.getByText(/AI assistance is currently unavailable/).waitFor()
      assert.equal(await page.getByRole('button',{name:'Ask for a department'}).isDisabled(),true)
    }
    console.log('PASS standard browser '+path+' at 320, 768, 1440, 1920')
  }
  await page.goto(base+'/dashboard/admin',{waitUntil:'domcontentloaded'})
  await page.getByText(/unavailable to your account|sign in|session/i).first().waitFor()
  console.log('PASS standard unauthorized dashboard browser state')
  console.log('READ-ONLY: No account creation, login credentials, database changes or provider interactions against existing service.')
}finally{await context?.close();await browser.close()}
