export function dashboardPath(role:string){
  switch(role){
    case 'ADMIN':return '/dashboard/admin'
    case 'DOCTOR':
    case 'CLINIC_OPERATOR':return '/dashboard/operator'
    case 'PATIENT':return '/dashboard/patient'
    default:return '/account'
  }
}

export function roleLabel(role:string){return ({ADMIN:'Administrator',PATIENT:'Patient',DOCTOR:'Doctor',CLINIC_OPERATOR:'Clinic operator'} as Record<string,string>)[role]??'Account'}
