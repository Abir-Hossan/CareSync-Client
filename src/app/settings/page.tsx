'use client'
import Image from 'next/image'
import {imageData} from '../../config/image'
import Link from 'next/link'
import {useState,useEffect,type FormEvent} from 'react'
import {Header,Footer} from '../../components/shell'
import {visits} from '../../config/visits'
import '../../styles/dashboard.css'

type Profile={avatar?:string,fullName:string,phone:string,bio:string}
export default function Settings(){
  const [profile,setProfile]=useState<Profile>()
  const [status,setStatus]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    const c=new AbortController()
    visits<Profile>('/auth/profile','GET',undefined,c.signal).then(setProfile)
      .catch(()=>{if(!c.signal.aborted)setStatus('Could not load profile. Check your sign-in and connection.')})
    return ()=>c.abort()
  },[])
  async function upload(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const form=e.currentTarget
    setBusy(true)
    try{
      const avatar=await imageData(new FormData(form).get('photo'),320)
      await visits('/auth/avatar','PATCH',{avatar})
      setProfile(p=>p&&({...p,avatar}))
      form.reset()
      setStatus('Account photo saved.')
    }catch(error){setStatus(error instanceof Error?error.message:'Could not save photo.')}
    finally{setBusy(false)}
  }
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    setStatus('')
    setBusy(true)
    try{
      await visits('/auth/me','PATCH',Object.fromEntries(new FormData(e.currentTarget)))
      setStatus('Profile saved.')
    }catch{setStatus('Save could not be confirmed. Check your name, phone number and connection.')}
    finally{setBusy(false)}
  }
  return <><Header/><main className="wrap management-page grow dash settings-page">
    <Link href="/account">My account</Link><h1>Profile settings</h1>
    <p>These details belong to your account. Editing them does not change a public specialist listing.</p>
    {profile&&<form className="dash" onSubmit={upload}>
      {profile.avatar&&<Image alt="Account photo" width={100} height={100} style={{objectFit:'cover',borderRadius:'50%'}} unoptimized src={'data:image/png;base64,'+profile.avatar}/>}
      <label>Account photo<input name="photo" type="file" accept="image/png,image/jpeg" required/></label>
      <button disabled={busy}>Save photo</button>
    </form>}
    {profile&&<form className="dash" onSubmit={save}>
      <label>Full name<input name="fullName" required minLength={2} maxLength={100} defaultValue={profile.fullName}/></label>
      <label>Phone number<input type="tel" name="phone" autoComplete="tel" maxLength={25} defaultValue={profile.phone}/></label>
      <label>Short bio<textarea name="bio" rows={4} maxLength={500} defaultValue={profile.bio}/></label>
      <button disabled={busy}>{busy?'Saving…':'Save changes'}</button>
    </form>}
    <p role="status">{status||(!profile?'Loading profile…':'')}</p>
  </main><Footer/></>
}


