import Link from 'next/link'
import {Header,Footer} from '../../components/shell'
import {AppointmentList} from '../../components/visit-management'

export default function Appointments(){
  return <><Header/><main className="wrap management-page grow"><Link href="/account">← My account</Link>
    <h1>Appointments</h1><AppointmentList/></main><Footer/></>
}
