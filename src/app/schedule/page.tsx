import Link from 'next/link'
import {Header,Footer} from '../../components/shell'
import {ScheduleManager} from '../../components/visit-management'

export default function Schedule(){
  return <><Header/><main className="wrap management-page grow"><Link href="/account">← My account</Link>
    <h1>Schedule management</h1><ScheduleManager/></main><Footer/></>
}
