export const dynamic='force-dynamic'
export const maxDuration=110
import Link from 'next/link'
import {browse} from '../config/specialists'
import {Header,Footer} from '../components/shell'
import {HomeSections} from '../components/home-sections'
import Image from 'next/image'
import {Mark} from '../components/artwork'
import {Button} from '../components/controls'
import c from '../components/copy.json'

function Search({departments}:{departments:string[]}){
  return <form action="/specialists" className="search" id="specialists" aria-label="Search specialists, conditions, and locations">
    <input type="hidden" name="mode" value="in-person"/>
    <label><Mark name="specialty"/><span>{c[3721]}<select name="department"><option value="">{c[3726]}</option>{departments.map(d=><option key={d}>{d}</option>)}</select><Mark name="down"/></span></label>
    <label><Mark name="search"/><span>{c[3732]}<input name="q" maxLength={100} placeholder={c[3735]}/></span></label>
    <label><Mark name="location"/><span>{c[3744]}<input name="location" maxLength={100} placeholder="City or clinic"/></span></label>
    <Button type="submit">{c[3751]}</Button>
  </form>
}

export default async function Home(){
  const {data}=await browse({sort:'rating'})
  return <><Header/><main className="grow"><div className="wrap intro">
    <section className="hero">
      <div>
        <p className="eyebrow">{c[3700]}</p>
        <h1>Find a specialist for your next visit.</h1>
        <p className="summary">{c[3704]}</p>
        <div className="calls">
          <Link prefetch={false} className="button" href="/specialists">{c[3708]}</Link>
          <a href="#how" className="button outline">{c[3711]}</a>
        </div>
      </div>
      <div className="photo"><Image src="/images/consultation.png" alt="Physician speaking calmly with a patient in a sunlit private consultation suite" width={1280} height={714} priority/></div>
    </section>
    <Search departments={data?.departments??[]}/>
  </div><HomeSections directory={data} specialists={data?.items.slice(0,3)}/></main><Footer/></>
}


