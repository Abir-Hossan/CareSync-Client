export function apiBase(value=process.env.NEXT_PUBLIC_API_URL,deployment=process.env.NEXT_PUBLIC_CARESYNC_ENV,hosted=process.env.VERCEL==='1') {
  const url=URL.parse(value??'')
  const loopback=url&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)
  if((deployment!==undefined&&!['local','staging','production'].includes(deployment))||
    (hosted&&!['staging','production'].includes(deployment))||
    !url||typeof value!=='string'||!/^https?:\/\//.test(value)||value!==value.trim()||/[?#]/.test(value)||
    url.username||url.password||url.pathname!=='/api'||
    !(url.protocol==='https:'||(url.protocol==='http:'&&loopback&&!hosted&&deployment!=='staging'&&deployment!=='production'))||
    (deployment==='staging'&&value!=='https://api-staging.abirhossan.com/api'))
    throw Error('Set NEXT_PUBLIC_API_URL to the approved absolute HTTPS API URL ending in /api (local loopback HTTP only)')
  return url.href
}
