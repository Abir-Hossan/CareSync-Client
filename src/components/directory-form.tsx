'use client'
import {useState} from 'react'
import {Mark} from './artwork'
import type {Filters} from '../config/specialists'

export function SearchBar({filters,departments}:{filters:Filters,departments:string[]}){
  const [location,setLocation]=useState(filters.location||'')
  const [mode,setMode]=useState(filters.mode||'')
  const where={value:location,onChange:(e:React.ChangeEvent<HTMLInputElement>)=>setLocation(e.target.value),maxLength:100}
  return <>
    <div className="directory-top"><div className="wrap">
      <h1>Find a Verified Specialist</h1>
      <p className="summary">Search by physician name, medical department, condition, city, or consultation mode to compare private care options.</p>
      <div className="search">
        <label><Mark name="search"/><span>Doctor, condition, or specialty
          <input name="q" defaultValue={filters.q} maxLength={100} placeholder="e.g., Dr. Vance, migraine, or Cardiology"/></span></label>
        <label><Mark name="location"/><span>City or location
          <input {...where} name="location" placeholder="London, Boston, or All cities"/></span></label>
        <label><Mark name="video"/><span>Consultation mode
          <select name="mode" value={mode} onChange={e=>setMode(e.target.value)}>
            <option value="">Online &amp; In-Person</option><option value="online">Online video</option>
            <option value="in-person">In-person</option></select></span></label>
        <button>Search</button>
      </div>
    </div></div>
    <aside className="panel filters" aria-label="Specialist filters">
      <div className="split"><h2>Filters</h2><button form="clear-search" className="plain">Clear all</button></div>
      <label>Department<select name="department" defaultValue={filters.department}>
        <option value="">All departments</option>
        {Array.from(new Set([...departments,...(filters.department?[filters.department]:[])])).map(d=><option key={d}>{d}</option>)}
      </select></label>
      <label>Location<input {...where} placeholder="City or clinic district"/></label>
      <fieldset><legend>Consultation fee (USD)</legend><div className="pair">
        {(['min','max'] as const).map(k=><label key={k}>{k==='min'?'Min':'Max'}
          <input type="number" name={k} min="0" max="999999.99" step=".01" defaultValue={filters[k]}/></label>)}
      </div></fieldset>
      <fieldset><legend>Consultation mode</legend>
        {['online','in-person'].map(m=><label key={m} className="mode">
          <input type="checkbox" checked={!mode||mode===m} onChange={e=>setMode(e.target.checked?'':m==='online'?'in-person':'online')}/>
          {m==='online'?'Online consultation':'In-person consultation'}
        </label>)}
      </fieldset>
      <label>Available date (UTC)<input type="date" name="date" defaultValue={filters.date}/></label>
      <button className="outline">Apply filters</button>
    </aside>
  </>
}
export function Sort({value}:{value?:string}){
  return <label>Sort by <select name="sort" defaultValue={value} onChange={e=>e.target.form?.requestSubmit()}>
    <option value="relevance">Relevance</option><option value="fee">Lowest fee</option>
    <option value="rating">Top rated</option><option value="name">Name</option>
  </select></label>
}
