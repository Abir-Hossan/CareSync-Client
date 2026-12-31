'use client'

import {useRef,useState} from 'react'
import Link from 'next/link'
import {visits,VisitError,visitTime,type Offer,type Receipt} from '../config/visits'

export function Booking({profileId,offers,visitFee}:{profileId:string,offers:Offer[],visitFee:string}){
  const [selected,setSelected]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [signIn,setSignIn]=useState(false)
  const [receipt,setReceipt]=useState<Receipt|null>(null)
  const request=useRef('')
  const offer=offers.find(o=>o.slotId===selected)
  async function confirm(){
    if(!offer||busy)return
    if(!request.current)request.current=crypto.randomUUID()
    setBusy(true);setError('');setSignIn(false)
    try{
      const result=await visits<Receipt>('/appointments','POST',{profileId,slotId:offer.slotId,terms:offer.terms,requestId:request.current})
      setReceipt(result)
    }catch(e){
      setError(e instanceof Error?e.message:'Unable to book the appointment.')
      setSignIn(e instanceof VisitError&&e.status===401)
    }finally{setBusy(false)}
  }
  if(receipt)return <div role="status" className="booking-box"><h3>{receipt.state==='confirmed'?'Appointment confirmed':receipt.state==='pending'?'Slot reserved for up to 10 minutes. Pay in Appointments to confirm.':'Appointment cancelled'}</h3>
    <p>{visitTime(receipt.startAt,receipt.venue.timeZone)} · {receipt.venue.name}</p>
    <Link className="button outline" href="/appointments">View appointments</Link></div>
  if(!offers.length)return <p>No bookable clinic times are currently published.</p>
  return <div className="booking-box">
    <div className="booking-mode"><small>Consultation mode</small><strong>In-person clinic</strong></div>
    <label htmlFor="visit-time">Available clinic time</label>
    <select id="visit-time" value={selected} disabled={busy} onChange={e=>{
      setSelected(e.target.value);request.current='';setError('');setSignIn(false)
    }}>
      <option value="">Choose a time</option>
      {offers.map(o=><option key={o.slotId} value={o.slotId}>
        {visitTime(o.at,o.venue.timeZone)} · {o.venue.name} ({o.venue.timeZone})
      </option>)}
    </select>
    {offer&&<section className="visit-summary"><h3>Appointment summary</h3>
      <dl className="booking-details"><div><dt>Date and time</dt><dd>{visitTime(offer.at,offer.venue.timeZone)}</dd></div><div><dt>Time zone</dt><dd>{offer.venue.timeZone}</dd></div><div><dt>Clinic</dt><dd>{offer.venue.name}</dd></div><div><dt>Address</dt><dd>{offer.venue.address}</dd></div><div className="booking-fee"><dt>Visit fee</dt><dd>{visitFee}</dd></div></dl></section>}
    <button type="button" disabled={!offer||busy} onClick={confirm}>{busy?'Confirming…':'Confirm appointment'}</button>
    {error&&<p role="alert">{error} {signIn&&<Link href="/login">Sign in</Link>}</p>}
    {error&&!signIn&&<Link href="/appointments">Check your appointments before retrying</Link>}
    {error&&!signIn&&<button className="plain" type="button" onClick={()=>location.reload()}>Refresh availability</button>}
    <p>Check your booking for payment instructions.</p>
  </div>
}



