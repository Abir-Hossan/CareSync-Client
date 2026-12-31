import {currency} from '../config/currency'
import Image from 'next/image'
import {Mark} from './artwork'
import type {Summary,Mode,Filters} from '../config/specialists'

export const modes:Record<Mode,string>={online:'Online video','in-person':'In-person'}
export function fee(s:Summary){
  return s.feeCents==null?'Fee unavailable':new Intl.NumberFormat('en-US',
    {style:'currency',currency,minimumFractionDigits:s.feeCents%100?2:0}).format(s.feeCents/100)
}
export function rating(s:Summary){
  return s.rating==null?'No published reviews':s.rating.toFixed(1)+' ('+s.reviewCount+(s.reviewCount===1?' review)':' reviews)')
}
export function Portrait({s}:{s:Summary}){
  return s.photo&&/^[a-z0-9-]+[.]png$/.test(s.photo)?
    <Image className="portrait" alt="" src={'/images/'+s.photo} width={888} height={1189}/>:
    <div className="portrait monogram" aria-hidden="true">{s.professionalName.replace(/^Dr\.? /i,'').split(' ').slice(0,2).map(p=>p[0]).join('')}</div>
}
export function Badge(){
  return <span className="verified-tag"><Mark name="check"/>Verified</span>
}
export function SpecialistCard({s,filters={}}:{s:Summary,filters?:Filters}){
  const back=new URLSearchParams(filters).toString()
  return <article className="panel specialist-card">
    <Portrait s={s}/>
    <div className="card-info">
      <div className="split"><Badge/><small>{fee(s)}{s.feeCents!=null?' / visit':''}</small></div>
      <div><p className="eyebrow">{s.specialization||s.department||'Specialist'}</p>
        <h3>{s.professionalName}</h3>
        <p>{s.clinics.length?[s.clinics[0].name,s.clinics[0].city].filter(Boolean).join(' · '):'No clinic listed'}</p>
      </div>
      <p className="excerpt">{s.biography||'Biography unavailable'}</p>
      <div className="split card-meta"><span><Mark name="star"/>{rating(s)}</span>
        <span>{s.modes.includes('in-person')?'In-person':'Clinic availability not listed'}</span></div>
      <div className="card-links">
        <a className="button outline" aria-label={'View profile of '+s.professionalName}
          href={'/specialists/'+s._id+(back?'?'+back:'')}>View Profile</a>
        <span>{s.slots[0]?.mode==='in-person'?'Next: '+s.slots[0].at.slice(0,10):'No clinic time shown'}</span>
      </div>
    </div>
  </article>
}
