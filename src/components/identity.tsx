'use client'
import {useState,useEffect,type FormEvent,useRef} from 'react'
import Link from 'next/link'
import {apiBase} from '../config/api.mjs'
import {imageData} from '../config/image'
import {dashboardPath,roleLabel} from '../config/dashboard'
import Image from 'next/image'
import {useRouter} from 'next/navigation'
import {auth,type Account} from '../config/auth'
import {capabilities,type Capabilities} from '../config/capabilities'
import {ThemePicker} from './theme'
import {Field,Button} from './controls'
import {Mark,Lettering} from './artwork'
import '../styles/identity.css'

type Mode='login'|'register'|'forgot'|'reset'|'account'
const headings={login:'Sign in to CareSync',register:'Create your CareSync account',
  forgot:'Forgot password?',reset:'Choose a new password',account:'Your account'}

function message(error:unknown){
  return error instanceof Error && error.constructor===Error ? error.message : 'Unable to reach CareSync. Please try again.'
}

export function Identity({mode}:{mode:Mode}){
  const register=mode==='register', login=mode==='login', reset=mode==='reset'
  const [role,setRole]=useState('PATIENT')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [account,setAccount]=useState<Account|null>(null)
  const [visible,setVisible]=useState(false)
  const [services,setServices]=useState<Capabilities>()
  const token=useRef('')
  const router=useRouter()
  useEffect(()=>{
    if(!['login','register','forgot','account'].includes(mode))return
    const controller=new AbortController()
    capabilities(controller.signal).then(setServices).catch(()=>{})
    return ()=>controller.abort()
  },[mode])

  useEffect(()=>{
    const google=new URLSearchParams(location.search).get('google')
    if(google==='linked')setNotice('Google account linked successfully.')
    else if(google==='link-failed')setError('Google account could not be linked. Confirm the Google email matches your CareSync account.')
    else if(google==='link-required')setError('Sign in before linking a Google account.')
    else if(google)setError(google==='disabled'?'Google sign-in is not configured.':google==='cancelled'?'Google sign-in cancelled.':'Google sign-in failed. Existing accounts can sign in with email and link Google from their account.')
    if(reset&&location.hash){
      token.current=new URLSearchParams(location.hash.slice(1)).get('token')||''
      history.replaceState(history.state,'',location.pathname)
    }
    if(mode!=='account')return
    const controller=new AbortController()
    async function refresh(){
      try{
        const user=await auth('me',undefined,controller.signal)
        if(!user){setAccount(null);router.replace('/login');return}
        setAccount(user)
      }catch(e){if(!controller.signal.aborted){setAccount(null);setError(message(e))}}
    }
    void refresh()
    window.addEventListener('focus',refresh)
    return ()=>{controller.abort();window.removeEventListener('focus',refresh)}
  },[mode,reset,router])

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy||(mode==='forgot'&&!services?.recovery))return
    const data=new FormData(event.currentTarget)
    const read=(key:string)=>String(data.get(key)||'')
    const email=read('email').trim(),password=read('password')
    setError('');setNotice('')
    if((register||reset)&&password!==read('confirm')){setError('Passwords do not match.');return}
    setBusy(true)
    try{
      if(register){
        const user=await auth('register',{email,password,fullName:read('fullName').trim(),
          dateOfBirth:read('dateOfBirth'),role,...(role==='DOCTOR'?{licenseNumber:read('licenseNumber'),credential:await imageData(data.get('credential'),1200)}:{})})
        setNotice(user?.accountStatus==='pending'?'Application received. Administrative approval is required.':'Account created. You can sign in now.')
      }else if(login){
        await auth('login',{email,password})
        router.replace('/account')
      }else if(reset){
        await auth('reset-password',{token:token.current,password})
        token.current=''
        setNotice('Password changed. Please sign in again.')
      }else if(mode==='forgot'){
        await auth('forgot-password',{email})
        setNotice('If your account is eligible, check your email for a reset link.')
      }else{
        await auth('logout',{})
        setAccount(null)
        router.replace('/login')
      }
    }catch(e){setError(message(e))}
    finally{setBusy(false)}
  }

  return <div className={mode==='account'?'identity account-view':'identity'}>
    <aside>
      <div className="id-top"><Link href="/" className="id-logo"><Mark name="idBrand"/><Lettering node="4088"/></Link><Link href="/">Back to Home</Link></div>
      <div><Image src="/images/consultation.png" alt="" width={1280} height={714} priority/>
        <h2><Lettering node={register?'5291':'5209'}/></h2>
        <p>{register?'Patients can sign in after registration. Physicians and clinic operators require approval.':'Sign in for patients, verified physicians, clinic operators, and platform administrators.'}</p>
      </div>
      <p>Admin accounts are provisioned internally by CareSync.</p>
    </aside>
    <main className="identity-main">
      <ThemePicker/>
      {mode==='account'&&<Link href="/" className="account-home">Back to Home</Link>}
      <div className={register?'identity-form registration':'identity-form'}>
        {login&&process.env.NODE_ENV==='development'&&<div className="view-switch"><label htmlFor="view">Auth &amp; account state</label>
          <select id="view" value="login" onChange={e=>router.push(e.target.value==='forgot'?'/forgot':'/login')}>
            <option value="login">Default Login</option><option value="forgot">Password recovery</option>
          </select></div>}
        <form method="post" onSubmit={submit} aria-busy={busy}>
          {register&&process.env.NODE_ENV==='development'&&<div className="view-switch"><span>Registration &amp; account state</span><span>{role==='PATIENT'?'Patient Registration':'Professional application'}</span></div>}
          <div><h1>{login||register?<Lettering node={login?'5227':'5309'}/>:headings[mode]}</h1>
            {login&&<p>Access your Patient, Doctor / Clinic Operator, or Admin workspace.</p>}
            {register&&<p>Select your account type to begin. Public Admin registration is disabled.</p>}
          </div>
          {error&&<p role="alert">{error}</p>}
          {notice?<p role="status">{notice}</p>:mode==='account'?<>
            {account?<><div className="account-summary"><strong>{account.fullName}</strong><p>{account.email}</p><small className="account-role">{roleLabel(account.role)}</small></div><Link href={dashboardPath(account.role)}>Open dashboard</Link><Link href="/settings">Edit profile</Link>
              {services?.google&&<button type="button" className="outline" onClick={()=>location.assign(apiBase()+'/auth/google/link')}>Link Google account</button>}
              {(account.role==='PATIENT'||account.role==='DOCTOR')&&<Link href="/appointments">View appointments</Link>}
              {account.role==='DOCTOR'&&<Link href="/schedule">Manage schedule</Link>}
              <Button type="submit" disabled={busy}>{busy?'Signing out…':'Sign out'}</Button></>:!error&&<p role="status">Checking session…</p>}
          </>:<>
            {register&&<>
              <div className="role-pick">
                <button type="button" aria-pressed={role==='PATIENT'} onClick={()=>setRole('PATIENT')}>Patient / User</button>
                <button type="button" aria-pressed={role!=='PATIENT'} onClick={()=>setRole('DOCTOR')}>Doctor / Operator</button>
              </div>
              {role!=='PATIENT'&&<label>Professional role<select value={role} onChange={e=>setRole(e.target.value)}>
                <option value="DOCTOR">Doctor</option><option value="CLINIC_OPERATOR">Clinic operator</option></select></label>}
              {role==='DOCTOR'&&<>
                <label>License number<input required name="licenseNumber" minLength={2} maxLength={100}/></label>
                <label>License image (PNG or JPEG)<input required type="file" name="credential" accept="image/png,image/jpeg"/></label>
              </>}
            </>}
            {(login||(register&&role==='PATIENT'))&&<><button type="button" className="outline" disabled={!services?.google} onClick={()=>location.assign(apiBase()+"/auth/google")}><Mark name="google"/>{register?'Register with Google':'Continue with Google'}</button>{!services?.google&&<p className="rules">Google sign-in is currently unavailable. Use email instead.</p>}</>}
            {login&&<p className="center">or sign in with email</p>}
            {register&&<div className="pair">
              <Field label="Full name *" name="fullName" id="fullName" required minLength={2} maxLength={100} autoComplete="name"/>
              <Field label="Date of birth *" name="dateOfBirth" id="dob" type="date" required autoComplete="bday" max={new Date().toISOString().slice(0,10)}/>
            </div>}
            {!reset&&<Field label="Email address" id="email" name="email" type="email" autoComplete="email" required maxLength={254}/>}
            {mode!=='forgot'&&<>
              <div className={login?'password-row':'pair'}>
                {login&&(services?.recovery?<Link href="/forgot">Forgot password?</Link>:<p className="rules">Password recovery delivery is currently unavailable.</p>)}
                <div className="secret"><Field label="Password" name="password" id="password" required type={visible?'text':'password'}
                  minLength={login?1:15} pattern={login?undefined:'(?=.*[a-z])(?=.*[A-Z]).{15,128}'}
                  maxLength={128} autoComplete={login?'current-password':'new-password'}/><button type="button" aria-pressed={visible} aria-label={visible?'Hide passwords':'Show passwords'} onClick={()=>setVisible(!visible)}><Mark name="eye"/></button></div>
                {!login&&<Field label="Confirm password" id="confirm" name="confirm" required type={visible?'text':'password'} autoComplete="new-password"/>}
              </div>

              {!login&&<p className="rules">Use 15–128 characters with uppercase and lowercase letters.</p>}
            </>}
            {mode==='forgot'&&!services?.recovery&&<p role="status">Password recovery delivery is currently unavailable. Please contact CareSync support.</p>}
            <Button type="submit" disabled={busy||(mode==='forgot'&&!services?.recovery)}>{busy?'Please wait…':login?'Sign in':register?role==='PATIENT'?'Create Patient Account':'Submit application':reset?'Change password':'Request reset link'}</Button>
          </>}
          {mode!=='account'&&<p className="center">{login?<>New to CareSync? <Link href="/register">Create an account</Link></>:<Link href="/login">Sign in</Link>}</p>}
        </form>
      </div>
    </main>
  </div>
}






