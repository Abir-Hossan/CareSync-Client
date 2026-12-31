import {test} from 'node:test'
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'

test('asset guard rejects JPEG bytes under either extension',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'caresync-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  mkdirSync(join(cwd,'public'))
  mkdirSync(join(cwd,'src'))
  for(const name of ['fake.png','photo.jpg']){
    const path=join(cwd,'public',name)
    writeFileSync(path,Buffer.from('ffd8ffe000','hex'))
    const result=spawnSync(process.execPath,[resolve('scripts/images.mjs')],{cwd,encoding:'utf8'})
    assert.match(result.stderr,/Unexpected asset/)
    rmSync(path)
  }
})
