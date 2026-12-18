import Image from 'next/image'
import {Lettering,Mark} from './artwork'
import {Button} from './controls'
import c from './copy.json'

const specialists = [
  ['elena-vance', c[3779], '3781'],
  ['marcus-sterling', c[3817], '3819'],
  ['nadia-al-mansoor', c[3855], '3857']
] as const

const departments = [
  ['heart', c[3892], c[3894]], ['brain', c[3901], c[3903]],
  ['child', c[3910], c[3912]], ['skin', c[3919], c[3921]],
  ['bone', c[3928], c[3930]], ['medicine', c[3937], c[3939]]
] as const

const steps = [
  [c[3950], c[3952], c[3954]], [c[3957], c[3959], c[3961]],
  [c[3964], c[3966], c[3968]], [c[3971], c[3973], c[3975]]
]

const assurances = [
  ['verified', c[4010], c[4012]], ['calendar', c[4017], c[4019]],
  ['lock', c[4024], c[4026]], ['network', c[4031], c[4033]]
] as const

const metrics = [
  [c[3988], c[3989], c[3991]], [c[3994], c[3996], c[3998]],
  [c[4001], c[4002], c[4004]]
]

function SectionTitle({node,summary}:{node:'3757'|'3882'|'3944',summary:string}) {
  return <div className="section-title">
    <div><h2><Lettering node={node}/></h2><p className="summary">{summary}</p></div>
    {node==='3757' && <Button className="outline" disabled>{c[3762]}</Button>}
  </div>
}

function Featured(){
  return <section className="band tint" id="featured"><div className="wrap">
    <SectionTitle node="3757" summary={c[3759]}/>
    <div className="tiles">
      {specialists.map(([photo,field,title])=>
        <article key={field} className="panel profile">
          <Image src={`/images/${photo}.png`} alt="" width={888} height={1189}/>
          <div className="profile-body">
            <div className="status"><span><Mark name="check"/>{c[3774]}</span><small>{c[3776]}</small></div>
            <div className="details"><strong>{field}</strong><h3><Lettering node={title}/></h3><p>{c[3783]}</p></div>
            <div className="availability">
              <p><Mark name="star"/>{c[3789]}</p>
              <p><Mark name="video"/>{c[3794]}</p>
            </div>
          </div>
          <div className="profile-actions"><Button disabled className="outline">{c[3798]}</Button><Button disabled>{c[3801]}</Button></div>
        </article>)}
    </div>
  </div></section>
}

function Trust(){
  return <section className="band" id="trust"><div className="wrap">
    <div className="trust-grid">
      <div><h2><Lettering node="3981"/></h2><p className="summary">{c[3983]}</p>
        <div className="metrics">{metrics.map(([label,description,value])=>
          <div key={label} className="panel metric">
            <div><strong>{label}</strong><p>{description}</p></div><small>{value}</small>
          </div>)}</div>
      </div>
      <div className="assurances tiles">
        {assurances.map(([icon,title,description])=>
          <article key={title} className="panel"><Mark name={icon}/><h3>{title}</h3><p>{description}</p></article>)}
      </div>
    </div>
    <div className="panel feedback">
      <div className="review-heading">
        <div><strong>{c[4037]}</strong><h3><Lettering node="4038"/></h3></div>
        <div className="actions"><small>{c[4041]}</small>
          <button type="button" disabled aria-label="Previous review"><Mark name="prev"/></button>
          <button type="button" disabled aria-label="Next review"><Mark name="next"/></button>
        </div>
      </div>
      <div className="review-copy"><p>{c[4051]}</p><strong>{c[4053]}</strong></div>
    </div>
  </div></section>
}

export function HomeSections(){
  return <>
    <Featured/>
    <section className="band" id="departments"><div className="wrap">
      <SectionTitle node="3882" summary={c[3884]}/>
      <div className="tiles">
        {departments.map(([icon,title,description])=>
          <article key={title} className="panel department">
            <span><Mark name={icon}/></span><div><h3>{title}</h3><p>{description}</p></div>
          </article>)}
      </div>
    </div></section>
    <section className="band tint" id="how"><div className="wrap">
      <SectionTitle node="3944" summary={c[3946]}/>
      <ol className="tiles steps">{steps.map(([step,title,description])=>
        <li className="panel" key={step}><small>{step}</small><h3>{title}</h3><p>{description}</p></li>)}</ol>
    </div></section>
    <Trust/>
    <section className="band tint" id="about"><div className="wrap about-grid">
      <article className="panel"><h2><Lettering node="4059"/></h2><p>{c[4061]}</p><p>{c[4063]}</p></article>
      <article className="support" id="support"><h2><Lettering node="4067"/></h2><p>{c[4069]}</p>
        <button type="button" disabled><Mark name="support"/>{c[4075]}</button><p>{c[4077]}</p>
      </article>
    </div></section>
  </>
}
