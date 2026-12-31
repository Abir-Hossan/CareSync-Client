import {readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
let count=0
for(const root of ['public','src']) {
  for(const file of readdirSync(root,{recursive:true,withFileTypes:true})) {
    if(!file.isFile()) continue
    const path=join(file.parentPath,file.name)
    const bytes=readFileSync(path)
    const png=bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'
    if(png && /\.png$/i.test(path) && bytes.length>32 && bytes.toString('ascii',12,16)==='IHDR'){
      console.log(path,bytes.readUInt32BE(16),bytes.readUInt32BE(20))
      count++
    } else if(png || /\.(png|jpe?g|gif|bmp|tiff?|ico|avif|webp|heic|apng|jxl)$/i.test(path)
      || (path.startsWith('public') && file.name!=='.gitkeep') || bytes.includes(0)
      || /^(ffd8ff|47494638|424d)/.test(bytes.subarray(0,6).toString('hex'))) {
      throw Error('Unexpected asset: '+path)
    }
  }
}
console.log(count,'PNG assets')
