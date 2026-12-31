'use client'
import {useState} from 'react'
import type {Specialist} from '../config/specialists'
export function Feedback({total,departments,reviews}:{total:number,departments:number,reviews:Specialist['reviews']}){
  const [index,setIndex]=useState(0)
  const review=reviews[index%reviews.length]
  return <section className="band"><div className="wrap">
    <h2>CareSync directory</h2>
    <p>{total} verified specialists offering in-person visits · {departments} departments with published in-person specialists</p>
    {review&&<article className="panel">
      <h3>Recent patient feedback</h3>
      <div aria-live="polite"><blockquote>{review.text}</blockquote><p>{review.score} / 5 · {review.date}</p></div>
      {reviews.length>1&&<div className="calls">
        <button className="outline" onClick={()=>setIndex(i=>(i+reviews.length-1)%reviews.length)}>Previous review</button>
        <button onClick={()=>setIndex(i=>(i+1)%reviews.length)}>Next review</button></div>}
    </article>}
  </div></section>
}
