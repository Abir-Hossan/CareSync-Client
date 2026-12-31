import Image from 'next/image'
import Link from 'next/link'
import {Header,Footer} from '../../components/shell'
import '../../styles/dashboard.css'

export default function About(){
  return <><Header/><main className="wrap management-page grow dash about-page">
    <section className="about-intro"><div><h1>About CareSync</h1>
    <p>Our aim is to make it easier to choose a specialist and arrange a visit. You can compare fees, check clinic locations and choose an available time before you book.</p>
    </div><Image src="/images/consultation.png" width={600} height={442} alt=""/></section>
    <div className="dash-grid"><article><h2>For patients</h2><p>Search by condition or department, check the appointment details and manage your visits from your account.</p></article>
    <article><h2>For clinics</h2><p>Doctors can manage availability and review their appointment queue. Clinic operators can follow monthly activity at assigned clinics.</p></article></div>
    <Link href="/clinics" className="button">Explore clinics and departments</Link>
    <h2>When to contact us</h2>
    <p>Use CareSync for scheduling and account support. For medical advice, speak with a qualified professional. For an emergency, call your local emergency number.</p>
    <Link href="/contact">Contact support</Link>
  </main><Footer/></>
}

