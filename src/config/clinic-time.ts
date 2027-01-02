// Convert a clinic's wall time to a unique UTC instant. Reject daylight-saving gaps and folds.
export function clinicInstant(date:string,time:string,timeZone:string){
  const wall=date+'T'+time
  if(!/^\d{4}-\d\d-\d\dT\d\d:(00|15|30|45)$/.test(wall))throw Error('Choose a half-hour interval.')
  const format=new Intl.DateTimeFormat('sv-SE',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  const [year,month,day]=date.split('-').map(Number)
  const [hour,minute]=time.split(':').map(Number)
  const anchor=Date.UTC(year,month-1,day,hour,minute)
  let found:Date|undefined
  for(let offset=-12*60;offset<=14*60;offset+=15){
    const at=new Date(anchor-offset*60000)
    if(format.format(at).replace(' ','T')!==wall)continue
    if(found)throw Error('This time occurs twice at the clinic. Choose another time.')
    found=at
  }
  if(!found)throw Error('This time does not exist at the clinic. Choose another time.')
  if(+found%1800000)throw Error('Choose a time aligned to the clinic’s 30-minute schedule.')
  return found.toISOString()
}
