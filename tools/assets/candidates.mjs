import { metadata, cache } from './source.mjs'
import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'
const ids=['affc5b590531447788aafc23a011154c', 'df51baa84f5349358ed61e2c0b21e673', 'e083b611280c46abbe2a9011ae6f2775']
const cells=[]
for(const id of ids) {
  const info=await metadata(id)
  const preview=info.thumbnails.images.sort((a,b)=>Math.abs(a.width-720)-Math.abs(b.width-720))[0]
  if(new URL(preview.url).hostname!=='media.sketchfab.com') throw new Error('Unexpected source host')
  const res=await fetch(preview.url)
  if(!res.ok) { console.log(id,res.status); continue }
  const data=Buffer.from(await res.arrayBuffer())
  const img=await sharp(data).resize(480,300,{fit:'contain',background:'#222'}).png().toBuffer()
  cells.push({input:img,left:cells.length*480,top:0})
}
if(cells.length) await writeFile(cache+'/sketchfab.png',await sharp({create:{width:cells.length*480,height:300,channels:3,background:'#222'}}).composite(cells).png().toBuffer())
