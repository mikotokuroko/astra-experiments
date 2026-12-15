import { readFileSync, readdirSync, copyFileSync, mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import sharp from 'sharp'
import {cache} from './source.mjs'
import {models} from './selection.mjs'

const src=cache+'/exports', dest='public/assets/models/scans'
const exportsList=readdirSync(src).filter(k=>k.endsWith('.glb')).sort()
const expected=new Set(Object.keys(models).map(key=>(['crag','ledge'].includes(key)?'crags':key)+'.glb'))
assert.deepEqual(exportsList,Array.from(expected).sort(),'Unexpected or missing Blender exports')
for(const name of exportsList){
  const file=readFileSync(src+'/'+name)
  assert.equal(file.toString('utf8',0,4),'glTF')
  assert.equal(file.readUInt32LE(8),file.length)
  const len=file.readUInt32LE(12)
  const j=JSON.parse(file.toString('utf8',20,20+len))
  const offset=28+len
  console.log(name, j.nodes.map(n=>[n.name,n.translation||'-',n.scale||'-']), j.materials?.map(m=>[m.name,m.alphaMode,m.alphaCutoff]), j.images?.map(i=>[i.uri,i.bufferView]))
  const triangles=j.meshes.flatMap(m=>m.primitives).reduce((a,p)=>a+j.accessors[p.indices].count/3,0)
  console.log(triangles, 'triangles',file.length,'bytes',JSON.stringify(j.extensionsUsed))
  if(process.argv.includes('--check')||process.argv.includes('--install')){
    assert(!j.buffers.some(b=>b.uri))
    assert(!j.images?.some(img=>img.uri||img.bufferView==null),'External texture in '+name)
    assert(j.nodes.every(n=>!n.rotation&&!n.translation&&!n.scale&&!n.matrix),'Unexpected object transform in '+name)
    if(name!=='crags.glb') assert.equal(j.images.length,({'books.glb':6,'candles.glb':7})[name]||3)
    for(const image of j.images || []){
      const view=j.bufferViews[image.bufferView]
      const start=offset+(view.byteOffset||0)
      const meta=await sharp(file.subarray(start,start+view.byteLength)).metadata()
      console.log(image.name,meta.width,meta.height,meta.hasAlpha)
      if(image.mimeType==='image/png') assert(meta.hasAlpha)
    }
    if(name==='fern.glb'){
      assert.equal(j.materials[0].alphaMode,'MASK')
      assert(j.images.some(i=>i.mimeType==='image/png'))
    }
  }
}
// Never replace a working asset until the entire export set is valid.
if(process.argv.includes('--install')){
  mkdirSync(dest,{recursive:true})
  for(const name of exportsList)copyFileSync(src+'/'+name,dest+'/'+name)
}
