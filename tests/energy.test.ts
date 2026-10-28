import assert from 'node:assert/strict'
import test from 'node:test'
import { domain,resizeHorizon,selectedDevices } from '../src/energy.ts'

const data={sets:{periodi:['t1','t2'],sn:['k1','k2'],si:['j1'],days:['g1']},aliases:{t:'periodi',h:'periodi',k:'sn',i:'sn',j:'si',g:'days'},
  dimensions:{dd:['k'],n:['k'],d:['t','g'],pacq:['g','t'],enmax:['j']},
  parameters:{dd:{k1:1,k2:2},n:{k1:2,k2:1},d:{'t1.g1':3,'t2.g1':4},pacq:{'g1.t1':.1,'g1.t2':.2},enmax:{j1:5}},scalars:{}}

test('extending the horizon repeats the imported profile and preserves original input',()=>{
  const result=resizeHorizon(data,4)
  assert.deepEqual(domain(result,'t'),['t1','t2','t3','t4'])
  assert.deepEqual(result.parameters.d,{'t1.g1':3,'t3.g1':3,'t2.g1':4,'t4.g1':4})
  assert.equal(result.parameters.pacq['g1.t4'],.2)
  assert.deepEqual(result.parameters.dd,data.parameters.dd)
  assert.equal(domain(data,'t').length,2)
})

test('shortening a horizon leaves complete matching temporal domains',()=>{
  const result=resizeHorizon(data,1)
  assert.deepEqual(result.parameters.d,{'t1.g1':3})
  assert.deepEqual(result.parameters.pacq,{'g1.t1':.1})
  assert.throws(()=>resizeHorizon(data,0))
  assert.throws(()=>resizeHorizon(data,1.5))
})

test('selecting devices removes only excluded loads and their parameters',()=>{
  const result=selectedDevices(data,['k2'],[])
  assert.deepEqual(domain(result,'k'),['k2'])
  assert.deepEqual(domain(result,'i'),['k2'])
  assert.deepEqual(result.parameters.dd,{k2:2})
  assert.deepEqual(result.parameters.n,{k2:1})
  assert.deepEqual(result.parameters.enmax,{})
  assert.deepEqual(result.parameters.d,data.parameters.d)
  assert.deepEqual(domain(data,'k'),['k1','k2'])
})

test('custom period labels survive saving, trimming and extension',()=>{
  const custom=structuredClone(data)
  custom.sets.periodi=['morning','evening']
  custom.parameters.d={'morning.g1':3,'evening.g1':4}
  custom.parameters.pacq={'g1.morning':.1,'g1.evening':.2}
  assert.deepEqual(resizeHorizon(custom,2),custom)
  const extended=resizeHorizon(custom,4)
  assert.deepEqual(domain(extended,'t').slice(0,2),['morning','evening'])
  assert.equal(extended.parameters.d['morning.g1'],3)
  assert.equal(Object.keys(extended.parameters.d).length,4)
  assert.throws(()=>resizeHorizon(custom,1001))
})
