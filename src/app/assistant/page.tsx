'use client'
import Link from 'next/link'
import {useState,type FormEvent} from 'react'
import {Header,Footer} from '../../components/shell'
import {visits} from '../../config/visits'
import '../../styles/dashboard.css'

type Result={kind:'offline'|'unknown'|'urgent'|'directory',department?:string}
export default function Assistant(){
  const [busy,setBusy]=useState(false)
  const [reply,setReply]=useState<Result>()
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const form=e.currentTarget
    const message=new FormData(form).get('message')
    setBusy(true)
    setReply(undefined)
    try{
      setReply(await visits<Result>('/assistant','POST',{message,consent:true}))
      form.reset()
    }catch{setReply({kind:'offline'})}
    finally{setBusy(false)}
  }
  return <><Header/><main className="wrap management-page grow dash assistant-page">
    <h1>AI Health Assistant</h1>
    <aside><h2>How CareSync AI helps</h2><p>For possible emergencies, contact local emergency services now. Do not wait for a reply.</p>
    <p>This tool can suggest a department. It cannot diagnose you or replace a qualified clinician. Suggestions may be wrong.</p></aside>
    <form className="dash" onSubmit={submit}>
      <label>What do you need help with?<textarea required name="message" rows={4} minLength={3} maxLength={500} autoComplete="off"/></label>
      <p>Leave out names, contact details and identifying information. Each question is separate. CareSync does not save a chat history.</p>
      <label><input type="checkbox" required style={{display:'inline',width:'auto',minHeight:0}}/> I agree to send this question to the configured external AI service for a department suggestion.</label>
      <button disabled={busy}>{busy?'Checking…':'Ask for a department'}</button>
    </form>
    <div aria-live="polite">
      {reply?.kind==='directory'&&reply.department&&<article><h2>Suggested department</h2><Link className="button" href={'/specialists?department='+encodeURIComponent(reply.department)}>Browse {reply.department} specialists</Link></article>}
      {reply?.kind==='offline'&&<p>Assistant unavailable. Check that you are signed in as a patient or browse the directory directly.</p>}
      {reply?.kind==='unknown'&&<p>No clear department match. Ask a qualified clinician for guidance.</p>}
      {reply?.kind==='urgent'&&<p role="alert">This may be urgent. Contact local emergency services now.</p>}
    </div>
    <Link href="/specialists">Browse all specialists</Link>
  </main><Footer/></>
}

