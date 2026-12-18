'use client'
import {useState,useEffect,type FormEvent,useRef} from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {useRouter} from 'next/navigation'
import {auth,type Account} from '../config/auth'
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
  const token=useRef('')
  const router=useRouter()

  useEffect(()=>{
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
    if(busy)return
    const data=new FormData(event.currentTarget)
    const read=(key:string)=>String(data.get(key)||'')
    const email=read('email').trim(),password=read('password')
    setError('');setNotice('')
    if((register||reset)&&password!==read('confirm')){setError('Passwords do not match.');return}
    setBusy(true)
    try{
      if(register){
        const user=await auth('register',{email,password,fullName:read('fullName').trim(),
          dateOfBirth:read('dateOfBirth'),role})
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

  return <div className="identity">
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
      <div className={register?'identity-form registration':'identity-form'}>
        {login&&<div className="view-switch"><label htmlFor="view">Auth &amp; account state</label>
          <select id="view" value="login" onChange={e=>router.push(e.target.value==='forgot'?'/forgot':'/login')}>
            <option value="login">Default Login</option><option value="forgot">Password recovery</option>
          </select></div>}
        <form method="post" onSubmit={submit} aria-busy={busy}>
          {register&&<div className="view-switch"><span>Registration &amp; account state</span><span>{role==='PATIENT'?'Patient Registration':'Professional application'}</span></div>}
          <div><h1>{login||register?<Lettering node={login?'5227':'5309'}/>:headings[mode]}</h1>
            {login&&<p>Access your Patient, Doctor / Clinic Operator, or Admin workspace.</p>}
            {register&&<p>Select your account type to begin. Public Admin registration is disabled.</p>}
          </div>
          {error&&<p role="alert">{error}</p>}
          {notice?<p role="status">{notice}</p>:mode==='account'?<>
            {account?<><p>{account.fullName}</p><p>{account.email}</p><p>{account.role}</p>
              <Button type="submit" disabled={busy}>{busy?'Signing out…':'Sign out'}</Button></>:!error&&<p role="status">Checking session…</p>}
          </>:<>
            {register&&<>
              <div className="role-pick">
                <button type="button" aria-pressed={role==='PATIENT'} onClick={()=>setRole('PATIENT')}>Patient / User</button>
                <button type="button" aria-pressed={role!=='PATIENT'} onClick={()=>setRole('DOCTOR')}>Doctor / Operator</button>
              </div>
              {role!=='PATIENT'&&<label>Professional role<select value={role} onChange={e=>setRole(e.target.value)}>
                <option value="DOCTOR">Doctor</option><option value="CLINIC_OPERATOR">Clinic operator</option></select></label>}
            </>}
            {(register||login)&&<button type="button" disabled className="outline" title="Google sign-in is unavailable"><Mark name="google"/>{register?'Register with Google':'Continue with Google'}</button>}
            {login&&<p className="center">or sign in with email</p>}
            {register&&<div className="pair">
              <Field label="Full name *" name="fullName" id="fullName" required minLength={2} maxLength={100} autoComplete="name"/>
              <Field label="Date of birth *" name="dateOfBirth" id="dob" type="date" required autoComplete="bday" max={new Date().toISOString().slice(0,10)}/>
            </div>}
            {!reset&&<Field label="Email address" id="email" name="email" type="email" autoComplete="email" required maxLength={254}/>}
            {mode!=='forgot'&&<>
              <div className={login?'password-row':'pair'}>
                {login&&<Link href="/forgot">Forgot password?</Link>}
                <div className="secret"><Field label="Password" name="password" id="password" required type={visible?'text':'password'}
                  minLength={login?1:15} pattern={login?undefined:'(?=.*[a-z])(?=.*[A-Z]).{15,128}'}
                  maxLength={128} autoComplete={login?'current-password':'new-password'}/><button type="button" aria-pressed={visible} aria-label="Show passwords" onClick={()=>setVisible(!visible)}><Mark name="eye"/></button></div>
                {!login&&<Field label="Confirm password" id="confirm" name="confirm" required type={visible?'text':'password'} autoComplete="new-password"/>}
              </div>

              {!login&&<p className="rules">Use 15–128 characters with uppercase and lowercase letters.</p>}
            </>}
            <Button type="submit" disabled={busy}>{busy?'Please wait…':login?'Sign in':register?role==='PATIENT'?'Create Patient Account':'Submit application':reset?'Change password':'Request reset link'}</Button>
          </>}
          {mode!=='account'&&<p className="center">{login?<>New to CareSync? <Link href="/register">Create an account</Link></>:<Link href="/login">Sign in</Link>}</p>}
        </form>
      </div>
    </main>
  </div>
}
