export const dynamic='force-dynamic'
export const maxDuration=110
import {browse,query,directoryUrl,type Params} from '../../config/specialists'
import {SpecialistCard} from '../../components/specialist'
import {SearchBar,Sort} from '../../components/directory-form'

export default async function Directory({searchParams}:{searchParams:Promise<Params>}){
  const filters=query(await searchParams)
  const {data,error}=await browse(filters)
  const page=data?.page??1,size=data?.pageSize??6,total=data?.total??0
  const last=Math.ceil(total/size)
  const unfiltered=!Object.entries(filters).some(([k,v])=>!['sort','page','mode'].includes(k)&&!!v)
  const noPublished=data?.publishedTotal===0||(unfiltered&&total===0)
  const url=(n:number)=>directoryUrl({...filters,page:String(n)})
  const start=Math.max(1,Math.min(page-2,last-4))
  return <><form id="clear-search" action="/specialists"/>
  <form action="/specialists" className="directory" key={directoryUrl(filters)}>
    <SearchBar filters={filters} departments={data?.departments??[]}/>
    <section className="results" aria-label="Specialist results">
      <div className="panel split toolbar">
        <p aria-live="polite">{data?.items.length?'Showing '+((page-1)*size+1)+'–'+Math.min(page*size,total)+' of '+total+' verified specialists':'Search results'}</p>
        <Sort value={filters.sort}/>
      </div>
      {error?<div className="panel" role="alert">{error==='invalid'?'Check the filters and fee range.':'Unable to load specialists.'} <button className="plain">Try again</button></div>:
      data.items.length?<div className="result-grid">{data.items.map(s=><SpecialistCard key={s._id} s={s} filters={filters}/>)}</div>:
      <div className="panel notice" role="status"><h2>{noPublished?'No published specialists yet':page>last&&total>0?'No results on this page':'No specialists match your search'}</h2><p>{noPublished?'Verified in-person specialists will appear when their listings are published.':'Try another search or reset the filters.'}</p>{!noPublished&&<button form="clear-search" className="outline">Clear filters</button>}</div>}
      {last>1&&<div className="panel split pager"><p>Page {page} of {last} · {size} results per page</p>
        <nav aria-label="Results pages">
          {page>1&&<a href={url(page-1)}>Previous</a>}
          {Array.from({length:Math.min(last,5)},(_,i)=>i+start).map(n=>
            <a key={n} href={url(n)} aria-current={n===page?'page':undefined}>{n}</a>)}
          {page<last&&<a href={url(page+1)}>Next</a>}
        </nav>
      </div>}
    </section>
  </form></>
}
