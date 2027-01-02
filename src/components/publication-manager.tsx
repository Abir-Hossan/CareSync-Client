'use client'
import {useCallback,useEffect,useState,type FormEvent} from 'react'
import {visits} from '../config/visits'
import {Steps,type Progress} from './onboarding'

type Candidate={userId:string,fullName:string,email:string,profileId:string,published:boolean,department:string}
type Clinic={id:string,name:string,address:string,city?:string,timeZone:string}
type Detail=Progress & {doctorUserId:string,doctorName:string,doctorEmail:string,profileId:string,professionalName:string,
  biography:string,specialization?:string,updatedAt:string,published:boolean,
  listing?:{department?:string,feeCents?:number,clinicIds?:string[]},
  clinics:Clinic[]}

export function PublicationManager(){
  const [candidates,setCandidates]=useState<Candidate[]>([])
  const [selected,setSelected]=useState('')
  const [detail,setDetail]=useState<Detail>()
  const [department,setDepartment]=useState('')
  const [fee,setFee]=useState('')
  const [clinicIds,setClinicIds]=useState<string[]>([])
  const [reviewed,setReviewed]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')

  const load=useCallback(async()=>{
    setBusy(true);setError('')
    try{setCandidates(await visits<Candidate[]>('/admin/publication-candidates'))}
    catch{setError('Verified doctor profiles could not be loaded. Refresh and try again.')}
    finally{setBusy(false)}
  },[])
  useEffect(()=>{void load()},[load])

  async function inspect(userId:string){
    setSelected(userId);setDetail(undefined);setError('');setNotice('');setReviewed(false)
    if(!userId)return
    setBusy(true)
    try{
      const value=await visits<Detail>('/admin/publication/'+encodeURIComponent(userId))
      setDetail(value)
      setDepartment(value.listing?.department??value.specialization??'')
      setFee(value.listing?.feeCents===undefined?'':(value.listing.feeCents/100).toFixed(2))
      setClinicIds(value.listing?.clinicIds??[])
    }catch{setError('Doctor publication details could not be loaded. Refresh the candidate list.')}
    finally{setBusy(false)}
  }
  async function publish(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(!detail||busy)return
    const amount=Number(fee)
    if(!Number.isFinite(amount)||amount<0||amount>999999.99){
      setError('Enter a valid consultation fee.');return
    }
    if(!clinicIds.length){setError('Select at least one active clinic.');return}
    setBusy(true);setError('');setNotice('')
    try{
      const result=await visits<{published:boolean}>('/admin/publication','POST',{
        profileId:detail.profileId,expectedUpdatedAt:detail.updatedAt,department:department.trim(),
        feeCents:Math.round(amount*100),clinicIds,reviewed:true
      })
      setNotice(result.published?'Doctor listing published successfully.':'Publication could not be confirmed.')
      await inspect(selected)
      await load()
    }catch(e){setError(e instanceof Error?e.message:'Publication failed. Inspect the profile again before retrying.')}
    finally{setBusy(false)}
  }
  return <section className="dash" id="doctor-publication">
    <h2>Doctor listing publication</h2>
    <p>Only active, credential-verified doctors are listed. Review their clinic assignment and consultation fee before publishing.</p>
    <button className="outline" type="button" disabled={busy} onClick={()=>void load()}>Refresh verified doctors</button>
    {error&&<p role="alert">{error}</p>}
    {notice&&<p role="status">{notice}</p>}
    {!candidates.length&&!busy&&<p>No active verified doctor profiles are ready for publication.</p>}
    {!!candidates.length&&<label>Verified doctor
      <select value={selected} disabled={busy} onChange={e=>void inspect(e.target.value)}>
        <option value="">Choose a doctor</option>
        {candidates.map(c=><option key={c.userId} value={c.userId}>{c.fullName} · {c.email} · {c.published?'Published':'Not published'}</option>)}
      </select>
    </label>}
    {detail&&<Steps progress={detail}/>}
    {detail&&<form className="dash" onSubmit={publish}>
      <p><strong>{detail.professionalName}</strong> · {detail.doctorEmail}</p>
      <p>{detail.biography||'No biography supplied.'}</p>
      <label>Public department
        <input required minLength={2} maxLength={100} value={department} onChange={e=>setDepartment(e.target.value)} disabled={busy}/>
      </label>
      <label>Consultation fee (USD)
        <input required type="number" min="0" max="999999.99" step="0.01" value={fee} onChange={e=>setFee(e.target.value)} disabled={busy}/>
      </label>
      <fieldset>
        <legend>Active clinics</legend>
        {!detail.clinics.length&&<p>No active clinics with a valid address and time zone are available.</p>}
        {detail.clinics.map(clinic=><label key={clinic.id}>
          <input type="checkbox" checked={clinicIds.includes(clinic.id)} disabled={busy}
            onChange={e=>setClinicIds(current=>e.target.checked?[...current,clinic.id]:current.filter(id=>id!==clinic.id))}/>
          {clinic.name} · {[clinic.city,clinic.address].filter(Boolean).join(', ')} · {clinic.timeZone}
        </label>)}
      </fieldset>
      <label><input type="checkbox" required checked={reviewed} onChange={e=>setReviewed(e.target.checked)} disabled={busy}/>
        I reviewed this doctor profile and verified the selected clinic information.
      </label>
      <button disabled={busy||!detail.clinics.length||!detail.checks['Credential verification']||!detail.checks['Professional details']}>{busy?'Saving…':detail.published?'Update published listing':'Publish specialist listing'}</button>
    </form>}
  </section>
}
