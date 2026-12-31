import Link from 'next/link'
import {SpecialistCard} from './specialist'
import {Feedback} from './feedback'
import type {Summary,Results} from '../config/specialists'
import {Lettering,Mark} from './artwork'
import c from './copy.json'

const departments=[
  ['heart',c[3892],c[3894]],['brain',c[3901],c[3903]],
  ['child',c[3910],c[3912]],['skin',c[3919],c[3921]],
  ['bone',c[3928],c[3930]],['medicine',c[3937],c[3939]]
] as const
const steps=[
  ['Step 1','Find a specialist','Search the directory by name, specialty, condition or location.'],
  ['Step 2','Review the profile','Read the specialist’s published information and clinic details.'],
  ['Step 3','Choose a time','Select an available in-person appointment and review its details.'],
  ['Step 4','Manage your visit','View your appointments in your account. Payment takes place at the clinic.']
]

function SectionTitle({node,summary}:{node:'3757'|'3882'|'3944',summary:string}){
  return <div className="section-title">
    <div><h2><Lettering node={node}/></h2><p className="summary">{summary}</p></div>
    {node==='3757'&&<Link href="/specialists" prefetch={false} className="button outline">Browse All Specialists</Link>}
  </div>
}

export function HomeSections({specialists,directory}:{specialists?:Summary[],directory?:Results}){
  return <>
    <section className="band tint" id="featured"><div className="wrap">
      <SectionTitle node="3757" summary="Explore published specialist profiles and clinic information."/>
      {specialists?.length?<div className="tiles">{specialists.map(s=><SpecialistCard key={s._id} s={s}/>)}</div>:
        <p className="panel" role="status">{specialists?'No specialists published yet.':'The specialist directory is temporarily unavailable.'}</p>}
    </div></section>
    <section className="band" id="departments"><div className="wrap">
      <SectionTitle node="3882" summary="Explore six care categories. Availability depends on published specialists; these categories are not active department counts."/>
      <div className="tiles">{departments.map(([icon,title,description])=>
        <Link href={"/specialists?department="+encodeURIComponent(title)} key={title} className="panel department">
          <span><Mark name={icon}/></span><div><h3>{title}</h3><p>{description}</p></div>
        </Link>)}</div>
    </div></section>
    <section className="band tint" id="how"><div className="wrap">
      <SectionTitle node="3944" summary="A straightforward guide to scheduling an in-person clinic visit."/>
      <ol className="tiles steps">{steps.map(([step,title,description])=>
        <li className="panel" key={step}><small>{step}</small><h3>{title}</h3><p>{description}</p></li>)}</ol>
    </div></section>
    {directory&&<Feedback total={directory.total} departments={directory.departments.length} reviews={directory.feedback??[]}/>}
    <section className="band" id="about"><div className="wrap about-grid">
      <article className="panel"><h2><Lettering node="4059"/></h2>
        <p>CareSync helps patients discover specialists and schedule in-person appointments at participating clinics.</p>
        <p>Review published profiles and appointment details before choosing a visit.</p></article>
      <article className="support"><h2>Patient access</h2><p>Sign in to view and manage your appointments.</p>
        <Link href="/account" className="button outline">Go to your account</Link></article>
    </div></section>
  </>
}

