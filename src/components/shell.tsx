'use client'

import {useEffect,useRef,useState} from 'react'
import {usePathname} from 'next/navigation'
import Link from 'next/link'
import {AccountLinks} from './account-links'
import {Lettering,Mark} from './artwork'
import {ThemePicker} from './theme'

function Brand({footer=false}:{footer?:boolean}){
  return <Link href="/" className="brand"><Mark name="brand"/><Lettering node={footer?'4088':'3668'}/></Link>
}

const links=[
  ['Home','/'],['Specialists','/specialists'],['Clinics','/clinics'],['AI Assistant','/assistant'],['How It Works','/#how']
]

export function Header(){
  const path=usePathname()
  const [open,setOpen]=useState(false)
  const toggle=useRef<HTMLButtonElement>(null)
  useEffect(()=>{setOpen(false)},[path])
  useEffect(()=>{
    if(!open)return
    function escape(event:KeyboardEvent){
      if(event.key==='Escape'){setOpen(false);toggle.current?.focus()}
    }
    const desktop=window.matchMedia('(min-width: 1101px)')
    function resize(){if(desktop.matches)setOpen(false)}
    window.addEventListener('keydown',escape)
    desktop.addEventListener('change',resize)
    return ()=>{window.removeEventListener('keydown',escape);desktop.removeEventListener('change',resize)}
  },[open])
  const navigation=(mobile=false)=><nav aria-label={mobile?'Mobile navigation':'Main navigation'}>
    {links.map(([label,href])=><Link key={href} href={href} prefetch={false}
      aria-current={path===href?'page':undefined} onClick={mobile?()=>setOpen(false):undefined}>{label}</Link>)}
  </nav>
  return <header className="site-header"><div className="wrap bar">
    <Brand/>
    <div className="desktop-nav">{navigation()}</div>
    <div className="actions desktop-actions"><ThemePicker/><AccountLinks/></div>
    <button ref={toggle} type="button" className="menu-toggle" aria-label={open?'Close navigation menu':'Open navigation menu'}
      aria-expanded={open} aria-controls="mobile-navigation" onClick={()=>setOpen(!open)}>
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        {open?<path d="M6 6l12 12M18 6L6 18"/>:<path d="M3 6h18M3 12h18M3 18h18"/>}
      </svg>
    </button>
    <div id="mobile-navigation" className="mobile-navigation" hidden={!open}>
      {open&&<>{navigation(true)}
      <div className="mobile-actions" onClick={event=>{if((event.target as HTMLElement).closest('a'))setOpen(false)}}>
        <ThemePicker/><AccountLinks/>
      </div></>}
    </div>
  </div></header>
}

export function Footer(){
  return <footer><div className="wrap">
    <div className="columns">
      <div><Brand footer/><p>CareSync helps patients find specialists and manage in-person appointments. For a medical emergency, contact your local emergency number.</p></div>
      <div><h2>Navigation</h2><p><Link href="/about">About us</Link></p><p><Link href="/contact">Contact support</Link></p>{links.map(([label,href])=><p key={href}><Link href={href} prefetch={false}>{label}</Link></p>)}</div>
      <div><h2>Patient access</h2><p><Link href="/login">Sign in</Link></p><p><Link href="/register">Register</Link></p><p><Link href="/account">My account</Link></p></div>
    </div>
    <div className="legal"><span>© 2026 CareSync</span><span>In-person appointment pilot</span></div>
  </div></footer>
}


