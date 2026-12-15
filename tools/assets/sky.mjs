/** Preserve the radiance probe. The background copy uses a soft filmic shoulder. */
import { sky } from './selection.mjs'
import { cache } from './source.mjs'
import { copyFile, readFile, mkdir } from 'node:fs/promises'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { FloatType } from 'three'
import sharp from 'sharp'

const path='public/assets/environments'
await mkdir(path,{recursive:true})
const file=res=>cache+'/'+sky+'/'+sky+'_'+res+'.hdr'
const hdr=await readFile(file('4k'))
const {data,width,height} = new HDRLoader().setDataType(FloatType).parse(hdr.buffer.slice(hdr.byteOffset,hdr.byteOffset+hdr.byteLength))
const bytes = new Uint8Array(width*height*3)
let peak=0, sun=0, sum=0, count=0
const sample=[]
for (let p=0;p<width*height/2;p++){
  const l=data[4*p]*.2126+data[4*p+1]*.7152+data[4*p+2]*.0722
  if(l>peak){peak=l;sun=p}
  if((p%43)===0) sample.push(l)
  const weight=Math.sin(Math.PI*(p/width/height))
  sum+=l*weight
  count+=weight
}
sample.sort((a,b)=>a-b)
const percentile=p=>sample[Math.floor(p*sample.length)]
const exposure=.325/percentile(.5)
const u=(sun%width+.5)/width,v=1-(Math.floor(sun/width)+.5)/height
const az=(u-.5)*2*Math.PI,alt=(v-.5)*Math.PI
const sunAz=Math.atan2(-.68,-.55)
console.log({width,height,peak,luminance:sum/count,percentiles:[0,.1,.5,.9,.98,.999].map(percentile),u,v,az,alt,sunAz,uvShift:(az-sunAz)/Math.PI/2,exposure})
// C1 shoulder preserves subtle shape in cloud shadows and compresses brilliant sun.
const shoulder=x=>x<.5?x:.5+.5*(1-1/(1+2*(x-.5)))
const encode=x=>Math.max(0,Math.min(255,Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055))))
for(let p=0;p<width*height;p++){
  for(let c=0;c<3;c++) bytes[3*p+c]=encode(shoulder(data[4*p+c]*exposure))
}
const img=sharp(bytes,{raw:{width,height,channels:3}})
await img.clone().webp({quality:91,smartSubsample:true,effort:5}).toFile(path+'/rookglass.webp')
await img.clone().resize(1280).png().toFile(cache+'/sky.png')
await copyFile(file('1k'),path+'/rookglass.hdr')
