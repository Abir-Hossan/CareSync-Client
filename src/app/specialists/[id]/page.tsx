export const dynamic='force-dynamic'
export const maxDuration=110
import {profile,directoryUrl,query,type Params,type Specialist} from '../../../config/specialists'
import {Badge,Portrait,fee,rating} from '../../../components/specialist'
import {Mark} from '../../../components/artwork'
import {Booking} from '../../../components/booking'

function Availability({s}:{s:Specialist}){
  return <aside className="panel slots" id="booking">
    <h2>Book an in-person appointment</h2>
    <p>Choose a published clinic time. Times use the clinic’s local time zone.</p>
    <section className="split">Visit fee <strong>{fee(s)}</strong></section>
    <Booking profileId={s._id} offers={s.offers??[]} visitFee={fee(s)}/>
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
        {!!s.offers?.length&&<a className="button profile-book-link" href="#booking">Book an appointment</a>}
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
