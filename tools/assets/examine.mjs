import { surfaces } from './selection.mjs'
import { cache } from './source.mjs'
import sharp from 'sharp'

const cells=[]
for(const [key,[id]] of Object.entries(surfaces)){
  const input=ch=>cache+'/'+id+'/'+ch
  const stats=async ch=>(await sharp(input(ch)).stats()).channels.map(c=>Math.round(c.mean)+'±'+Math.round(c.stdev)).join(' ')
  const meta=await sharp(input('Diffuse')).metadata()
  const index=cells.length
  cells.push({input:await sharp(input('Diffuse')).resize(260).png().toBuffer(),left:index%5*260,top:Math.floor(index/5)*260})
  console.log(key,meta.width,meta.height,await stats('Diffuse'),'N',await stats('nor_gl'),'ARM',await stats('arm'))
}
await sharp({create:{width:1300,height:780,channels:3,background:'#222'}}).composite(cells).png().toFile(cache+'/diff.png')
