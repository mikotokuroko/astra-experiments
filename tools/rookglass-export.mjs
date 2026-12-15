// Reproduce the architecture, material links and bell keyframes for Blender.
// Run the local --maps pass first to capture the original hand-coloured atlases.
import * as T from 'three'
import {openSync,closeSync,writeSync,readFileSync,existsSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readField} from '../src/world/terrain/geography.js'
import {createCastle} from '../src/world/rookglass.js'
import {createMaterials} from '../src/rendering/materials.js'

const project=fileURLToPath(new URL('..',import.meta.url))
const path=(file)=>resolve(project,'.cache/rookglass',file)
if(!existsSync(path('window.webp')))throw Error('Run node tools/rookglass-preview.mjs --maps first')
const bytes=readFileSync(resolve(project,'public/assets/textures/terrain/relief.bin'))
const terrain=readField(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
const source={},camera=new T.PerspectiveCamera()
camera.position.set(0,348,611)
// The Node build needs file metadata only. Avoid decoding the same maps twice.
const original=T.TextureLoader.prototype.load
let materials
try{
  T.TextureLoader.prototype.load=function(url){
    const m=new T.Texture()
    m.userData.file='public'+url
    return m
  }
  materials=createMaterials()
}finally{T.TextureLoader.prototype.load=original}
const home=createCastle({materials,terrain,camera,source})
home.update({mode:'title',quality:'high',time:0})
const fd=openSync(path('rookglass.bin'),'w')
let offset=0
function block(a){
  const bytes=Buffer.from(a.buffer,a.byteOffset,a.byteLength)
  const start=offset
  offset+=writeSync(fd,bytes)
  return [start,a.length]
}
const data={...source,materials:{},surfaces:[],objects:[],groups:[]}
const unique=new Map()
function saveMaterial(m) {
  const key=m.name.replace(/^Rookglass \/ /,'')
  const texture=m.map?.userData.file
  const custom=s=>existsSync(path(s+'.webp'))?'.cache/rookglass/'+s+'.webp':undefined
  if(!data.materials[key])data.materials[key]={
    color:m.color.toArray(),metal:m.metalness||0,rough:m.roughness??.8,
    emit:m.emissive?.toArray(),strength:m.emissiveIntensity||0,
    cut:m.alphaTest,opacity:m.opacity,unlit:!!m.isMeshBasicMaterial,
    photo:texture||custom(key),after:custom(key+'After'),
    normal:m.normalMap?.userData.file,scale:m.normalScale?.x,orm:m.roughnessMap?.userData.file
  }
  return key
}
function record(g,m) {
  if(unique.has(g))return unique.get(g)
  const attr=g.attributes
  const count=attr.position.count,vox=new Float32Array(count*11)
  for(let i=0;i<count;i++){
    const k=i*11
    for(const [name,c,size] of [['position',0,3],['normal',3,3],['uv',6,2],['color',8,3]]){
      for(let a=0;a<size;a++)vox[k+c+a]=attr[name]?.getComponent(i,a)??1
    }
  }
  const key=data.surfaces.length,mat=saveMaterial(m)
  const entry={vox:block(vox),mat,index:block(Int32Array.from(g.index.array))}
  if(attr.weave)entry.weave=block(attr.weave.array)
  data.surfaces.push(entry)
  unique.set(g,key)
  return key
}
const moving=[]
for(const group of home.root.children){
  if(!group.isGroup||group.name.includes('distant masonry'))continue
  const label=group.name
  for(const obj of group.children) {
    if(!obj.isMesh||obj.userData.lowDetail||/ \/ (contact|pool)$/.test(obj.material.name))continue
    if(!data.groups.includes(label))data.groups.push(label)
    const surface=record(obj.geometry,obj.material)
    if(obj.isInstancedMesh){
      for(let i=0;i<obj.count;i++){
        const m=new T.Matrix4()
        obj.getMatrixAt(i,m)
        const name=obj.name+' '+(i+1)
        const row={surface,name,group:label,matrix:m.toArray(),keys:[]}
        data.objects.push(row)
        moving.push({i,obj,m,row})
      }
    }else data.objects.push({surface,name:obj.name,group:label})
  }
}
// The score's first eight onsets move the bells. At frame 256 the empty
// division returns, an editorial cue for the luminous crown and restored pages.
for(let frame=1;frame<=337;frame+=2){
  const time=(frame-1)/24
  home.update({mode:'ending',elapsed:time,time,quality:'high',restored:true})
  for(const {obj,m,row,i} of moving){
    obj.getMatrixAt(i,m)
    row.keys.push([frame,m.toArray()])
  }
}
for(const {row} of moving)row.keys=row.keys.filter(([n,m],j,a)=>!j||j===a.length-1||
  m.some((k,i)=>Math.abs(k-a[j-1][1][i])>1e-5||Math.abs(k-a[j+1][1][i])>1e-5))
// This small terrain cutaway uses the actual game elevation field. It remains
// separate from the architecture and can be toggled off in the outliner.
const n=161,heights=new Float32Array(n*n)
for(let j=0;j<n;j++)for(let i=0;i<n;i++)heights[j*n+i]=terrain.height((i-80)*2,620+(j-66)*2)-220
data.relief={n,height:block(heights)}
closeSync(fd)
writeFileSync(path('rookglass.json'),JSON.stringify(data))
home.dispose()
console.log('Castle',data.groups.length,'collections,',data.objects.length,'objects,',moving.length,'pivots,',data.scans.reduce((n,p)=>n+p.poses.length,0),'scans,',(offset/1048576).toFixed(2),'MiB intermediate')
