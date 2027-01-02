'use client'
import {useEffect,useState,type FormEvent} from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {auth,type Account} from '../config/auth'
import {dashboardPath,roleLabel} from '../config/dashboard'
import {visits} from '../config/visits'
import {currency,money} from '../config/currency'
import {Management} from './management'
import {PublicationManager} from './publication-manager'
import {Queue} from './consultations'
import {AppointmentList} from './visit-management'
import '../styles/dashboard.css'

type Income={_id:string,cents:number}
type Summary={income?:Income[],users:number,activeAppointments:number,pending:number,departments:{_id:string,providers:number}[]}
type ClinicAssociation={_id?:string,name:string,city?:string,address?:string,status:string,description?:string}
type Activity={clinics?:ClinicAssociation[],published?:boolean,verificationStatus?:string|null,income?:Income[],averageRating:number|null,monthly:{month:string,appointments:number,scheduledCents:number}[]}
type State={user:Account,summary?:Summary,applications?:Account[],activity?:Activity}

type Inquiry={name:string,email:string,subject:string,message:string,createdAt:string}
function ClinicDescription({clinic}:{clinic:ClinicAssociation}){
  const [description,setDescription]=useState(clinic.description??'')
  const [status,setStatus]=useState('')
  const [busy,setBusy]=useState(false)
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy||!clinic._id)return
    setBusy(true);setStatus('')
    try{
      const updated=await visits<ClinicAssociation>('/clinics/'+encodeURIComponent(clinic._id),'PATCH',{description})
      setDescription(updated.description??'');setStatus('Clinic description saved.')
    }catch{setStatus('Clinic description could not be saved. Check your assignment and try again.')}
    finally{setBusy(false)}
  }
  return <form className="dash" onSubmit={save}>
    <label>Public clinic description<textarea rows={3} maxLength={1000} value={description} onChange={e=>setDescription(e.target.value)} disabled={busy}/></label>
    <button className="outline" disabled={busy}>{busy?'Saving…':'Save clinic description'}</button>
    <p role="status">{status}</p>
  </form>
}
function Credential({id,approve,disabled}:{id:string,approve:()=>void,disabled:boolean}){
  const [file,setFile]=useState<{licenseNumber:string,document:string}>()
  const [error,setError]=useState(false)
  async function inspect(){
    try{setFile(await visits<{licenseNumber:string,document:string}>('/admin/users/'+id+'/credential'))}
    catch{setError(true)}
  }
  if(!file)return <><button onClick={inspect}>Inspect license</button>{error&&<p role="alert">No document available. Approval blocked.</p>}</>
  return <form onSubmit={e=>{e.preventDefault();approve()}}>
    <p>License {file.licenseNumber}</p>
    <Image unoptimized width={1200} height={1200} style={{width:'100%',height:'auto'}} src={'data:image/png;base64,'+file.document} alt="Submitted medical license"/>
    <label><input type="checkbox" required style={{display:'inline',width:'auto',minHeight:0}}/> I verified this license with the issuing authority.</label>
    <button disabled={disabled}>Confirm approval</button>
  </form>
}
type Payment={transaction:string,reference:string,status:string,feeCents:number,created:string,paidAt?:string}
function Ledger({patient}:{patient:boolean}){
  const [rows,setRows]=useState<Payment[]>()
  const [error,setError]=useState(false)
  const [page,setPage]=useState(0)
  function receipt(p:Payment){
    if(p.status!=='paid'||!p.paidAt)return
    const content=['CareSync sandbox receipt','Paid '+currency+' '+(p.feeCents/100).toFixed(2),'Transaction '+p.transaction,'Appointment '+p.reference,'Paid '+p.paidAt].join('\n')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([content],{type:'text/plain'}))
    a.download='receipt-'+p.transaction+'.txt'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  return <section className="dash" id="payments"><h2>Payment history</h2>
    <p>Sandbox transaction records only. Scheduled fees are not settled payments.</p>
    <button className="outline" onClick={async()=>{
      setError(false)
      try{setRows(await visits<Payment[]>('/payments'));setPage(0)}catch{setError(true)}
    }}>{rows?'Refresh transactions':'View transactions'}</button>
    {error&&<p role="alert">History unavailable.</p>}
    {rows?.length===0&&<p>No online payments.</p>}
    {rows?.slice(page*10,page*10+10).map(p=><article key={p.transaction}>
      <h3>{p.status==='refund_requested'?'Refund requested':p.status} · {money(p.feeCents)}</h3>
      <p>{p.paidAt??p.created} · {p.transaction}</p><p>Appointment {p.reference}</p>
      {p.status==='refund_requested'&&<p>Payment verified after the slot became unavailable. Refund awaiting processing.</p>}
      {patient&&p.status==='pending'&&<button onClick={async()=>{
        try{await visits('/payments/'+p.transaction+'/refresh','POST',{});location.reload()}catch{setError(true)}
      }}>Check payment status</button>}
      {p.status==='paid'&&p.paidAt&&<button onClick={()=>receipt(p)}>Download receipt</button>}
    </article>)}
    {page>0&&<button onClick={()=>setPage(page-1)}>Previous transactions</button>}
    {rows&&rows.length>(page+1)*10&&<button onClick={()=>setPage(page+1)}>More transactions</button>}
  </section>
}
function Inbox(){
  const [items,setItems]=useState<Inquiry[]>()
  const [error,setError]=useState(false)
  async function open(){
    setError(false)
    try{setItems(await visits<Inquiry[]>('/admin/inquiries'))}catch{setError(true)}
  }
  return <section id="inbox"><h2>Support inbox</h2>
    <button className="outline" onClick={()=>items?setItems(undefined):open()}>{items?'Close inbox':'View latest 50 messages'}</button>
    {error&&<p role="alert">Messages unavailable.</p>}
    {items?.length===0&&<p>No messages.</p>}
    {items?.map((m,i)=><article key={i}><h3>{m.subject}</h3><p>{m.name} · {m.email} · {new Date(m.createdAt).toLocaleDateString()}</p><p>{m.message}</p></article>)}
  </section>
}

export function Dashboard({area}:{area:'admin'|'operator'|'patient'}){
  const [state,setState]=useState<State>()
  const [error,setError]=useState('')
  const [revision,setRevision]=useState(0)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    const signal=controller.signal
    async function load(){
      setState(undefined)
      setError('')
      const user=await auth('me',undefined,signal)
      if(!user)throw Error('Sign in to view your dashboard.')
      if(user.accountStatus!=='active'||dashboardPath(user.role)!=='/dashboard/'+area)
        throw Error('This dashboard is unavailable to your account.')
      const result:State={user}
      if(area==='admin'){
        result.summary=await visits<Summary>('/admin/overview','GET',undefined,signal)
        result.applications=await visits<Account[]>('/admin/applications','GET',undefined,signal)
      }
      if(area==='operator')result.activity=await visits<Activity>('/analytics/operator','GET',undefined,signal)
      if(!signal.aborted)setState(result)
    }
    load().catch(e=>{if(!signal.aborted)setError(e.message)})
    return ()=>controller.abort()
  },[area,revision])
  async function decide(id:string,accountStatus:string){
    setBusy(true)
    setNotice('')
    try{
      await visits('/admin/users/'+encodeURIComponent(id)+'/status','PATCH',{accountStatus})
      setNotice('Application updated.')
      setRevision(n=>n+1)
    }catch{setNotice('Update could not be confirmed. Refresh the list before trying again.')}
    finally{setBusy(false)}
  }
  if(error)return <section className="dash"><p role="alert">{error}</p><Link href="/account">My account</Link>
    <button onClick={()=>setRevision(n=>n+1)}>Try again</button></section>
  if(!state)return <p role="status">Loading dashboard…</p>
  const {user,summary,applications,activity}=state
  return <section className="dash" data-dashboard={user.role.toLowerCase()}>
    <aside className="role-nav">
      <div className="rail-identity"><span className="rail-avatar" aria-hidden="true">{user.fullName.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</span><span><strong>{user.fullName}</strong><small>{roleLabel(user.role)}</small></span></div>
      <nav aria-label="Dashboard sections">
        <a href="#overview">Overview</a>
        {area==='patient'&&<Link href="/specialists">Find a specialist</Link>}
        {(area==='patient'||user.role==='DOCTOR')&&<a href="#appointments">Appointments</a>}
        {user.role==='DOCTOR'&&<><a href="#queue">Consultation queue</a><Link href="/schedule">Schedule</Link></>}
        {summary&&<><a href="#applications">Applications</a><a href="#accounts">Accounts and clinics</a><a href="#inbox">Support inbox</a></>}
        {area!=='operator'&&<a href="#payments">Payment history</a>}
        {area!=='patient'&&<a href="#income">Revenue</a>}
        <Link href="/settings">Profile settings</Link>
        <Link href="/account">My account</Link>
      </nav>
    </aside>
    <div className="dash role-body" id="overview">
    <div className="role-heading"><div className="role-heading-copy">
      <p className="role-caption">{area==='admin'?'Platform governance':area==='patient'?'Patient portal':user.role==='DOCTOR'?'Specialist workspace':'Clinic operator workspace'}</p>
      <h1>{area==='patient'?'My care':area==='admin'?'Platform overview':user.role==='DOCTOR'?'My practice':'Clinic activity'}</h1>
      <p>{user.fullName} · {roleLabel(user.role)}</p></div>
      {area==='patient'&&<div className="role-actions"><Link className="button outline" href="/assistant">AI Health Assistant</Link><Link className="button" href="/specialists">Find a specialist</Link></div>}
      {user.role==='DOCTOR'&&<div className="role-actions"><a className="button outline" href="#queue">Consultation queue</a><Link className="button" href="/schedule">Manage schedule</Link></div>}
      {summary&&<div className="role-actions"><a className="button" href="#applications">Review pending applications ({summary.pending})</a></div>}
      {user.role==='CLINIC_OPERATOR'&&<div className="role-actions"><a className="button outline" href="#monthly">Monthly activity</a><a className="button" href="#income">View revenue</a></div>}
    </div>
    {(summary||activity)&&<section id="income"><h2>Verified sandbox revenue</h2>
      <p>{money((summary?.income??activity?.income??[]).reduce((sum,m)=>sum+m.cents,0))}</p>
      <p>Sandbox test revenue only; not real payment settlement.</p>
      {(summary?.income??activity?.income??[]).map(m=><p key={m._id}>{m._id} · {money(m.cents)}</p>)}</section>}
    {area==='patient'&&<section id="profile-summary" className="dash"><h2>Profile summary</h2><strong>{user.fullName}</strong><p>{user.email}</p><Link href="/settings" className="button outline">Manage profile settings</Link></section>}
    {area!=='operator'&&<Ledger patient={area==='patient'}/>}
    {notice&&<p role="status">{notice}</p>}
    {summary&&<>
      <div className="dash-grid">{[['Accounts',summary.users],['Active visits',summary.activeAppointments],['Awaiting review',summary.pending]].map(([label,value])=>
        <article key={label}>{label}<strong>{value}</strong></article>)}</div>
      <section><h2>Leading departments by verified providers</h2>
      {summary.departments.length?summary.departments.map(d=><p key={d._id}>{d._id} · {d.providers}</p>):<p>No published departments yet. Verified active doctors with published departments will appear here.</p>}</section>
      <Management/><PublicationManager/><Inbox/><h2 id="applications">Pending applications</h2>
      <p>Oldest first, up to 100. Verify credentials separately before approving a provider.</p>
      {!applications?.length&&<p>No applications awaiting review.</p>}
      {applications?.map(a=><article key={a.id}><h3>{a.fullName}</h3><p>{roleLabel(a.role)} · {a.email}</p><p>Pending review{a.createdAt?' · Submitted '+new Date(a.createdAt).toLocaleDateString():''}</p>
        <details><summary>Review application</summary>
          {a.role==='DOCTOR'?<Credential id={a.id} approve={()=>decide(a.id,'active')} disabled={busy}/>:<button disabled={busy} onClick={()=>decide(a.id,'active')}>Confirm approval</button>}{' '}
          <button className="outline" disabled={busy} onClick={()=>{if(window.confirm('Reject this application?'))void decide(a.id,'rejected')}}>Reject application</button>
        </details></article>)}
    </>}
    {activity&&<>
      <section id="clinic-association"><h2>{user.role==='DOCTOR'?'Practice status':'Assigned clinics'}</h2>{user.role==='DOCTOR'&&<p>Account active · {activity.published?'Published listing':'Listing not published'}</p>}{activity.clinics?.length?activity.clinics.map((c,i)=><article key={c._id??i}><h3>{c.name}</h3><p>{[c.city,c.address].filter(Boolean).join(', ')}</p><p>Status: {c.status}</p>{user.role==='CLINIC_OPERATOR'&&c.status==='active'&&c._id&&<ClinicDescription clinic={c}/>}</article>):<p>No associated clinics. Ask an administrator or trusted steward to review your assignment.</p>}</section>

      {user.role==='DOCTOR'&&<Queue/>}<section id="monthly" className="dash monthly"><h2>Confirmed visits by month</h2>
      <p>Latest 12 months with bookings, in UTC. Scheduled fees exclude cancellations and do not indicate payment.</p>
      {activity.averageRating!==null&&<p>Average published rating · {activity.averageRating.toFixed(1)} / 5</p>}
      {!activity.monthly.length&&<p>No confirmed appointments yet.</p>}
      <div className="dash-grid">{activity.monthly.map(m=><article key={m.month}>{m.month}<strong>{m.appointments} visits</strong>
        {money(m.scheduledCents)} scheduled</article>)}</div></section>
    </>}

    {(user.role==='PATIENT'||user.role==='DOCTOR')&&<section id="appointments"><h2>Appointments</h2><AppointmentList doctor={user.role==='DOCTOR'}/></section>}</div>
  </section>
}









