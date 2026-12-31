import {apiBase} from './api.mjs'
export type Capabilities={google:boolean,recovery:boolean,assistant:boolean,payments:boolean}
export async function capabilities(signal?:AbortSignal):Promise<Capabilities>{
  const response=await fetch(apiBase()+'/capabilities',{cache:'no-store',signal,redirect:'error'})
  const result=await response.json()
  const data=result.data
  if(!response.ok||!result.success||!data||!['google','recovery','assistant','payments'].every(k=>typeof data[k]==='boolean'))throw Error('Service availability could not be checked.')
  return data
}
