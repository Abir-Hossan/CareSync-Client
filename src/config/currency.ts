// The booking and sandbox settlement contract uses USD cents.
export const currency='USD' as const
export const money=(cents:number,code:string=currency)=>new Intl.NumberFormat('en-US',{style:'currency',currency:code}).format(cents/100)
