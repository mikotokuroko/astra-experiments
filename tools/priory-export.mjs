// Browser and Blender share the geometry constructors. This small binary
// interchange restores authored quads, UV seams, face tints and local pivots.
import * as T from 'three'
import { mkdirSync, openSync, readFileSync, writeSync, closeSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import {createBridge,createCrypt,createPriory} from '../src/world/priory.js'
import {createMaterials} from '../src/rendering/materials.js'
import {readField} from '../src/world/terrain/geography.js'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const out=resolve(root,'.cache/priory')
mkdirSync(out,{recursive:true})
const fd=openSync(resolve(out,'studio.bin'),'w')
let cursor=0
function push(values) {
  const buffer=Buffer.from(values.buffer,values.byteOffset,values.byteLength)
  const result=[cursor,values.length]
  cursor+=writeSync(fd,buffer)
  return result
}
const layers={scans:[],lights:[],nodes:[],materials:{},meshes:{}}
const source={scans:[],lights:[]}
// Read links to the original surface maps without asking Node for a DOM.
// Only this export process substitutes a metadata texture during construction.
const nativeLoad=T.TextureLoader.prototype.load
let materials
try {
  T.TextureLoader.prototype.load=function(path){
    const tex=new T.Texture()
    tex.userData.disk=path
    return tex
  }
  materials=createMaterials()
} finally {T.TextureLoader.prototype.load=nativeLoad}
const ctx={materials,source}
const world=[createBridge(ctx),createPriory(ctx),createCrypt(ctx)]
const frame={indoors:0,phase:0,site:'crypt',restored:false,time:1,quality:'high',gateOpen:0,
  camera:{position:new T.Vector3(0,9,-741)},player:new T.Vector3(0,-55,-765)}
function update() {
  for(const w of world) {
    w.update(frame)
    w.root.updateMatrixWorld(true)
  }
}
update()
layers.scans=source.scans
layers.lights=source.lights

function surface(m) {
  if(layers.materials[m.uuid])return m.uuid
  const label=m.name.replace(/^Orrel \/ /,'')||(m.isShaderMaterial?'Wick':'Surface')
  layers.materials[m.uuid]={
    label, rgb:m.color?.toArray()||[1,.58,.14],rough:m.roughness??.75,
    metal:m.metalness||0,alpha:m.opacity,cutout:m.alphaTest>.1,
    glow:!!(m.isShaderMaterial||m.isMeshBasicMaterial),
    colorMap:m.map?.userData.disk,normalMap:m.normalMap?.userData.disk,
    normalScale:m.normalScale?.x,orm:m.roughnessMap?.userData.disk,
    emission:m.emissive?.toArray(),emissionPower:m.emissiveIntensity||0
  }
  return m.uuid
}

// A reduced survey for the optional Blender context collection. Include
// selected shoreline and abutment samples at their original three-metre pitch.
function survey() {
  const bytes=readFileSync(resolve(root,'public/assets/textures/terrain/relief.bin'))
  const {height}=readField(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  function axis(...ranges) {
    const values=new Set()
    for(const [lo,hi,step] of [[-3072,3072,96],[-1536,1536,32],...ranges]){
      for(let i=lo;i<=hi;i+=step)values.add(i)
    }
    return Array.from(values).sort((a,b)=>a-b)
  }
  const x=axis([-294,294,6],[-48,48,3])
  const y=axis([-90,90,3],[681,807,3],[-336,1128,12])
  const h=new Float32Array(x.length*y.length)
  for(let j=0;j<y.length;j++)for(let i=0;i<x.length;i++)h[j*x.length+i]=height(x[i],-y[j])
  return {x,y,heights:push(h),material:surface(materials.rock)}
}
layers.survey=survey()

function unpack(g) {
  if(layers.meshes[g.uuid])return g.uuid
  const vertices=[],loops=[],counts=[],uv=[],tint=[],byValue=new Map()
  const a=g.attributes.position.array, tex=g.attributes.uv?.array,color=g.attributes.color?.array
  const ix=g.index?.array??Array.from({length:a.length/3},(_,i)=>i)
  const ids=[]
  for(let i=0;i<a.length;i+=3) {
    const k=Math.round(a[i]*1e5)+'/'+Math.round(a[i+1]*1e5)+'/'+Math.round(a[i+2]*1e5)
    let v=byValue.get(k)
    if(v===undefined){
      v=vertices.length/3
      byValue.set(k,v)
      vertices.push(a[i],-a[i+2],a[i+1])
    }
    ids.push(v)
  }
  for(let i=0;i<ix.length;){
    const face=[ix[i],ix[i+1],ix[i+2]]
    if(i+5<ix.length&&ix[i]===ix[i+3]&&ix[i+2]===ix[i+4]&&ix[i+5]===ix[i]+3) {
      face.push(ix[i+5])
      i+=3
    }
    i+=3
    const distinct=[]
    for(const k of face)if(!distinct.some(j=>ids[j]===ids[k]))distinct.push(k)
    if(distinct.length<3)continue
    counts.push(distinct.length)
    for(const j of distinct) {
      loops.push(ids[j])
      if(tex)uv.push(tex[2*j],tex[2*j+1])
      if(color)tint.push(color[3*j],color[3*j+1],color[3*j+2],1)
    }
  }
  layers.meshes[g.uuid]={
    verts:push(new Float32Array(vertices)),indices:push(new Int32Array(loops)),
    counts:push(new Int32Array(counts)),uv:push(new Float32Array(uv)),
    rgba:push(new Float32Array(tint)),smooth:g.type==='LatheGeometry'
  }
  return g.uuid
}

const skip=new Set(['Limestone dust'])
const tracked=new Map()
for(const [i,w] of world.entries()) {
  w.root.traverse(obj=>{
    if(obj.isPoints||skip.has(obj.name))return
    if(obj.isInstancedMesh&&obj.name!=='Tapers of the register')return
    const desc={
      name:obj.name||obj.type,layer:i,id:obj.uuid,parent:obj.parent?.uuid,
      matrix:obj.matrix.toArray(),text:obj.userData.inscriptions,bellWords:obj.userData.bellWords
    }
    if(obj.isPointLight) {
      desc.light={rgb:obj.color.toArray(),energy:obj.intensity}
    }else if(obj.isMesh) {
      desc.material=surface(obj.material)
      desc.mesh=unpack(obj.geometry)
    }
    if(obj.isInstancedMesh){
      const m=new T.Matrix4()
      for(let j=0;j<obj.count;j++){
        obj.getMatrixAt(j,m)
        layers.nodes.push({...desc,id:obj.uuid+'-'+j,matrix:m.toArray(),name:'Candle flame '+(j+1)})
      }
      return
    }
    tracked.set(obj,desc)
    layers.nodes.push(desc)
  })
}
const smooth=(a,b,t)=>{
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return u*u*(3-2*u)
}
for(let n=1;n<=721;n+=4) {
  frame.indoors=smooth(25,153,n)*(1-smooth(569,697,n))
  frame.gateOpen=smooth(181,257,n)
  frame.phase=Math.min(1,Math.max(0,(n-269)/264))
  frame.restored=n>=533
  frame.time=n/24
  update()
  for(const [obj,d] of tracked) {
    if(obj.isPointLight)continue
    const values=obj.matrix.elements
    if(!d.keys&&!values.some((v,j)=>Math.abs(v-d.matrix[j])>1e-5))continue
    if(!d.keys)d.keys=[[n-4,d.matrix]]
    d.keys.push([n,values.slice()])
  }
}
for(const d of layers.nodes)if(d.keys){
  // Retain dwell frames bracketing each motion.
  d.keys=d.keys.filter(([n,m],i,a)=>i===0||i===a.length-1||
    m.some((v,j)=>Math.abs(v-a[i-1][1][j])>1e-6||Math.abs(v-a[i+1][1][j])>1e-6))
}
closeSync(fd)
writeFileSync(resolve(out,'studio.json'),JSON.stringify(layers))
console.log('Studio source',layers.nodes.length,'objects,',Object.keys(layers.meshes).length,
  'meshes,',layers.nodes.filter(d=>d.keys).length,'animated pivots,',(cursor/1e6).toFixed(1),'MB intermediate')
