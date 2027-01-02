'use client'
import {useState,type FormEvent} from 'react'
import type {Account} from '../config/auth'
import {visits} from '../config/visits'
import {Credential} from './credential'

type Clinic={_id:string,name:string,description:string,address:string,timeZone:string,city:string,status:'active'|'suspended'}
type Assignment={clinicId:string,userId:string}
type Data={clinics:Clinic[],users:Account[],assignments:Assignment[]}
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
    setBusy(true);setStatus('')
    try{
      if(action==='create')await visits('/admin/clinics','POST',values)
      else if(action==='assign')await visits('/admin/clinics/'+encodeURIComponent(String(values.clinicId))+'/operators','POST',{userId:values.userId})
      else if(user)await visits('/admin/users/'+encodeURIComponent(user.id)+'/status','PATCH',
        {accountStatus:user.accountStatus==='active'?'suspended':'active'})
      else throw Error()
      form.reset();setStatus('Changes saved.');await load()
    }catch{setStatus('Update could not be confirmed. Reload before retrying.')}
    finally{setBusy(false)}
  }
  return <section className="dash" id="accounts"><h2>Accounts and clinics</h2>
    <button className="outline" disabled={busy} onClick={()=>{setStatus('');if(data)setData(undefined);else void load()}}>{data?'Close management':'Manage accounts and clinics'}</button>
    <p role="status">{status}</p>
    {data&&<>
      <h3>Credential re-review</h3>
      {data.users.filter(u=>u.role==='DOCTOR').map(u=><details key={u.id}>
        <summary>{u.fullName} · {u.accountStatus} · Inspect current license</summary>
        <Credential id={u.id} disabled={busy} approve={async evidenceAt=>{
          setBusy(true)
          try{
            await visits('/admin/users/'+encodeURIComponent(u.id)+'/status','PATCH',
              {accountStatus:'active',confirmed:true,evidenceAt})
            setStatus('Credential version reviewed.');await load()
          }catch{setStatus('Review not confirmed. The document may have changed; inspect it again.')}
          finally{setBusy(false)}
        }}/>
      </details>)}
      <h3>Clinic details and operators</h3>
      {data.clinics.map(c=><details key={c._id}>
        <summary>{c.name} · {c.status} · {c.timeZone}</summary>
        <button className="outline" type="button" disabled={busy} onClick={async()=>{
          const status=c.status==='active'?'suspended':'active'
          if(!window.confirm(status==='suspended'?
            'Suspend this clinic? It must have no listed doctors or future appointments. Operator assignments will be removed.':
            'Reactivate this clinic? Operators must be assigned again.'))return
          setBusy(true)
          try{await visits('/admin/clinics/'+encodeURIComponent(c._id)+'/status','PATCH',{status});setStatus('Clinic status updated.');await load()}
          catch{setStatus('Clinic lifecycle change blocked. Remove doctor listings and resolve future bookings before suspending.')}
          finally{setBusy(false)}
        }}>{c.status==='active'?'Suspend clinic':'Reactivate clinic'}</button>
        {c.status==='active'&&data.assignments.filter(a=>a.clinicId===c._id).map(a=><button className="outline" type="button" key={a.userId} disabled={busy} onClick={async()=>{
          if(!window.confirm('Remove this operator from this clinic?'))return
          setBusy(true)
          try{await visits('/admin/clinics/'+encodeURIComponent(c._id)+'/operators','PATCH',{userId:a.userId});setStatus('Operator assignment removed.');await load()}
          catch{setStatus('Could not remove assignment. Reload before retrying.')}
          finally{setBusy(false)}
        }}>Remove {data.users.find(u=>u.id===a.userId)?.fullName??'operator'}</button>)}
        {c.status==='active'&&<form className="dash" onSubmit={async e=>{
          e.preventDefault()
          const values=Object.fromEntries(new FormData(e.currentTarget))
          setBusy(true)
          try{await visits('/admin/clinics/'+encodeURIComponent(c._id),'PATCH',values);setStatus('Clinic details saved.');await load()}
          catch{setStatus('Clinic details could not be changed while open slots or future visits are linked. Resolve them first.')}
          finally{setBusy(false)}
        }}>
          {(['name','description','city','address','timeZone'] as const).map(k=><label key={k}>{k}<input required name={k} defaultValue={c[k]}/></label>)}
          <button disabled={busy}>Save clinic details</button>
        </form>}
      </details>)}
      <p>Showing up to 100 active clinics and 100 active or suspended non-admin accounts.</p>
      <form className="dash" onSubmit={e=>submit(e,'create')}>
        <label>Clinic name<input name="name" required minLength={2} maxLength={100}/></label>
        <label>Public description<textarea name="description" required minLength={1} maxLength={1000}/></label>
        <label>City<input name="city" required minLength={2} maxLength={100}/></label>
        <label>Clinic address<input name="address" required maxLength={200}/></label>
        <label>Time zone (IANA, e.g. Asia/Dhaka)<input name="timeZone" required placeholder="Asia/Dhaka" maxLength={80}/></label>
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
          {data.users.filter(u=>u.role!=='DOCTOR').map(u=><option key={u.id} value={u.id}>{u.accountStatus==='active'?'Suspend':'Reactivate'} · {u.fullName} · {u.email}</option>)}</select></label>
        <button disabled={busy}>Confirm account change</button>
      </form>
    </>}
  </section>
}
