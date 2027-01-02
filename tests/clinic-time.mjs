import test from 'node:test'
import assert from 'node:assert/strict'
import {clinicInstant} from '../src/config/clinic-time.ts'
test('clinic wall times convert uniquely and reject DST gaps and folds',()=>{
  assert.equal(clinicInstant('2027-01-01','00:30','Asia/Dhaka'),'2026-12-31T18:30:00.000Z')
  assert.equal(clinicInstant('2027-01-01','09:15','Asia/Kathmandu'),'2027-01-01T03:30:00.000Z')
  assert.throws(()=>clinicInstant('2027-03-14','02:30','America/New_York'),/does not exist/)
  assert.throws(()=>clinicInstant('2027-11-07','01:30','America/New_York'),/twice/)
  assert.throws(()=>clinicInstant('2027-02-30','10:00','UTC'))
})
