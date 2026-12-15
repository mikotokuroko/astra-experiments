import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {loadSkyAccess,skyFile,skyGrid} from '../src/world/priory/skylight.js'

test('The stored sky field covers the court and shades the recessed stone',async t=>{
  const data=readFileSync(new URL('../public'+skyFile,import.meta.url))
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,skyFile)
    return new Response(data)
  })
  const map=await loadSkyAccess()
  const {width,height,depth,data:voxels}=map.image
  assert.deepEqual([width,height,depth],skyGrid.size)
  const lookup=(x,y,z)=>{
    const [i,j,k]=[x,y,z].map((v,axis)=>Math.floor((v-skyGrid.corner[axis])*skyGrid.density))
    return voxels[i+width*(j+height*k)]
  }
  const open=lookup(2,.53,0),column=lookup(8,20,-13.25)
  assert.ok(open>220)
  assert.ok(column>12&&column<open*.53)
  assert.ok(lookup(4,10,-13.25)>column+24)
  map.dispose()
})

test('The loader rejects a valid compressed stream with incomplete lighting data',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(gzipSync(new Uint8Array(32))))
  await assert.rejects(loadSkyAccess(),/Incomplete lighting volume/)
})

