import {Dashboard} from '../../../components/dashboard'
import {Header,Footer} from '../../../components/shell'

export default function Page(){
  return <><Header/><main className="wrap management-page grow"><Dashboard area="operator"/></main><Footer/></>
}
