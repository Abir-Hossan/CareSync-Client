import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs'

import {chromium} from 'playwright'
import ts from 'typescript'
import {createElement as h} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

// Render the actual stateless controls without adding a public demo route.
async function fixture(){
  const source=readFileSync('src/components/controls.tsx','utf8')
  const js=ts.transpileModule(source,{fileName:'controls.tsx',compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX
  }}).outputText.replace('"react/jsx-runtime"',JSON.stringify(import.meta.resolve('react/jsx-runtime')))
  const {Field,Button}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))
  return renderToStaticMarkup(h('section',{'aria-label':'Control tests'},
    h(Field,{id:'example',label:'Example input'}),
    h('p',{id:'hint'},'Field guidance'),
    h(Field,{id:'invalid',label:'Invalid input',error:'Example error','aria-describedby':'hint'}),
    h(Button,null,'Example button'),h(Button,{disabled:true},'Disabled')))
}

test('production shell and isolated shared controls in both modes',{timeout:90000},async t=>{
  const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3342'])
  t.after(()=>server.kill())
  server.stderr.pipe(process.stderr)
  while(!(await once(server.stdout,'data'))[0].toString().includes('Ready')){
    if(server.exitCode!==null) throw Error('Startup failed')
  }
  const url='http://127.0.0.1:3342/'
  const images=readdirSync('public/images').filter(f=>f.endsWith('.png'))
  assert.equal(images.length,15)
  for(const name of images){
    const png=readFileSync('public/images/'+name)
    const response=await fetch(url+'images/'+name)
    assert.equal(response.status,200)
    assert.equal(response.headers.get('content-type').split(';')[0],'image/png')
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),png)
  }
  const browser=await chromium.launch()
  t.after(()=>browser.close())
  const markup=await fixture()
  const dir='docs/phase-01b'
  if(process.env.CAPTURE) mkdirSync(dir,{recursive:true})
  const failures=[]
  const checks=[]
  for(const mode of ['light','dark']){
    const page=await browser.newPage({colorScheme:mode})
    page.on('pageerror',e=>failures.push(e.message))
    await page.goto(url)
    await page.evaluate(async()=>{
      await document.fonts.ready
      await Promise.all(Array.from(document.images, img=>{
        img.loading='eager'
        return img.decode()
      }))
    })
    await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
    for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1440,900]]){
      await page.setViewportSize({width,height})
      for(const view of ['shell','controls']){
        if(view==='controls'){
          await page.locator('main').evaluate((el,html)=>el.insertAdjacentHTML('beforeend',html),markup)
          await page.getByLabel('Example input').focus()
          await page.keyboard.press('Tab')
          assert.equal(await page.locator(':focus').getAttribute('id'),'invalid')
          assert.equal(await page.locator('#invalid').getAttribute('aria-describedby'),'hint invalid-error')
          await page.keyboard.press('Tab')
          assert.equal(await page.locator(':focus').textContent(),'Example button')
          assert.ok(await page.locator(':focus').evaluate(el=>getComputedStyle(el).outlineStyle!=='none'))
        }
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        if (view==='shell' && width===1280) {
          const boxes=await page.evaluate(()=>Object.fromEntries(
            ['header','.bar nav','.actions','.hero','.photo','.calls a','.calls .outline','.search',
              '#featured','#departments','#how','#trust','#about','footer'].map(selector=>{
              const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect()
              return [selector,[x+window.scrollX,y+window.scrollY,width,height].map(Math.round)]
            })
          ))
          if(process.env.CAPTURE) writeFileSync(dir+'/'+mode+'-geometry.json',JSON.stringify(boxes,null,2)+'\n')
          // Rounded source geometry from frame 7:3658. Normal browser text can grow.
          const targets={
            header:[0,0,1280,77],'.bar nav':[297,23,587,30],'.actions':[1031,16,225,44],
            '.hero':[24,125,1232,422],'.photo':[656,125,600,422],
            '.calls a':[24,432,149,48],'.calls .outline':[189,432,182,48],
            '.search':[24,595,1232,72],'#featured':[0,732,1280,830],
            '#departments':[0,1562,1280,539],'#how':[0,2101,1280,487],
            '#trust':[0,2588,1280,864],'#about':[0,3452,1280,386],footer:[0,3838,1280,330]
          }
          // Real results change the height of the featured band. Keep every other geometry check.
          const height=boxes['#featured'][3]
          assert.ok(height>=200)
          for(const selector of ['#departments','#how','#trust','#about','footer']) targets[selector][1]+=height-830
          targets['#featured'][3]=height
          for(const [selector,box] of Object.entries(targets)){
            if(box.some((value,i)=>Math.abs(value-boxes[selector][i])>1)) failures.push([mode,selector,boxes[selector],box])
          }
        }
        const result=await page.evaluate(async()=>{
          const {violations,incomplete}=await window.axe.run(document)
          return {violations:violations.map(x=>x.id),review:incomplete.map(x=>x.id)}
        })
        const id=[mode,width,view].join('-')
        if(result.violations.length) failures.push([id,result.violations])
        checks.push({id,...result})
        if(process.env.CAPTURE) await page.screenshot({path:dir+'/'+id+'.png',fullPage:true})
        if(view==='controls') await page.getByRole('region',{name:'Control tests'}).evaluate(el=>el.remove())
      }
    }
    await page.close()
  }
  if(process.env.CAPTURE) writeFileSync(dir+'/accessibility.json',JSON.stringify(checks,null,2)+'\n')
  assert.deepEqual(failures,[])
})
