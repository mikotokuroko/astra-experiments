// Offline material and GLB integrity checks. No optional tools or network.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { Texture, TextureLoader, NoColorSpace, SRGBColorSpace } from 'three'
import { createMaterials, disposeMaterials } from '../../src/rendering/materials.js'
import { models, surfaces, sky } from './selection.mjs'

const fromProduction=process.argv.includes('--production')
const base=fromProduction?'dist':'public'
const records=readFileSync('ASSETS.md','utf8')
const size={surfaces:0,models:0,environment:0}
for(const id of [...Object.values(surfaces).map(x=>x[0]),...Object.values(models),sky]){
  assert(records.includes('https://polyhaven.com/a/'+id+')'),'Missing source '+id)
}
function bytes(path){
  const data=readFileSync(base+path)
  if(fromProduction)assert(data.equals(readFileSync('public'+path)),path+' differs from public')
  return data
}
for(const pkg of ['three','@fontsource/cinzel','@fontsource/cormorant-garamond','@fontsource/source-sans-3']){
  const file=bytes('/assets/licences/'+pkg.split('/').pop()+'.txt')
  assert(file.equals(readFileSync('node_modules/'+pkg+'/LICENSE')),'Licence differs from package '+pkg)
}
assert(bytes('/assets/licences/source-sans-3-adobe.txt').toString('utf8').includes('Adobe'))
const seen=new Map()
const original=TextureLoader.prototype.load
TextureLoader.prototype.load=function(url){
  assert(!seen.has(url),'Redundant map '+url)
  const tex=new Texture(), data=bytes(url)
  assert.equal(data.toString('ascii',0,4),'RIFF')
  assert.equal(data.toString('ascii',8,12),'WEBP')
  assert.equal(data.readUInt32LE(4)+8,data.length)
  if(url.endsWith('/ivy-color.webp')||url.endsWith('/quill-color.webp')) {
    assert.equal(data.toString('ascii',12,16),'VP8X')
    assert(data[20]&16,'Missing alpha mask in '+url)
  }
  size.surfaces+=data.length
  seen.set(url,tex)
  return tex
}
const materials=createMaterials()
TextureLoader.prototype.load=original
for(const [name,source] of Object.entries(materials)){
  const clone=source.clone()
  assert.equal(name,source.name)
  for(const slot of ['map','normalMap','aoMap','metalnessMap','roughnessMap'])assert.equal(source[slot],clone[slot])
  if(source.map)assert.equal(source.map.colorSpace,SRGBColorSpace)
  if(source.normalMap)assert.equal(source.normalMap.colorSpace,NoColorSpace)
  if(source.aoMap){assert.equal(source.aoMap.colorSpace,NoColorSpace);assert.equal(source.aoMap,source.roughnessMap)}
  clone.dispose()
}
for(const file of readdirSync(base+'/assets/textures/surfaces').filter(f=>f.endsWith('.webp'))){
  assert(seen.has('/assets/textures/surfaces/'+file),'Unused surface map '+file)
}
let disposed=0
for(const tex of seen.values())tex.addEventListener('dispose',()=>disposed++)
disposeMaterials(materials)
assert.equal(disposed,seen.size)
const counts={}
const sources=new Set()
const files=new Set(Object.keys(models).map(k=>['ledge','crag'].includes(k)?'crags':k))
const glbs=readdirSync(base+'/assets/models/scans').filter(f=>f.endsWith('.glb')).sort()
assert.deepEqual(glbs,Array.from(files,k=>k+'.glb').sort(),'Unexpected or missing scan')
for(const name of files){
  const data=bytes('/assets/models/scans/'+name+'.glb')
  assert.equal(data.toString('utf8',0,4),'glTF')
  assert.equal(data.readUInt32LE(4),2)
  assert.equal(data.readUInt32LE(8),data.length)
  const len=data.readUInt32LE(12)
  const info=JSON.parse(data.toString('utf8',20,20+len))
  assert(info.buffers.every(b=>!b.uri),name+' external buffer')
  assert(!info.images?.some(i=>i.uri||i.bufferView==null),name+' external texture')
  assert(info.nodes.every(n=>!n.translation&&!n.rotation&&!n.scale&&!n.matrix),name+' unbaked transform')
  assert(info.bufferViews.every(v=>v.byteLength>0 && (v.byteOffset||0)+v.byteLength<=info.buffers[v.buffer].byteLength))
  if(name==='fern'){
    assert.equal(info.materials[0].alphaMode,'MASK')
    assert(info.images.some(i=>i.mimeType==='image/png'),'Missing fern cutout')
  }
  for(const node of info.nodes){
    assert.equal(node.extras?.license,'CC0-1.0')
    sources.add(node.extras.source)
  }
  counts[name]=info.meshes.flatMap(m=>m.primitives).reduce((total,p)=>{
    assert(Number.isInteger(p.attributes.POSITION)&&Number.isInteger(p.attributes.NORMAL)&&Number.isInteger(p.attributes.TEXCOORD_0),name+' missing attributes')
    assert(info.accessors[p.indices].count%3===0,name+' invalid triangle count')
    return total+info.accessors[p.indices].count/3
  },0)
  size.models+=data.length
}
for(const id of Object.values(models))assert(sources.has('https://polyhaven.com/a/'+id),id+' not credited in GLB')
const hdr=bytes('/assets/environments/rookglass.hdr')
const skyMap=bytes('/assets/environments/rookglass.webp')
assert(hdr.toString('ascii',0,512).includes('-Y 512 +X 1024'),'Unexpected radiance probe')
assert.equal(skyMap.toString('ascii',8,12),'WEBP')
assert.equal(skyMap.readUInt32LE(4)+8,skyMap.length)
size.environment=hdr.length+skyMap.length
assert(statSync('blender/scenes/Assets.blend').size>1024*1024)
const total=size.surfaces+size.models+size.environment
const guide=readFileSync('documentation/assets.md','utf8')
for(const n of [...Object.values(size),total]){
  assert(guide.includes(n.toLocaleString('en-US')),'Refresh the asset size table in documentation/assets.md')
}
console.log(JSON.stringify({base,materials:Object.keys(materials).length,maps:seen.size,sourceModels:sources.size,triangles:counts,bytes:{...size,total}},null,2))
