import {apiBase} from './api.mjs'
import {proxyConfig,publicRead} from './api-proxy.mjs'

export type Mode='online'|'in-person'
export type Summary={
  _id:string,professionalName:string,biography:string,specialization?:string,department?:string,
  photo?:string,title?:string,feeCents?:number,rating:number|null,reviewCount:number,
  clinics:{name:string,city?:string,address?:string}[],modes:Mode[],slots:{mode:Mode,at:string}[]
}
export type Specialist=Summary & {
  registration?:string,years?:number,qualifications?:string[],conditions?:string[],
  reviews:{date:string,score:number,text:string}[],
  offers:{at:string,slotId:string,terms:string,venue:Venue}[]
}
export type Venue={name:string,address:string,timeZone:string}
export type Results={feedback?:Specialist['reviews'],total:number,publishedTotal?:number,page:number,pageSize:number,items:Summary[],departments:string[]}
export type Params=Record<string,string|string[]|undefined>
export const keys=['q','location','mode','min','max','department','date','sort','page'] as const
export type Filters=Partial<Record<typeof keys[number],string>>
export function query(params:Params){
  const out:Filters={}
  for(const key of keys){
    const value=params[key]
    if(typeof value==='string'&&value.trim())out[key]=value.trim()
  }
  return out
}
export function directoryUrl(filters:Filters){
  const search=new URLSearchParams(filters).toString()
  return '/specialists'+(search?'?'+search:'')
}

async function read<T>(path:string,usable:(data:T)=>boolean):Promise<{data:T,error?:never}|{data?:never,error:'missing'|'invalid'|'offline'}>{
  try{
    const response=process.env.NEXT_PUBLIC_CARESYNC_ENV==='staging'?await publicRead(path,proxyConfig()):
      await fetch(apiBase()+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6000)})
    if(!response.ok)return {error:response.status===404?'missing':response.status===400?'invalid':'offline'}
    const result=await response.json()
    if(result.success&&result.data&&usable(result.data))return {data:result.data}
  }catch{ /* Never forward server exception details. */ }
  return {error:'offline'}
}
export const browse=(filters:Filters)=>read<Results>(directoryUrl({...filters,mode:'in-person'}),
  data=>Array.isArray(data.items)&&Array.isArray(data.departments)&&Number.isFinite(data.total)&&
    Number.isFinite(data.page)&&Number.isFinite(data.pageSize)&&data.pageSize>0)
export const profile=(id:string)=>read<Specialist>('/specialists/'+encodeURIComponent(id),
  data=>typeof data._id==='string'&&Array.isArray(data.clinics)&&Array.isArray(data.modes)&&
    Array.isArray(data.slots)&&Array.isArray(data.reviews)&&Array.isArray(data.offers))
type Clinic={name:string,city?:string,address?:string,description:string}
export const activeClinics=()=>read<Clinic[]>('/clinics',data=>Array.isArray(data)&&data.every(c=>typeof c.name==='string'))

