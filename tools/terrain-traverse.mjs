// A deterministic ground-cover and geometry exercise for CPU-only CI.
// This does not execute shaders or measure full-game rendering speed.
import * as THREE from 'three'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {readField} from '../src/world/terrain/geography.js'
import {buildRanges} from '../src/world/terrain/ranges.js'
import {groundCover} from '../src/world/terrain/herbage.js'

const data=readField(readFileSync('public/assets/textures/terrain/relief.bin').buffer)
const terrain=new THREE.Group(),herbs=new THREE.Group()
const ranges=buildRanges(data.fields,new THREE.MeshBasicMaterial(),terrain)
const camera=new THREE.PerspectiveCamera()
const original=THREE.TextureLoader.prototype.load
THREE.TextureLoader.prototype.load=()=>new THREE.Texture()
let cover
try {
  cover=groundCover({},herbs,data.height,new THREE.Texture())
}finally{
  THREE.TextureLoader.prototype.load=original
}
const topologies=new Set()
const times=[]
let peakPlants=0
for(let i=0;i<1250;i++){
  const z=-435+1.2*i
  const x=i<940?-78:Math.sin(i*.13)*464
  const y=data.height(x,z)+8
  camera.position.set(x,y,z)
  const frame={camera,time:i/60,dt:1/60,quality:i>1060?'balanced':'high'}
  const start=performance.now()
  cover.update(frame)
  const dt=performance.now()-start
  if(i>60&&i<940)times.push(dt)
  const g=herbs.children[0].geometry
  peakPlants=Math.max(peakPlants,g.instanceCount)
  assert(g.instanceCount<=g.attributes.anchor.count)
  if(i%13===0) {
    for(let j=0;j<g.instanceCount;j++){
      const p=g.attributes.anchor
      const x=p.getX(j),z=p.getZ(j)
      const diff=Math.abs(p.getY(j)+.04-data.height(x,z))
      assert(diff<.01,'Airborne ground cover')
    }
  }
  if(i%7===0) {
    ranges(frame)
    for(const mesh of terrain.children) {
      const index=mesh.geometry.index
      if(topologies.has(index))continue
      topologies.add(index)
      const n=mesh.geometry.attributes.position.count
      assert.equal(index.count%3,0)
      for(const v of index.array)assert(v>=0&&v<n)
    }
  }
}
times.sort((a,b)=>a-b)
const mean=times.reduce((a,b)=>a+b)/times.length
console.log('Topologies',topologies.size,'peak plants',peakPlants)
console.log('Ground cover CPU frame time, milliseconds',{
  mean:+mean.toFixed(3),p95:+times[Math.floor(.95*times.length)].toFixed(3),
  p99:+times[Math.floor(.99*times.length)].toFixed(3),max:+times.at(-1).toFixed(3)
})
assert(topologies.size>=8)
assert(peakPlants>100)
cover.dispose()
console.log('Terrain index and ground-cover traversal checks passed.')
