'use client'
import {useEffect,useState} from 'react'
import {visits} from '../config/visits'
type Profile={professionalName:string,biography:string,specialization?:string,conditions:string[],qualifications:string[],years?:number}
export type Progress={checks:Record<string,boolean>,eligible:boolean,profile:Profile|null,next:string}
export function Steps({progress}:{progress:Progress}){
  return <section className="panel"><h3>Practice readiness</h3>
    <ul>{Object.entries(progress.checks).map(([label,ok])=><li key={label}>{ok?'Complete':'Required'} · {label}</li>)}</ul>
    <p>{progress.next}</p></section>
}
export function Professional(){
  const [state,set]=useState<Progress>()
  const [message,notify]=useState('')
  const [busy,pending]=useState(false)
  const [revision,reload]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    visits<Progress>('/doctor/onboarding-status','GET',undefined,controller.signal).then(set).catch(()=>{
      if(!controller.signal.aborted)notify('Unable to refresh practice status.')
    })
    return ()=>controller.abort()
  },[revision])
  const p=state?.profile
  return <section id="professional" className="dash">
    <p role="status">{message}</p>
    {state&&<Steps progress={state}/>}
    {p&&<form className="dash" onSubmit={async e=>{
      e.preventDefault()
      const data=new FormData(e.currentTarget)
      const lines=(key:string)=>String(data.get(key)).split('\n').map(v=>v.trim()).filter(Boolean)
      pending(true)
      try{
        await visits('/doctor/profile','PATCH',{...Object.fromEntries(data),years:Number(data.get('years')),conditions:lines('conditions'),qualifications:lines('qualifications')})
        notify('Saved. Ask an administrator to review your listing.');reload(n=>n+1)
      }catch{notify('Could not save. Check your details and refresh before retrying.')}
      finally{pending(false)}
    }}>
      <h3>Professional profile</h3>
      <label>Professional name<input name="professionalName" required maxLength={100} defaultValue={p.professionalName}/></label>
      <label>Specialization<input name="specialization" required maxLength={100} defaultValue={p.specialization}/></label>
      <label>Biography<textarea name="biography" required maxLength={1500} defaultValue={p.biography}/></label>
      <label>Years in practice<input name="years" type="number" min={0} max={100} required defaultValue={p.years}/></label>
      <label>Qualifications, one per line<textarea name="qualifications" required defaultValue={p.qualifications.join('\n')}/></label>
      <label>Conditions treated, one per line<textarea name="conditions" defaultValue={p.conditions.join('\n')}/></label>
      <p>Saving hides your public listing until it is reviewed again.</p>
      <button disabled={busy}>Save for review</button>
    </form>}
  </section>
}
