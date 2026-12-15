// Sample the open rim against the independent 3 m survey at all three
// distances. A culled grid cell at the lip of the falls used to reveal
// the river through a thin wedge of rock in the western gorge.
import {sampleGeometry} from './terrain/heights.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {buildEscarpments} from '../src/world/terrain/stone.js'
import {readBands} from '../src/world/terrain/walls.js'
import {readField} from '../src/world/terrain/geography.js'
import {buildRanges} from '../src/world/terrain/ranges.js'
const queries=[]
const data=readField(readFileSync('public/assets/textures/terrain/relief.bin').buffer)
data.scans=(await new GLTFLoader().parseAsync(readFileSync('public/assets/models/scans/crags.glb').buffer,'')).scene
if(!process.argv.includes('--sculpt'))data.bands=readBands(readFileSync('public/assets/textures/terrain/ledges.bin').buffer)
const root=new T.Group(),walls=[]
const rock=buildEscarpments({materials:{rock:{},moss:{}},captureCliff:p=>walls.push(p)},data,root)
assert.equal(walls.length,13)
const cam=new T.PerspectiveCamera(44,1.6,.135,9600)
const a=new T.Vector3(),b=new T.Vector3(),pt=new T.Vector3(),worst=[]
let total=0,points=0,exposed=0,peak=-Infinity
for(const [index,p] of walls.entries()){
  const mesh=root.children[index],g=mesh.geometry
  const buffers=new Set()
  assert.equal(mesh.name,p.name)
  for(const distance of [0,580,1060]){
    const position=g.boundingBox.max.clone()
    position.x+=distance
    rock.update({camera:{position},quality:'high'})
    const tri=g.index.array,sides=new Set()
    buffers.add(tri)
    assert.ok(g.attributes.position.count<65536)
    for(let i=0;i<tri.length;i+=3)for(let j=0;j<3;j++){
      const v=tri[i+j],w=tri[i+(j+1)%3]
      // Opposite directed edges meet inside the sheet.
      if(!sides.delete(w+65536*v))sides.add(v+65536*w)
    }
    let max=-Infinity
    for(const edge of sides){
      total++
      a.fromBufferAttribute(g.attributes.position,edge%65536)
      b.fromBufferAttribute(g.attributes.position,Math.floor(edge/65536))
      const n=Math.ceil(a.distanceTo(b)/.092)+1
      let gap=-Infinity
      for(let i=0;i<=n;i++){
        pt.copy(a).lerp(b,i/n)
        gap=Math.max(gap,pt.y-data.height(pt.x,pt.z))
        if(i%4===0)queries.push(pt.toArray())
        points++
      }
      if(gap>-.1)exposed++
      max=Math.max(max,gap)
    }
    if(max>-.1)worst.push([p.name,distance,max])
    peak=Math.max(peak,max)
  }
  assert.equal(buffers.size,3)
}
console.log('Rim audit',{faces:walls.length,total,points,peak,exposed})
if(worst.length)console.log(worst)
assert.equal(exposed,0,'Every visible boundary needs an embedded return')
cam.position.set(-187,119,394)
cam.lookAt(0,69,0)
cam.updateMatrixWorld()
rock.update({quality:'high',camera:cam})
root.updateMatrixWorld()
const ray=new T.Raycaster(),ledge=root.getObjectByName('Falls · -153')
let probes=0
for(let x=492;x<520;x++)for(let y=405;y<411;y++){
  ray.setFromCamera({x:x/460-1,y:1-y/287.5},cam)
  const hit=ray.intersectObject(ledge,false)[0]
  assert.ok(hit&&hit.distance<85,`Waterfall seam at ${x},${y}`)
  probes++
}
console.log(probes,'probes into the aperture all hit stone')

// Grade each camera distance against the rendered triangles themselves.
const testRoot=new T.Group()
const update=buildRanges(data.fields,new T.MeshBasicMaterial(),testRoot,null,rock.seams)
const tiles=new Map()
for(const [x,y,z] of queries){
  const u=Math.floor((x+1536)/384),v=Math.floor((z+1536)/384)
  const tag='Orrel range · 3 m · '+u+'/'+v
  if(!tiles.has(tag))tiles.set(tag,[])
  tiles.get(tag).push([(x+1536-u*384)/3,(z+1536-v*384)/3,y])
}
for(const dist of [0,300,600,1050,1820]){
  let n=0,miss=0,highest=-1e5,polys=0
  for(const [name,list] of tiles){
    const mesh=testRoot.getObjectByName(name)
    const g=mesh.geometry,position=g.boundingBox.max.clone()
    position.x+=dist
    update({camera:{position},quality:'high'})
    polys+=g.index.count/3
    const h=sampleGeometry(g)
    for(const [u,v,y] of list){
      const e=y-h(u,v)
      if(e>0)miss++
      highest=Math.max(highest,e);n++
    }
  }
  console.log('Terrain distance',dist,'samples',n,'gaps',miss,'least cover',(-highest).toFixed(4),'m, triangles',polys)
  assert.equal(miss,0,'Open rim at a reduced terrain density')
  assert.ok(highest<-.1)
  if(dist>=600)assert.ok(polys<75000)
}

