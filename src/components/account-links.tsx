'use client'
import {useEffect,useState} from 'react'
import Link from 'next/link'
import {auth} from '../config/auth'
import c from './copy.json'

export function AccountLinks(){
  const [signedIn,setSignedIn]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    auth('me',undefined,controller.signal).then(account=>setSignedIn(!!account)).catch(()=>setSignedIn(false))
    return ()=>controller.abort()
  },[])
  return signedIn?<Link className="button account-link" href="/account">My Account</Link>:<>
    <Link href="/login" className="button plain">{c[3689]}</Link>
    <Link href="/register" className="button">{c[3692]}</Link>
  </>
}
