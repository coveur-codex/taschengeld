import test from 'node:test'
import assert from 'node:assert/strict'
import { ledger, rate } from './ledger.mjs'

const start='2026-11-07'
const child={type:'new',birth:'2018-11-21',name:'Test',cents:600,rev:0}

test('Satz ab dem sechsten Geburtstag',()=>{
  assert.equal(rate('2020-11-07','2026-11-06'),0)
  assert.equal(rate('2020-11-07',start),50)
  assert.equal(rate('2016-11-07',start),250)
})

test('Nachholen über Geburtstag am Samstag, ohne doppelte Gutschrift',()=>{
  const state=ledger(':memory:')
  state(start,child)
  assert.equal(state(start).children[0].balance,600)
  const later=state('2026-11-30')
  assert.deepEqual(later.entries.map(e=>e.cents),[150,150,100,600])
  assert.deepEqual(state('2026-11-30'),later)
})

test('Teilzahlung, Vorschuss, Sammelauszahlung und Korrektur',()=>{
  const state=ledger(':memory:')
  state(start,child)
  state(start,{...child,rev:1})
  state(start,{type:'pay',id:1,cents:500,rev:2})
  const partial=state(start,{type:'pay',id:2,cents:1000,rev:3})
  assert.deepEqual(partial.children.map(c=>c.balance),[100,-400])
  const paid=state(start,{type:'all',rev:4})
  assert.deepEqual(paid.children.map(c=>c.balance),[0,-400])
  assert.throws(()=>state(start,{type:'all',rev:4}),/Stand geändert/)
  assert.equal(state('2026-11-14').children[1].balance,-300)
  const fixed=state('2026-11-14',{type:'set',id:2,cents:-50,rev:7})
  assert.equal(fixed.entries[0].cents,250)
  assert.equal(fixed.children[1].balance,-50)
})

test('Ungültige Beträge und Daten verändern den Stand nicht',()=>{
  const state=ledger(':memory:')
  assert.throws(()=>state(start,{...child,birth:'2018-02-31'}))
  assert.throws(()=>state(start,{...child,cents:0.1}))
  assert.equal(state(start).rev,0)
})
