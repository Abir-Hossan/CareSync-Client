import {AccountLinks} from './account-links'
import Link from 'next/link'
import {Lettering,Mark} from './artwork'

import {ThemePicker} from './theme'
import c from './copy.json'

function Brand({footer=false}:{footer?:boolean}) {
  return <Link href="/" className="brand"><Mark name="brand"/><Lettering node={footer?'4088':'3668'}/></Link>
}

export function Header({directory=false}:{directory?:boolean}){
  return <header><div className="wrap bar">
    <Brand/>
    <nav aria-label="Main">
      {directory?<Link href="/">{c[3671]}</Link>:<span aria-current="page">{c[3671]}</span>}
      <Link prefetch={false} href="/specialists" aria-current={directory?"page":undefined}>{c[3673]}</Link>
      <a href={directory?"/#departments":"#departments"}>{c[3675]}</a><a href={directory?"/#how":"#how"}>{c[3677]}</a>
      <span><Mark name="assistant"/>{c[3682]}</span>
    </nav>
    <div className="actions">
      <ThemePicker/>
      {directory?<AccountLinks/>:<><Link href="/login" className="button plain">{c[3689]}</Link>
      <Link href="/register" className="button">{c[3692]}</Link></>}
    </div>
  </div></header>
}

function Column({title,items}:{title:string,items:string[]}) {
  return <div><h2>{title}</h2>{items.map(item=><p key={item}>{item}</p>)}</div>
}

export function Footer(){
  return <footer><div className="wrap">
    <div className="columns">
      <div><Brand footer/><p>{c[4090]}</p></div>
      <Column title={c[4093]} items={[c[4096],c[4098],c[4100],c[4102],c[4104]]}/>
      <Column title={c[4107]} items={[c[4110],c[4112],c[4114],c[4116]]}/>
      <div><h2>{c[4119]}</h2><div className="social"><span><Mark name="x"/></span><span><Mark name="email"/></span></div><p>{c[4128]}</p></div>
    </div>
    <div className="legal"><span>{c[4131]}</span><span>{c[4133]}</span></div>
  </div></footer>
}
