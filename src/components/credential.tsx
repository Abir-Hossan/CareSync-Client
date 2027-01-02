'use client'
import {useState} from 'react'
import Image from 'next/image'
import {visits} from '../config/visits'

export function Credential({id,approve,disabled}:{id:string,approve:(at:string)=>void,disabled:boolean}){
  const [file,setFile]=useState<{licenseNumber:string,document:string,submittedAt:string}>()
  const [error,setError]=useState(false)
  async function inspect(){
    setError(false)
    try{setFile(await visits<{licenseNumber:string,document:string,submittedAt:string}>('/admin/users/'+id+'/credential'))}
    catch{setError(true)}
  }
  if(!file)return <><button type="button" onClick={inspect}>Inspect license</button>{error&&<p role="alert">No document available. Approval blocked.</p>}</>
  return <form onSubmit={e=>{e.preventDefault();approve(file.submittedAt)}}>
    <p>License {file.licenseNumber}</p>
    <Image unoptimized width={1200} height={1200} style={{width:'100%',height:'auto'}} src={'data:image/png;base64,'+file.document} alt="Submitted medical license"/>
    <label><input type="checkbox" required style={{display:'inline',width:'auto',minHeight:0}}/> I verified this license with the issuing authority.</label>
    <button disabled={disabled}>Confirm credential review</button>
  </form>
}
