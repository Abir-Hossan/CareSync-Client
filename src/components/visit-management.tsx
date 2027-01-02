'use client'

import {useEffect,useState,type FormEvent} from 'react'
import {clinicInstant} from '../config/clinic-time'
import {Steps,type Progress} from './onboarding'
import Link from 'next/link'
import {DownloadNotes} from './consultations'
import {money} from '../config/currency'
import {capabilities} from '../config/capabilities'
import {visits,VisitError,visitTime,type Receipt,type Schedule} from '../config/visits'

type ListItem=Receipt & {patientName?:string,paymentStatus?:string,stage?:string}
type List={items:ListItem[],more:boolean}
const message=(e:unknown)=>e instanceof Error?e.message:'CareSync is temporarily unavailable.'

function Problem({error}:{error:unknown}){
  return <p role="alert">{message(error)} {error instanceof VisitError&&error.status===401&&<Link href="/login">Sign in</Link>}</p>
}

function Checkout({reference}:{reference:string}){
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  return <details><summary>Pay online · sandbox</summary>
    <form onSubmit={async e=>{
      e.preventDefault()
      setBusy(true)
      try{
        const result=await visits<{url:string}>('/payments/'+reference,'POST',{phone:new FormData(e.currentTarget).get('phone')})
        if(new URL(result.url).origin!=='https://sandbox.sslcommerz.com')throw Error()
        location.assign(result.url)
      }catch{setError('Checkout unavailable. Check payment history before retrying.');setBusy(false)}
    }}>
      <label>Sandbox phone number (test data only)<input name="phone" required pattern="01[0-9]{9}"/></label>
      <button disabled={busy}>Continue to SSLCommerz</button>
      {error&&<p role="alert">{error}</p>}
    </form></details>
}
export function AppointmentList({doctor=false}:{doctor?:boolean}={}){
  const [online,setOnline]=useState(false)
  useEffect(()=>{const c=new AbortController();capabilities(c.signal).then(v=>setOnline(v.payments)).catch(()=>{});return ()=>c.abort()},[])
  const [view,setView]=useState('upcoming')
  const [page,setPage]=useState(1)
  const [list,setList]=useState<List|null>(null)
  const [error,setError]=useState<unknown>(null)
  const [cancel,setCancel]=useState('')
  const [busy,setBusy]=useState(false)
  const [revision,setRevision]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    setList(null);setError(null)
    visits<List>('/appointments?'+new URLSearchParams({view,page:String(page)}),'GET',undefined,controller.signal)
      .then(setList).catch(e=>{if(!controller.signal.aborted)setError(e)})
    return ()=>controller.abort()
  },[view,page,revision])
  async function confirm(reference:string){
    setBusy(true);setError(null)
    try{
      await visits('/appointments/'+encodeURIComponent(reference),'PATCH',{state:'cancelled'})
      setCancel('');setRevision(n=>n+1)
    }catch(e){setError(e);setCancel('')}
    finally{setBusy(false)}
  }
  return <div className="management">
    <div className="view-tabs" aria-label="Appointment views">
      {(doctor?['upcoming']:['upcoming','past','cancelled']).map(v=><button key={v} type="button" className={v===view?'':'outline'}
        aria-pressed={v===view} onClick={()=>{setView(v);setPage(1);setCancel('')}}>{v[0].toUpperCase()+v.slice(1)}</button>)}
    </div>
    {error?<><Problem error={error}/><button className="outline" onClick={()=>setRevision(n=>n+1)}>Retry</button></>:
      !list?<p role="status">Loading appointments…</p>:!list.items.length?<div className="panel" role="status"><h3>No {view} appointments.</h3>{view==='upcoming'&&<><p>{doctor?'Offer clinic times to receive bookings.':'Find a specialist and book your next visit.'}</p><Link className="button outline" href={doctor?'/schedule':'/specialists'}>{doctor?'Manage schedule':'Find a specialist'}</Link></>}</div>:
      list.items.map(a=><article key={a.reference} className="panel visit-card">
        <div className="visit-card-info"><div className="split"><h2>{a.patientName||a.specialist||'Appointment'}</h2><span>{a.stage??a.state}</span></div>
        <p>{visitTime(a.startAt,a.venue.timeZone)} · {a.venue.timeZone}</p>
        <p>{a.venue.name} · {a.venue.address}</p>
        {a.feeCents!=null&&<p>{money(a.feeCents,a.currency)} · {a.paymentStatus??(a.state==='pending'?'Payment required':'Payment at clinic')}</p>}
        <p>Reference {a.reference}</p></div><div className="visit-card-actions">{a.stage==='completed'&&<DownloadNotes reference={a.reference}/>}
        {view==='upcoming'&&!doctor&&a.feeCents>0&&a.paymentStatus!=='paid'&&online&&<Checkout reference={a.reference}/>}
        {view==='upcoming'&&!doctor&&a.feeCents!=null&&!['paid','pending'].includes(a.paymentStatus??'')&&(cancel===a.reference?
          <div className="calls"><span>Cancel this appointment?</span>
            <button disabled={busy} onClick={()=>confirm(a.reference)}>Yes, cancel</button>
            <button className="outline" disabled={busy} onClick={()=>setCancel('')}>Keep appointment</button></div>:
          <button className="outline" onClick={()=>setCancel(a.reference)}>Cancel appointment</button>)}</div>
      </article>)}
    {list&&(page>1||list.more)&&<div className="calls">
      <button className="outline" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button>
      <span>Page {page}</span><button className="outline" disabled={!list.more} onClick={()=>setPage(p=>p+1)}>Next</button>
    </div>}
  </div>
}

export function ScheduleManager(){
  const [progress,setProgress]=useState<Progress>()
  const [clinic,select]=useState('')
  const [schedule,setSchedule]=useState<Schedule|null>(null)
  const [error,setError]=useState<unknown>(null)
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const [revision,setRevision]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    setSchedule(null);setError(null)
    setProgress(undefined)
    visits<Progress>('/doctor/onboarding-status','GET',undefined,controller.signal).then(async status=>{
      if(controller.signal.aborted)return
      setProgress(status)
      if(!status.eligible)return
      const result=await visits<Schedule>('/availability','GET',undefined,controller.signal)
      if(!controller.signal.aborted){setSchedule(result);select(result.venues[0]?.clinicId??'')}
    })
      .catch(e=>{if(!controller.signal.aborted)setError(e)})
    return ()=>controller.abort()
  },[revision])
  const zone=schedule?.venues.find(v=>v.clinicId===clinic)?.timeZone
  const offset=zone?Number(new Intl.DateTimeFormat('en-GB',{timeZone:zone,minute:'2-digit'}).format(new Date(Math.floor(Date.now()/3600000)*3600000)))%30:0
  async function add(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    const data=new FormData(event.currentTarget)
    if(!zone)return
    setBusy(true);setError(null);setNotice('')
    try{
      const at=clinicInstant(String(data.get('date')),String(data.get('time')),zone)
      await visits('/availability','POST',{clinicId:data.get('clinicId'),at})
      setNotice('Clinic time added.');setRevision(n=>n+1)
    }catch(e){setError(e)}finally{setBusy(false)}
  }
  async function remove(id:string){
    setBusy(true);setError(null);setNotice('')
    try{
      await visits('/availability/'+encodeURIComponent(id),'PATCH',{action:'remove'})
      setNotice('Clinic time removed.');setRevision(n=>n+1)
    }catch(e){setError(e)}finally{setBusy(false)}
  }
  return <div className="management">
    {notice&&<p role="status">{notice}</p>}
    {!!error&&<><Problem error={error}/><button className="outline" onClick={()=>setRevision(n=>n+1)}>Refresh schedule</button></>}
    {progress&&!progress.eligible&&<><Steps progress={progress}/><Link href="/dashboard/operator#professional">Review professional profile</Link></>}
    {!error&&progress&&<button className="outline" disabled={busy} onClick={()=>setRevision(n=>n+1)}>Refresh schedule</button>}
    {!schedule&&!error&&(!progress||progress.eligible)&&<p role="status">Loading schedule…</p>}
    {schedule&&<>
      {!schedule.enabled&&<p className="panel">An in-person listing with a fee is required before times can be published.</p>}
      {schedule.enabled&&!!schedule.venues.length&&<form className="panel schedule-form" onSubmit={add}>
        <h2>Add clinic time</h2>
        <label>Clinic<select name="clinicId" value={clinic} onChange={e=>select(e.target.value)} required>{schedule.venues.map(v=><option key={v.clinicId} value={v.clinicId}>{v.name}</option>)}</select></label>
        <label>Date ({zone})<input type="date" name="date" required/></label>
        <label>Time ({zone}, 30-minute intervals)<input type="time" name="time" min={offset?'00:15':'00:00'} step="1800" required/></label>
        <button disabled={busy}>Add time</button>
      </form>}
      <h2>Reserved appointments</h2>
      <AppointmentList doctor/>
      <section className="panel visit-card"><h2>Open times</h2>
        {!schedule.offers.length&&<p>No open times.</p>}
        {schedule.offers.map(o=><div className="split" key={o.slotId}>
          <span>{visitTime(o.at,o.venue.timeZone)} · {o.venue.timeZone} · {o.venue.name}</span>
          <button className="outline" disabled={busy} onClick={()=>remove(o.slotId)}>Remove</button>
        </div>)}
      </section>
    </>}
  </div>
}



