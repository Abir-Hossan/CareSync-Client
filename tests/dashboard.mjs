import test from 'node:test'
import assert from 'node:assert/strict'
import {dashboardPath} from '../src/config/dashboard.ts'
for(const [role,area] of Object.entries({PATIENT:'patient',DOCTOR:'operator',CLINIC_OPERATOR:'operator',ADMIN:'admin'})){
  test(role,()=>assert.equal(dashboardPath(role),'/dashboard/'+area))
}
test('unknown role receives no dashboard',()=>assert.equal(dashboardPath('OTHER'),'/account'))
