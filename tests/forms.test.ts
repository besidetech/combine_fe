import assert from 'node:assert/strict'
import test from 'node:test'
import {newDraft,normalizeDraft,resizeProfiles,matrix,pasteProfile,validateDraft,periodLabel,loadTimeLabels} from '../src/forms.ts'

test('editing multiple days and periods preserves original data and repeats each profile',()=>{
  const original=newDraft('bgp1');original.energy!.demand=[[1,2,3],[4,5,6]]
  original.energy!.renewable=[[0,0,0],[1,1,1]];original.energy!.purchase_tariffs=[[.1,.2,.3],[.4,.5,.6]];original.energy!.sale_tariffs=[[.1,.1,.1],[.2,.2,.2]]
  const resized=resizeProfiles(original,5,3)
  assert.deepEqual(resized.energy!.demand,[[1,2,3,1,2],[4,5,6,4,5],[1,2,3,1,2]])
  assert.deepEqual(matrix(original.energy!.demand),[[1,2,3],[4,5,6]])
  assert.equal(validateDraft(resized).length,0)
})
test('pasting Excel tabs accepts Italian decimals and rejects missing cells',()=>{
  assert.deepEqual(pasteProfile('1\t0\t0,30\t0,10\n2\t0\t0,20\t0,10'),[[1,0,.3,.1],[2,0,.2,.1]])
  assert.throws(()=>pasteProfile('1\t0\t.3'),/quattro colonne/)
  assert.throws(()=>pasteProfile('1\t0\tno\t.1'),/quattro colonne/)
})
test('offer minima, scheduling windows and scenario probabilities give actionable errors',()=>{
  const offers=newDraft('wdp');offers.offers![0].minimum=3
  assert.ok(validateDraft(offers).some(s=>s.includes('minima supera')))
  const energy=newDraft('bgp1');energy.energy!.non_interruptible=[{id:'Lavatrice',hourly_energy:1,duration:4,earliest:1,latest:2}]
  assert.ok(validateDraft(energy).some(s=>s.includes('durata')))
  energy.deterministic=false;energy.scenarios={count:2,demand_sigma:0,renewable_sigma:0,probabilities:[.2,.3]}
  assert.ok(validateDraft(energy).some(s=>s.includes('sommare a 1')))
})
test('advanced input accepts minimal energy data and supplies device defaults',()=>{
  const d=normalizeDraft({name:'Tre ore',deterministic:true,energy:{demand:[1,2,1],renewable:[0,0,0],purchase_tariffs:[.3,.2,.3],sale_tariffs:[.1,.1,.1],storages:[{id:'battery',capacity:2,initial:0}]}} as never,'bgp1')
  assert.deepEqual(d.energy!.non_interruptible,[])
  assert.equal(d.energy!.storages[0].input_efficiency,1)
  assert.deepEqual(validateDraft(d),[])
})
test('period labels use a consistent one-based display and calendar when present',()=>{
  assert.equal(periodLabel(0),'Periodo 1')
  assert.ok(periodLabel(1,'2026-10-31T00:00:00').includes('01:00'))
})

test('load times use the planning start and zero-based activation indices',()=>{
  const times=loadTimeLabels('2026-12-23T00:00:00',24)
  assert.equal(times[8],'08:00')
  assert.equal(times[13],'13:00')
  assert.deepEqual(loadTimeLabels('2026-12-23T09:30:00',2),['09:30','10:30'])
})
test('load times include dates across midnight and retain periods for missing starts',()=>{
  const times=loadTimeLabels('2026-12-31T23:00:00',2)
  assert.match(times[0],/31\/12.*23:00/)
  assert.match(times[1],/01\/01.*00:00/)
  assert.deepEqual(loadTimeLabels('',2),['Periodo 1','Periodo 2'])
})
