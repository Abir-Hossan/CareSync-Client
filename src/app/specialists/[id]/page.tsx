import {profile,directoryUrl,query,type Params,type Specialist} from '../../../config/specialists'
import {Badge,Portrait,fee,rating,modes} from '../../../components/specialist'
import {Mark} from '../../../components/artwork'

function Availability({s}:{s:Specialist}){
  const days=Array.from(new Set(s.slots.map(slot=>slot.at.slice(0,10))))
  return <aside className="panel slots">
    <h2>Consultation availability</h2>
    <p>Times are shown in UTC. Booking is not available here.</p>
    <section><h3 className="eyebrow">Supported modes</h3>
      <div className="pair">{s.modes.map(m=><span key={m}>{modes[m]}</span>)}</div>
      {!s.modes.length&&<p>No modes listed</p>}
    </section>
    <section><h3 className="eyebrow">Upcoming times</h3>
      {!days.length&&<p>No availability published.</p>}
      {days.map((day,i)=><details key={day} open={i===0}>
        <summary>{new Date(day).toLocaleDateString('en-US',{dateStyle:'full',timeZone:'UTC'})}</summary>
        <div className="pair">{s.slots.filter(t=>t.at.startsWith(day)).map(t=>
          <time key={t.at+t.mode} dateTime={t.at}>{t.at.slice(11,16)} · {modes[t.mode]}</time>)}</div>
      </details>)}
    </section>
    <section className="split">Consultation fee <strong>{fee(s)}</strong></section>
  </aside>
}
function Information({s}:{s:Specialist}){
  return <div className="profile-column">
    <section className="panel professional">
      <Portrait s={s}/>
      <div>
        <div className="split"><Badge/><small>{s.registration}</small></div>
        <p className="eyebrow">{s.specialization||s.department||'Specialist'}</p>
        <h1>{s.professionalName}</h1>
        <p>{[s.title,s.clinics[0]?.name,s.clinics[0]?.city].filter(Boolean).join(' · ')}</p>
        <div className="split stats">
          <div>Experience<strong>{s.years==null?'Not listed':s.years+' years'}</strong></div>
          <div>Patient rating<strong><Mark name="star"/> {rating(s)}</strong></div>
          <div>Consultation fee<strong>{fee(s)}</strong></div>
        </div>
      </div>
    </section>
    <section className="panel">
      <h2>Clinical Biography</h2><p>{s.biography||'No biography published.'}</p>
      {s.conditions?.length?<p>Conditions: {s.conditions.join(', ')}</p>:null}
      <div className="pair credentials">
        <div><h3>Qualifications &amp; Credentials</h3>
          {s.qualifications?.length?s.qualifications.map((v,i)=><p key={i}>{v}</p>):<p>No qualifications published.</p>}
          {s.registration&&<p>Medical registration: {s.registration}</p>}
        </div>
        <div><h3>Clinic affiliations</h3>
          {s.clinics.map((c,i)=><p key={i}><Mark name="location"/> {[c.name,c.address,c.city].filter(Boolean).join(', ')}</p>)}
          {!s.clinics.length&&<p>No clinics listed.</p>}
        </div>
      </div>
    </section>
    <section className="panel">
      <div className="split"><h2>Patient Reviews</h2><span><Mark name="star"/> {rating(s)}</span></div>
      <div className="pair reviews">{s.reviews.map((review,i)=>
        <article key={i}><div className="split"><strong>Patient · {review.score}/5</strong>
          <time dateTime={review.date}>{review.date}</time></div><p>{review.text}</p></article>)}</div>
    </section>
  </div>
}

export default async function Detail({params,searchParams}:{params:Promise<{id:string}>,searchParams:Promise<Params>}){
  const {id}=await params
  const back=directoryUrl(query(await searchParams))
  const {data,error}=await profile(id)
  return <div className="wrap detail">
    <a href={back}>← Back to Find Specialists</a>
    {error?<div className="panel notice" role="alert">
      <h1>{error==='offline'?'Unable to load profile':'Profile unavailable'}</h1>
      {error==='offline'&&<a className="button" href={'/specialists/'+encodeURIComponent(id)}>Try again</a>}
    </div>:<div className="detail-grid"><Information s={data}/><Availability s={data}/></div>}
  </div>
}
