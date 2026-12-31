'use client'
import {useState,type FormEvent} from 'react'
import type {Account} from '../config/auth'
import {visits} from '../config/visits'

type Data={clinics:{_id:string,name:string}[],users:Account[]}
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
          {data.users.map(u=><option key={u.id} value={u.id}>{u.accountStatus==='active'?'Suspend':'Reactivate'} · {u.fullName} · {u.email}</option>)}</select></label>
        <button disabled={busy}>Confirm account change</button>
      </form>
    </>}
  </section>
}

