'use client'
import {useState,type FormEvent} from 'react'
import {Header,Footer} from '../../components/shell'
import {visits} from '../../config/visits'
import '../../styles/dashboard.css'

export default function Contact(){
  const [busy,setBusy]=useState(false)
  const [status,setStatus]=useState('')
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const form=e.currentTarget
    setBusy(true)
    setStatus('')
    try{
      await visits('/contact','POST',Object.fromEntries(new FormData(form)))
      form.reset()
      setStatus('Your message was saved for the support team.')
    }catch{setStatus('Delivery could not be confirmed. Check your details or try again later.')}
    finally{setBusy(false)}
  }
  return <><Header/><main className="wrap management-page grow dash contact-page">
    <h1>Contact support</h1>
    <aside><h2>Support information</h2><p>For account and booking questions only. Do not include medical details or passwords. For emergencies, call your local emergency number.</p></aside>
    <form className="dash" onSubmit={submit}>
      <label>Name<input name="name" required minLength={2} maxLength={100} autoComplete="name"/></label>
      <label>Email<input name="email" type="email" required autoComplete="email"/></label>
      <label>Subject<input name="subject" required minLength={2} maxLength={100}/></label>
      <label>Message<textarea name="message" rows={6} required minLength={10} maxLength={1500}/></label>
      <p>Administrators can review your message. Messages are scheduled for deletion after 30 days.</p>
      <button disabled={busy}>{busy?'Sending…':'Send message'}</button>
      <p role="status">{status}</p>
    </form>
  </main><Footer/></>
}

