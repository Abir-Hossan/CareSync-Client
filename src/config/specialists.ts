import {apiBase} from './api.mjs'

export type Mode='online'|'in-person'
export type Summary={
  _id:string,professionalName:string,biography:string,specialization?:string,department?:string,
  photo?:string,title?:string,feeCents?:number,rating:number|null,reviewCount:number,
  clinics:{name:string,city?:string,address?:string}[],modes:Mode[],slots:{mode:Mode,at:string}[]
}
export type Specialist=Summary & {
  registration?:string,years?:number,qualifications?:string[],conditions?:string[],
  reviews:{date:string,score:number,text:string}[]
}
export type Results={total:number,page:number,pageSize:number,items:Summary[],departments:string[]}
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

async function read<T>(path:string):Promise<{data:T,error?:never}|{data?:never,error:'missing'|'invalid'|'offline'}>{
  try{
    const response=await fetch(apiBase()+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6000)})
    if(!response.ok)return {error:response.status===404?'missing':response.status===400?'invalid':'offline'}
    const result=await response.json()
    if(result.success&&result.data)return {data:result.data}
  }catch{ /* Never forward server exception details. */ }
  return {error:'offline'}
}
export const browse=(filters:Filters)=>read<Results>(directoryUrl(filters))
export const profile=(id:string)=>read<Specialist>('/specialists/'+encodeURIComponent(id))
