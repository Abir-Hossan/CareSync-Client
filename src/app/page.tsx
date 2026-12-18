import {Header,Footer} from '../components/shell'
import {HomeSections} from '../components/home-sections'
import Image from 'next/image'
import {Lettering,Mark} from '../components/artwork'
import {Button} from '../components/controls'
import c from '../components/copy.json'

function SearchPreview(){
  return <section className="search" id="specialists" aria-label="Search specialists, conditions, and locations">
    <label><Mark name="specialty"/><span>{c[3721]}<select disabled defaultValue="all"><option value="all">{c[3726]}</option></select><Mark name="down"/></span></label>
    <label><Mark name="search"/><span>{c[3732]}<input disabled placeholder={c[3735]}/></span></label>
    <label><Mark name="location"/><span>{c[3744]}<input disabled placeholder={c[3747]}/></span></label>
    <Button disabled>{c[3751]}</Button>
  </section>
}

export default function Home(){
  return <><Header/><main className="grow"><div className="wrap intro">
    <section className="hero">
      <div>
        <p className="eyebrow">{c[3700]}</p>
        <h1><Lettering node="3702"/></h1>
        <p className="summary">{c[3704]}</p>
        <div className="calls">
          <a className="button" href="#specialists">{c[3708]}</a>
          <a href="#how" className="button outline">{c[3711]}</a>
        </div>
      </div>
      <div className="photo"><Image src="/images/consultation.png" alt="Physician speaking calmly with a patient in a sunlit private consultation suite" width={1280} height={714} priority/></div>
    </section>
    <SearchPreview/>
  </div><HomeSections/></main><Footer/></>
}
