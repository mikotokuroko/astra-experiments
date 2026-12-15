import sharp from 'sharp'
import {cache} from './source.mjs'
const [name, ...ids] = process.argv.slice(2)
const cells = [], w=176, h=185, cols=6
for(const [index,id] of ids.entries()){
  const left=index%cols*w, top=Math.floor(index/cols)*h
  const thumb=await sharp(cache+'/thumbs/'+id+'.webp').resize(164,156,{fit:'contain',background:'#222'}).png().toBuffer()
  const label=Buffer.from(`<svg width="${w}" height="24" xmlns="http://www.w3.org/2000/svg"><text x="6" y="17" font-family="Arial" font-size="11" fill="#eee">${id}</text></svg>`)
  cells.push({input:thumb,left:left+6,top:top+6},{input:label,left,top:top+159})
}
await sharp({create:{width:w*cols,height:h*Math.ceil(ids.length/cols),channels:3,background:'#232323'}}).composite(cells).png().toFile(cache+'/'+name+'.png')
