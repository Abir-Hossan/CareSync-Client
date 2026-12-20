import {Header,Footer} from '../../components/shell'

export const metadata={title:'Find Specialists | CareSync',referrer:'no-referrer'}
export default function Layout({children}:{children:React.ReactNode}){
  return <><Header directory/><main className="grow discovery">{children}</main><Footer/></>
}
