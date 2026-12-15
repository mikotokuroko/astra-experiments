// Check soil plants against independently sampled triangles through all
// four transitions. Trees anchored on ledges use a separate downwards ray
// through each rock band at every level of detail.
import {rangeMotion} from '../src/world/terrain/morph.js'
import {sampleGeometry} from './terrain/heights.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {buildEscarpments} from '../src/world/terrain/stone.js'
import {readBands} from '../src/world/terrain/walls.js'
import {readField} from '../src/world/terrain/geography.js'
import {buildRanges} from '../src/world/terrain/ranges.js'
import {resolveForest} from '../src/world/terrain/canopy.js'
const soil=new Map()
const data=readField(readFileSync('public/assets/textures/terrain/relief.bin').buffer)
data.scans=(await new GLTFLoader().parseAsync(readFileSync('public/assets/models/scans/crags.glb').buffer,'')).scene
if(!process.argv.includes('--sculpt'))data.bands=readBands(readFileSync('public/assets/textures/terrain/ledges.bin').buffer)
const root=new T.Group(),walls=[]
const rock=buildEscarpments({materials:{rock:{},moss:{}},captureCliff:p=>walls.push(p)},data,root)
assert.equal(walls.length,13)

const forest=resolveForest(data,rock.surface,rock.anchor)
const stems=[]

for(let j=0;j<forest.forest.length;j+=5){
  const x=forest.forest[j]/16,z=forest.forest[j+1]/16,y=forest.bases[j/5],r=forest.forest[j+2]/256
  if(y>data.height(x,z))stems.push({x,y,z,r})
  else{
    const u=Math.floor(x/384)+4,v=Math.floor(z/384)+4,id=u+v*8
    if(!soil.has(id))soil.set(id,[])
    soil.get(id).push({x:x/3+512-u*128,z:z/3+512-v*128,y,offset:j/5*4})
  }
}
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
root.updateMatrixWorld()
for(const dist of [0,580,1060]){
  for(const t of stems)t.h=data.height(t.x,t.z)
  for(const mesh of root.children.slice(0,walls.length)){
    const g=mesh.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    const box=g.boundingBox
    const position=box.max.clone()
    position.x+=dist
    rock.update({camera:{position},quality:'high'})
    for(const t of stems){
      const {x,z}=t
      if(x<box.min.x||x>box.max.x||z<box.min.z||z>box.max.z)continue
      ray.ray.origin.set(x,490,z)
      const hit=ray.intersectObject(mesh,false)[0]
      if(hit&&hit.point.y>t.h){t.h=hit.point.y;t.hit=mesh.name}
    }
  }
  const bad=[],gaps=[]
  for(const t of stems){
    const gap=t.y-t.h
    if(gap>0)bad.push({...t,gap})
    gaps.push(gap)
  }
  bad.sort((a,b)=>b.gap-a.gap)
  console.log('Ledge trees',stems.length,'distance',dist,'smallest contact',(-Math.max(...gaps)).toFixed(3))
  if(bad.length)console.log(bad.slice(0,3))
  assert.equal(bad.length,0)
  assert.ok(stems.length>350)
}


const motion=rangeMotion(forest),plots=new T.Group()
const update=buildRanges(data.fields,new T.MeshBasicMaterial(),plots,null,rock.seams,motion)
assert.ok(!motion.rise.includes(32767),'Unsampled tree roots')
const distances=[0,193,223.99,224,300,439,497.99,498,600,881,967.99,968,1050,1564,1707.99,1708,1820]
let tested=0,peak=-Infinity,maxError=0,bytes=0
for(const [id,list] of soil){
  const u=id%8,v=Math.floor(id/8)
  const mesh=plots.getObjectByName('Orrel range · 3 m · '+u+'/'+v)
  const g=mesh.geometry
  const shift=g.attributes.tbRise.array
  bytes+=shift.byteLength
  for(let i=0;i<129*129;i++){
    if(i%129!==0&&i%129!==128&&i>=129&&i<129*128)continue
    for(let j=0;j<4;j++)assert.equal(shift[i*4+j],0,'Moving inter-tile edge')
  }
  const w=motion.weights.subarray(id*4,id*4+4)
  for(const d of distances){
    const position=g.boundingBox.max.clone()
    position.x+=d
    update({camera:{position},quality:'high'})
    const ground=sampleGeometry(g,w)
    assert.ok(w.reduce((a,b)=>a+b,0)<=1.0001)
    for(const p of list){
      let bottom=p.y
      for(let i=0;i<4;i++)bottom+=motion.rise[p.offset+i]*w[i]/64
      const actual=ground(p.x,p.z)
      if(d===0)maxError=Math.max(maxError,Math.abs(data.height((u-4)*384+p.x*3,(v-4)*384+p.z*3)-actual))
      peak=Math.max(peak,bottom-actual)
      tested++
    }
  }
}
console.log({soil:tested/distances.length,distances:distances.length,tested,peak,maxError,bytes})
assert.ok(peak<-.09,'Tree above the displayed soil')
assert.ok(maxError<.00001,'Nearby terrain disagrees with the flight surface')
assert.equal(stems.length+tested/distances.length,forest.bases.length)
