import test from 'node:test'
import assert from 'node:assert/strict'
import {setup,step} from './world.mjs'
import {lineage,recoveredName,ancestralPairs} from '../src/core/house.js'

test('The north gallery and the carved family tree share one register',()=>{
  assert.equal(lineage.length,9)
  assert.equal(new Set(lineage).size,9)
  assert.equal(recoveredName,'Vesper Orrel')
  assert.deepEqual(ancestralPairs.slice().reverse().flat(),lineage.slice(0,8).map(n=>n.toUpperCase()))
  assert.ok(['Alder','Isolde'].every(n=>lineage.includes(n)))
})

test('Reading the restored record acknowledges the change and preserves its identity',()=>{
  for(const [site,id,x,z,old,newText] of [
    ['home','register',0,664.5,/scraped away/,/Let him choose/],
    ['home','portrait',-4.7,672.24,/unsigned portrait/,/Vesper Orrel/],
    ['crypt','bell',0,-806,/tremble/,/still/]
  ]){
    for(const restored of [false,true]){
      const g=setup({intro:true,site,stage:restored?6:site==='crypt'?3:0})
      g.enter()
      g.player.set(x,g.player.y,z)
      const [tx,,tz]=g.location.points[id]
      g.walkYaw=Math.atan2(x-tx,z-tz)
      step(g,.2)
      g.interact()
      assert.equal(g.page,id)
      assert.equal(g.mode,'reading')
      const words=g.folio.join(' ')
      assert.match(words,restored?newText:old)
      assert.doesNotMatch(words,restored?old:newText)
      g.escape()
      assert.equal(g.folio,undefined)
      step(g,.2)
      g.interact()
      assert.equal(g.progress.read.filter(n=>n===id).length,1)
    }
  }
})

