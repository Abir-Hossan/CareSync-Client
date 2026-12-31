import {apiBase} from './api.mjs'

export type Account={id:string,fullName:string,email:string,role:string,accountStatus:string,createdAt?:string}
export async function auth(action:'register'|'login'|'me'|'logout'|'forgot-password'|'reset-password',
  body?:Record<string,string>,signal?:AbortSignal):Promise<Account|null>{
  const response=await fetch(apiBase()+'/auth/'+action,{
    method:body?'POST':'GET',credentials:'include',cache:'no-store',signal,redirect:'error',
    ...(body?{headers:{'Content-Type':'application/json','X-CareSync':'1'},body:JSON.stringify(body)}:{})
  })
  if(action==='me'&&response.status===401)return null
  if(!response.ok){
    if(response.status===429)throw Error('Too many attempts. Please try again later.')
    if(action==='login'&&response.status===401)throw Error('Check your credentials or account approval.')
    if(action==='register'&&response.status===409)throw Error('Unable to register. Try signing in or recovering your password.')
    if(action==='reset-password'&&response.status===400)throw Error('This link is invalid or expired. Request a new one.')
    throw Error('Request unsuccessful. Please try again.')
  }
  const {data}=await response.json()
  return data
}
