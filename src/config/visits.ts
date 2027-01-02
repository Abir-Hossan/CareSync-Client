import {apiBase} from './api.mjs'
import type {Venue} from './specialists'

export type Offer={at:string,slotId:string,terms:string,venue:Venue}
export type Receipt={reference:string,startAt:string,endAt:string,durationMinutes:number,
  state:'pending'|'confirmed'|'cancelled',venue:Venue,specialist:string,feeCents:number,currency:string,payment:string}
export type Schedule={venues:(Venue & {clinicId:string})[],offers:Offer[],enabled:boolean,
  unavailable:{at:string,slotId:string}[]}

export class VisitError extends Error {
  constructor(public status:number,message:string){super(message)}
}

export async function visits<T>(path:string,method='GET',body?:unknown,signal?:AbortSignal):Promise<T>{
  let response:Response
  try{
    const timeout=AbortSignal.timeout(20000)
    response=await fetch(apiBase()+path,{method,credentials:'include',cache:'no-store',redirect:'error',signal:signal?AbortSignal.any([signal,timeout]):timeout,
      ...(body===undefined?{}:{headers:{'Content-Type':'application/json','X-CareSync':'1'},body:JSON.stringify(body)})})
  }catch{
    throw new VisitError(0,'Unable to connect. Check your connection and try again.')
  }
  const result=await response.json().catch(()=>null)
  if(!response.ok||!result?.success){
    const message=response.status===401?'Please sign in to continue.':
      response.status===403?'This account cannot perform that action.':
      response.status===409?'This request conflicts with the current schedule. Refresh and review your appointments.':
      response.status===404&&path==='/availability'?'Your specialist listing is not published yet. Ask an administrator to complete your clinic and listing setup.':
      response.status===404?'The requested CareSync record is unavailable. Refresh and try again.':
      response.status===400?'Check the details and try again.':'CareSync is temporarily unavailable. Please try again.'
    throw new VisitError(response.status,message)
  }
  const data=result.data
  const usableVenue=(v:Venue|undefined)=>!!v&&typeof v.name==='string'&&typeof v.address==='string'&&typeof v.timeZone==='string'
  const usableVisit=(v:Receipt)=>!!v&&typeof v.reference==='string'&&Number.isFinite(Date.parse(v.startAt))&&usableVenue(v.venue)
  if((method==='GET'&&path.startsWith('/appointments?')&&(!Array.isArray(data?.items)||!data.items.every(usableVisit)))||
    (method==='GET'&&path==='/availability'&&(!Array.isArray(data?.venues)||!Array.isArray(data?.offers)))||
    (method==='POST'&&path==='/appointments'&&!usableVisit(data))){
    throw new VisitError(0,'CareSync returned an unexpected response. Refresh before trying again.')
  }
  return result.data as T
}

export function visitTime(at:string,zone='UTC'){
  const date=new Date(at)
  if(!Number.isFinite(+date))return 'Time unavailable'
  try{return new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:zone}).format(date)}
  catch{return new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(date)+' UTC'}
}

