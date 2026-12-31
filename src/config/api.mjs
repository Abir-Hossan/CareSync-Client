export function apiBase(value=process.env.NEXT_PUBLIC_API_URL,deployment=process.env.NEXT_PUBLIC_CARESYNC_ENV,hosted=process.env.VERCEL==='1') {
  if(deployment==='staging'){
    if(value!=='/api')throw Error('Hosted staging requires relative /api')
    return '/api'
  }
  if(hosted|| (deployment!==undefined&&!['local','production'].includes(deployment)))throw Error('Explicit staging mode required on hosted Client')
  const url=URL.parse(value??'')
  const loopback=url&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)
  if(!url||typeof value!=='string'||value!==value.trim()||/[?#]/.test(value)||url.username||url.password||
     url.pathname!=='/api'||value!==url.origin+'/api'||!loopback||url.protocol!=='http:'||deployment==='production')
    throw Error('Local Client requires an absolute loopback HTTP API URL ending in /api')
  return value
}
