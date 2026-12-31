export async function imageData(file:FormDataEntryValue|null,limit:number){
  if(!(file instanceof File)||!['image/png','image/jpeg'].includes(file.type)||file.size>5000000)
    throw Error('Choose a PNG or JPEG under 5 MB.')
  const bitmap=await createImageBitmap(file).catch(()=>{throw Error('Unable to read this image.')})
  try{
    const ratio=Math.min(1,limit/Math.max(bitmap.width,bitmap.height))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio))
    canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
    const ctx=canvas.getContext('2d')
    if(!ctx)throw Error('Image processing unavailable.')
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    const value=canvas.toDataURL('image/png').split(',')[1]
    if(!value||value.length>1200000)throw Error('Image is too large. Choose a smaller copy.')
    return value
  }finally{bitmap.close()}
}
