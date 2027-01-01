export const dynamic='force-dynamic'
export const maxDuration=110
import Link from 'next/link'
import {Header,Footer} from '../../components/shell'
import {browse,activeClinics} from '../../config/specialists'
import '../../styles/dashboard.css'

export default async function Clinics(){
  const [clinics,directory]=await Promise.all([activeClinics(),browse({})])
  return <><Header/><main className="wrap management-page grow dash clinics-page">
    <h1>Clinics and departments</h1>
    <h2>Departments with published in-person specialists</h2>
    {directory.error?<p role="alert">Departments could not be loaded.</p>:directory.data.departments.length?
      <div className="dash-grid">{directory.data.departments.map(d=><Link className="button outline" key={d}
        href={'/specialists?department='+encodeURIComponent(d)}>{d}<span>Find specialists →</span></Link>)}</div>:<p>{clinics.data?.length?'Active clinics are listed below, but no verified specialists have published department associations yet.':'No published departments yet. Departments appear when verified specialists publish their in-person listings.'}</p>}
    <h2>Active clinics</h2>
    {clinics.error?<p role="alert">Clinics could not be loaded.</p>:clinics.data.length?
      <div className="dash-grid">{clinics.data.map((c,i)=><article key={i}><h3>{c.name}</h3>
        <p>{[c.address,c.city].filter(Boolean).join(', ')}</p><p>{c.description}</p>
        {c.city&&<Link className="button outline" href={'/specialists?location='+encodeURIComponent(c.city)}>Specialists in {c.city}</Link>}
      </article>)}</div>:<p>No active clinics are currently listed. Check again when clinics have been activated.</p>}
  </main><Footer/></>
}

