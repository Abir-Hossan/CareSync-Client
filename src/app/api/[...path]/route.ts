import {forward,proxyConfig} from '../../../config/api-proxy.mjs'
export const runtime='nodejs'
export const dynamic='force-dynamic'
export const maxDuration=110
async function handle(request:Request){
  try{return await forward(request,proxyConfig())}
  catch{return Response.json({success:false,message:'Service unavailable'},{status:503,headers:{'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store'}})}
}
export {handle as GET,handle as HEAD,handle as POST,handle as PATCH,handle as OPTIONS,handle as PUT,handle as DELETE}
