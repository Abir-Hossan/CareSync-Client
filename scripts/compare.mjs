import sharp from 'sharp'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'

const dir='docs/phase-01b/'
const exportJson=(file,data)=>writeFileSync(dir+file,JSON.stringify(data,null,2)+'\n')
const index=readFileSync(dir+'frames.md','utf8')
const frames=[...index.matchAll(/\[(.*?)\]\((frame-\d+.png)\) \| (\d+) [x×] (\d+)/g)]
assert.equal(new Set(frames.map(m=>m[2])).size,15)
for(const [,name,file,width,height] of frames){
  const {info}=await sharp(dir+file,{failOn:'warning'}).raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.format,info.width,info.height],['raw',Number(width),Number(height)],name)
}

const width=1280,height=4168
async function pixels(file,h){
  const {data,info}=await sharp(dir+file).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[width,h,3])
  return data
}
const ref=await pixels('frame-01.png',height)
const live=await pixels('light-1280-shell.png',height)
const before=await pixels('before/light-1280-shell.png',1062)
const diff=Buffer.alloc(ref.length)

function measure(image,top,rows,clientTop=top,left=0,w=width){
  let exactDifferences=0,over16=0,sum=0
  for(let y=0;y<rows;y++) for(let x=left;x<left+w;x++){
    let max=0
    for(let c=0;c<3;c++){
      const idx=((top+y)*width+x)*3+c
      const delta=Math.abs(ref[idx]-image[((clientTop+y)*width+x)*3+c])
      if(image===live) diff[idx]=delta
      max=Math.max(max,delta)
      sum+=delta
    }
    if(max>0) exactDifferences++
    if(max>16) over16++
  }
  return {pixels:rows*w,exactDifferences,over16,meanAbsoluteChannelError:+(sum/(rows*w*3)).toFixed(4)}
}

const sections=[
  ['Header',0,77,0],['Hero and search',77,655,77],['Featured',732,830],
  ['Departments',1562,539],['How it works',2101,487],['Trust',2588,864],
  ['About and contact',3452,386],['Footer',3838,330,732]
]
const results=sections.map(([name,y,h,oldY])=>({
  name,y,height:h,before:oldY===undefined?null:measure(before,y,h,oldY),after:measure(live,y,h)
}))
const total=measure(live,0,height)
const photo={before:measure(before,126,420,126,657,598),after:measure(live,126,420,126,657,598)}
exportJson('comparison.json',{total,photo,results})
console.table(results.map(r=>({section:r.name,before:r.before?.exactDifferences,after:r.after.exactDifferences,over16:r.after.over16,MAE:r.after.meanAbsoluteChannelError})))
console.log({total,photo})
const raw={width,height,channels:3}
const panels=[ref,live,diff].map((input,i)=>({input,raw,left:i*width,top:0}))
await sharp({create:{width:3*width,height,channels:3,background:'#fff'}})
  .composite(panels).png().toFile(dir+'comparison.png')
await sharp(dir+'comparison.png').extract({top:0,left:0,width:2*width,height})
  .resize(1280).png().toFile(dir+'overview.png')
