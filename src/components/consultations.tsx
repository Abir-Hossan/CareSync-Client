'use client'
import {useEffect,useState,type FormEvent} from 'react'
import {visits} from '../config/visits'

type Item={reference:string,patientName?:string,stage:'pending'|'in-progress',startAt:string}
type Notes={specialist:string,startAt:string,notes:string,prescription:string,issuedAt:string}

export function DownloadNotes({reference}:{reference:string}){
  const [error,setError]=useState(false)
  async function download(){
    setError(false)
    try{
      const data=await visits<Notes>('/appointments/'+encodeURIComponent(reference)+'/notes')
      const contents=['CareSync consultation',data.specialist,'Visit: '+data.startAt,'Issued: '+data.issuedAt,
        '',data.notes,'','Prescription',data.prescription||'None recorded'].join('\n')
      const url=URL.createObjectURL(new Blob([contents],{type:'text/plain;charset=utf-8'}))
      const a=document.createElement('a')
      a.href=url
      a.download='consultation.txt'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
    }catch{setError(true)}
  }
  return <div><p>Contains private information. Save only on a trusted device.</p>
    <button onClick={download}>Download consultation notes</button>
    {error&&<p role="alert">Unable to retrieve notes.</p>}</div>
}

export function Queue(){
  const [items,setItems]=useState<Item[]>()
  const [revision,setRevision]=useState(0)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  useEffect(()=>{
    const c=new AbortController()
    visits<Item[]>('/consultations','GET',undefined,c.signal).then(setItems)
      .catch(()=>{if(!c.signal.aborted)setMessage('Queue unavailable. Please refresh.')})
    return ()=>c.abort()
  },[revision])
  async function submit(e:FormEvent<HTMLFormElement>,reference:string){
    e.preventDefault()
    setBusy(true)
    setMessage('')
    const data=Object.fromEntries(new FormData(e.currentTarget))
    try{
      await visits('/consultations/'+encodeURIComponent(reference),'PATCH',data)
      setItems(old=>old?.filter(v=>v.reference!==reference))
      setMessage('Visit updated.')
      setRevision(n=>n+1)
    }catch{setMessage('Update could not be confirmed. Check the queue before resubmitting.')}
    finally{setBusy(false)}
  }
  return <section className="dash" id="queue"><h2>Consultation queue</h2>
    <p>Visits due in the past 24 hours and open consultations. Times use your device time zone.</p>
    <button className="outline" disabled={busy} onClick={()=>setRevision(n=>n+1)}>Refresh queue</button>
    <p role="status">{message||(!items?'Loading queue…':!items.length?'No visits waiting.':'')}</p>
    {items?.map(item=><article key={item.reference+item.stage}>
      <h3>{item.patientName||'Patient'} · {new Date(item.startAt).toLocaleString()}</h3>
      <p>Reference {item.reference}</p>
      <form className="dash" onSubmit={e=>submit(e,item.reference)}>
        {item.stage==='pending'?<label>Attendance <select required name="stage" defaultValue="">
          <option value="">Select attendance</option><option value="in-progress">Present — start visit</option>
          <option value="absent">Absent — close visit</option></select></label>:<>
          <input type="hidden" name="stage" value="completed"/>
          <label>Consultation notes<textarea name="notes" maxLength={3000} required/></label>
          <label>Prescription, if applicable<textarea name="prescription" maxLength={1500}/></label>
          <label><input type="checkbox" required style={{display:'inline',width:'auto',minHeight:0}}/> I reviewed this record for the named patient. Completion releases it to their account.</label>
        </>}
        <button disabled={busy}>{item.stage==='pending'?'Confirm attendance':'Complete and issue notes'}</button>
      </form>
    </article>)}
  </section>
}

