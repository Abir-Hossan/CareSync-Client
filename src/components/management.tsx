'use client'
import {useState,type FormEvent} from 'react'
import {Credential} from './credential'
import {Steps} from './onboarding'
import type {Account} from '../config/auth'
import {visits} from '../config/visits'

type Data={clinics:{_id:string,name:string,description:string,address:string,timeZone:string,city:string}[],users:Account[],
  assignments:{clinicId:string,userId:string}[]}
export function Management(){
  const [data,setData]=useState<Data>()
  const [status,setStatus]=useState('')
  const [busy,setBusy]=useState(false)
  async function load(){
    setBusy(true)
    try{setData(await visits<Data>('/admin/management'))}
    catch{setStatus('Could not load accounts and clinics.')}
    finally{setBusy(false)}
  }
  async function submit(e:FormEvent<HTMLFormElement>,action:'create'|'assign'|'status'){
    e.preventDefault()
    const form=e.currentTarget
    const values=Object.fromEntries(new FormData(form))
    const user=data?.users.find(u=>u.id===values.userId)
    setBusy(true)
    setStatus('')
    try{
      if(action==='create')await visits('/admin/clinics','POST',values)
      else if(action==='assign')await visits('/admin/clinics/'+encodeURIComponent(String(values.clinicId))+'/operators','POST',{userId:values.userId})
      else if(user)await visits('/admin/users/'+encodeURIComponent(user.id)+'/status','PATCH',
        {accountStatus:user.accountStatus==='active'?'suspended':'active'})
      else throw Error()
      form.reset()
      setStatus('Changes saved.')
      await load()
    }catch{setStatus('Update could not be confirmed. Reload before retrying.')}
    finally{setBusy(false)}
  }
  return <section className="dash" id="accounts"><h2>Accounts and clinics</h2>
    <button className="outline" disabled={busy} onClick={()=>{setStatus('');if(data)setData(undefined);else void load()}}>{data?'Close management':'Manage accounts and clinics'}</button>
    <p role="status">{status}</p>
    {data&&<>
      <Publication data={data}/>
      {data.users.filter(u=>u.role==='DOCTOR').map(u=><details key={u.id}>
        <summary>{u.fullName} · {u.accountStatus} · Review credentials</summary>
        <Credential id={u.id} disabled={busy} approve={async evidenceAt=>{
          setBusy(true)
          try{
            await visits('/admin/users/'+u.id+'/status','PATCH',{accountStatus:'active',confirmed:true,evidenceAt})
            setStatus('Credentials reviewed.');await load()
          }catch{setStatus('Could not confirm approval. Check whether already reviewed and refresh.')}
          finally{setBusy(false)}
        }}/>
      </details>)}
      {data.clinics.map(c=><details key={c._id}><summary>{c.name} · Active · {c.timeZone}</summary>
        {data.assignments?.filter(a=>a.clinicId===c._id).map(a=><button key={a.userId} disabled={busy} onClick={async()=>{
          if(!window.confirm('Remove this operator from this clinic?'))return
          setBusy(true)
          try{await visits('/admin/clinics/'+c._id+'/operators','PATCH',{userId:a.userId});setStatus('Assignment removed.');await load()}
          catch{setStatus('Could not confirm removal. Reload assignments.')}
          finally{setBusy(false)}
        }}>Remove {data.users.find(u=>u.id===a.userId)?.fullName??a.userId}</button>)}
        <form className="dash" onSubmit={async e=>{
          e.preventDefault()
          const values=Object.fromEntries(new FormData(e.currentTarget))
          setBusy(true)
          try{await visits('/admin/clinics/'+c._id,'PATCH',values);setStatus('Clinic saved.');await load()}
          catch{setStatus('Check your fields. Resolve linked profiles and future visits before changing clinic details.')}
          finally{setBusy(false)}
        }}>
          {(['name','description','city','address','timeZone'] as const).map(k=><label key={k}>{k}<input required name={k} defaultValue={c[k]}/></label>)}
          <button disabled={busy}>Save clinic</button>
        </form>
      </details>)}
      <p>Showing up to 100 active clinics and 100 active or suspended non-admin accounts.</p>
      <form className="dash" onSubmit={e=>submit(e,'create')}>
        <label>Clinic name<input name="name" required minLength={2} maxLength={100}/></label>
        <label>Public description<textarea name="description" required maxLength={1000}/></label>
        <label>City<input name="city" required minLength={2} maxLength={100}/></label>
        <label>Clinic address<input name="address" required maxLength={200}/></label>
        <label>Time zone (IANA, e.g. Asia/Dhaka)<input name="timeZone" required placeholder="Asia/Dhaka" maxLength={100}/></label>
        <button disabled={busy}>Create active clinic</button>
      </form>
      <form className="dash" onSubmit={e=>submit(e,'assign')}>
        <label>Clinic <select name="clinicId" required defaultValue=""><option value="">Choose clinic</option>
          {data.clinics.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select></label>
        <label>Active operator <select name="userId" required defaultValue=""><option value="">Choose operator</option>
          {data.users.filter(u=>u.role==='CLINIC_OPERATOR'&&u.accountStatus==='active').map(u=><option key={u.id} value={u.id}>{u.fullName} · {u.email}</option>)}</select></label>
        <button disabled={busy}>Assign operator</button>
      </form>
      <form className="dash" onSubmit={e=>submit(e,'status')}>
        <label>Account change <select name="userId" required defaultValue=""><option value="">Choose action and account</option>
          {data.users.filter(u=>u.role!=='DOCTOR'||u.accountStatus==='active').map(u=><option key={u.id} value={u.id}>{u.accountStatus==='active'?'Suspend':'Reactivate'} · {u.fullName} · {u.email}</option>)}</select></label>
        <button disabled={busy}>Confirm account change</button>
      </form>
    </>}
  </section>
}


type Review=import('./onboarding').Progress & {
  profileId:string,updatedAt:string,department?:string,feeCents?:number,clinicIds:string[],
  history:{at:string,actor:string,department:string}[],decisions:{at:string,actor:string,decision:string}[]
}
function Publication({data}:{data:Data}){
  const [record,set]=useState<Review>()
  const [busy,lock]=useState(false)
  const [status,notify]=useState('')
  return <section className="dash">
    <h3>Review professional listings</h3>
    <form className="dash" onSubmit={async e=>{
      e.preventDefault()
      const key=String(new FormData(e.currentTarget).get('doctor'))
      lock(true);set(undefined);notify('')
      try{set(await visits<Review>('/admin/publication/'+encodeURIComponent(key)))}
      catch{notify('Could not inspect this active doctor. Check their profile and try again.')}
      finally{lock(false)}
    }}>
      <label>Doctor<select required name="doctor" disabled={busy} onChange={()=>set(undefined)} defaultValue="">
        <option value="">Select doctor</option>
        {data.users.filter(u=>u.role==='DOCTOR'&&u.accountStatus==='active').map(u=><option key={u.id} value={u.id}>{u.fullName} · {u.email}</option>)}
      </select></label>
      <button disabled={busy}>Inspect listing</button>
    </form>
    <p role="status">{status}</p>
    {record?.profile&&<form key={record.updatedAt} className="dash" onSubmit={async e=>{
      e.preventDefault()
      const form=new FormData(e.currentTarget)
      lock(true);notify('')
      try{
        await visits('/admin/publication','POST',{profileId:record.profileId,expectedUpdatedAt:record.updatedAt,
          department:form.get('department'),feeCents:Number(form.get('fee')),clinicIds:form.getAll('clinics'),reviewed:form.has('reviewed')})
        notify('Published. Inspect again to see the latest history.')
      }catch{notify('Publication could not be confirmed. Inspect again and check credentials, profile, clinic eligibility and future appointments.')}
      finally{set(undefined);lock(false)}
    }}>
      <Steps progress={record}/>
      <h4>{record.profile.professionalName} · {record.profile.specialization}</h4>
      <p>{record.profile.biography}</p>
      <p>{record.profile.qualifications.join(', ')} · {record.profile.years} years</p>
      <p>{record.profile.conditions.join(', ')}</p>
      <details><summary>Decision history</summary>
        {record.decisions.map((item,i)=><p key={i}>{item.at} · {item.decision} · {item.actor}</p>)}
        {record.history.map((item,i)=><p key={i}>{item.at} · Published {item.department} · {item.actor}</p>)}
      </details>
      <label>Department<input name="department" required minLength={2} maxLength={100} defaultValue={record.department}/></label>
      <label>Fee in minor currency units<input type="number" min="0" max="99999999" required name="fee" defaultValue={record.feeCents}/></label>
      {data.clinics.map(c=><label key={c._id}><input style={{width:'auto',minHeight:0}} type="checkbox" name="clinics" value={c._id} defaultChecked={record.clinicIds.includes(c._id)}/> {c.name} · {c.address} · {c.timeZone}</label>)}
      <label><input type="checkbox" style={{width:'auto',minHeight:0}} required name="reviewed"/> I approve the reviewed profile, clinics and fee for publication.</label>
      <button disabled={busy||!record.checks['Credential verification']||!record.checks['Professional details']}>Publish listing</button>
    </form>}
  </section>
}
