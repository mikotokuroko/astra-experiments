import { models, sky, surfaces } from './selection.mjs'
import { pool, files, payload } from './source.mjs'
const targets=process.argv.slice(2)
const work=[]
for(const [key,id] of Object.entries(models)){
  if (targets.length && !targets.includes('models') && !targets.includes(key)) continue
  const f=await files(id)
  const gltf=f.gltf['1k'].gltf
  work.push([id,gltf])
  for(const [path, ref] of Object.entries(gltf.include)) {
    if ((key==='ledge'||key==='crag')&&!path.endsWith('.bin')) continue
    work.push([id,ref,path])
  }
  if(key==='fern') work.push([id, f.Alpha['1k'].png])
}
if(!targets.length || targets.includes('sky')) {
  const f=await files(sky)
  work.push([sky,f.hdri['1k'].hdr],[sky,f.hdri['4k'].hdr])
}
for(const [key,[id,res]] of Object.entries(surfaces)){
  if (targets.length && !targets.includes('surfaces') && !targets.includes(key)) continue
  const f=await files(id)
  for (const channel of ['Diffuse','nor_gl','arm']) {
    const ref=f[channel]?.[channel==='arm'?'1k':res]
    if(!(ref?.jpg||ref?.png))throw new Error('Missing source map '+id+' '+channel)
    work.push([id,ref.jpg||ref.png,channel])
  }
}
console.log(work.length+' files, '+(work.reduce((n,[,r])=>n+r.size,0)/1048576).toFixed(1)+' MiB before cache hits')
await pool(work, async ([id,ref,path])=>{ console.log(await payload(id,ref,path)) })
