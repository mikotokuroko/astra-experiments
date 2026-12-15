/**
 * Offline material palette. Keep scans' local contrast and high frequencies.
 * Correct color casts, measured normal bias and exaggerated channel extremes.
 * Pack ambient occlusion, perceptual roughness, metalness into one linear map.
 */
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { surfaces } from './selection.mjs'
import { cache } from './source.mjs'

const folder = 'public/assets/textures/surfaces'
await mkdir(folder, {recursive:true})

// Target display-space reflectance, local contrast, chroma, normal strength,
// base roughness, roughness contrast, cavity influence, metalness.
const grades = {
  stone:      [[137,135,127],.77,.44,.76,.75, .88,.76,0],
  lightStone: [[177,174,164],.98,.56,.64,.78, 1.5,.90,0],
  darkStone:  [[99,102, 93],.97,.91,.98,.73, 1.4,.91,0],
  paving:     [[122,123,120],1.50,.54,1.32,.47, 2.1,1.0,0],
  flagstone:  [[114,114,108],1.17,.49,1.00,.57, 1.0,.93,0],
  ashlar:     [[158,156,146],.92,.54,2.66,.78, .85,.90,0],
  roof:       [[72,79,86],.86,.42,1.05,.57, .72,.76,0],
  rock:       [[114,115,117],2.08,.73,.93,.78, 1.6,.98,0],
  moss:       [[71,82,46],1.40,.86,2.15,.81, 1.7,.86,0],
  wood:       [[99,66,43],1.49,.88,1.75,.54,1.48,.80,0],
  patina:     [[184,139,83],1.20,.50,1.95,.41,1.21,.91,.83],
  iron:       [[68,67,65],.58,.33,1.36,.56,.79,.65,.65],
  cloth:      [[115,27,41],2.65,.59,1.66,.89,.64,.58,0],
  leather:    [[79,52,34],1.41,.65,1.13,.59,.81,.71,0]
}
const sat=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v))
const byte=x=>Math.round(sat(x,0,255))
function average(bytes){
  const v=[0,0,0]
  for(let p=0;p<bytes.length;p+=3) for(let k=0;k<3;k++) v[k]+=bytes[p+k]
  return v.map(c=>c*3/bytes.length)
}
function raw(src,w,slate){
  const image=sharp(src)
  // This source is capped by a row of bright lead flashing. The cap reads
  // as stripes on repeating roofs. Cut the three 1K channels on matching
  // horizontal lap seams, keeping 24 whole, staggered courses of slate.
  if(slate)image.extract({left:0,top:103,width:1024,height:849})
  return image.resize(w,w,{fit:'fill'}).toColourspace('srgb').removeAlpha().raw().toBuffer()
}
const encode=(data,size,key,channel,quality)=>sharp(data,{raw:{width:size,height:size,channels:3}})
  .webp({quality,smartSubsample:true,effort:5}).toFile(folder+'/'+key+'-'+channel+'.webp')
const cells=[],targetKeys=process.argv.slice(2)
for(const [key,[id,,size]] of Object.entries(surfaces)){
  if(targetKeys.length&&!targetKeys.includes(key))continue
  const slate=key==='roof'
  const dir=cache+'/'+id+'/'
  const [target,c,s,n,r0,rc,ao,metal]=grades[key]
  const sm=Math.min(size,512)
  const normalSize=Math.min(size,1024)
  const [color,normal,orm,coarse]=await Promise.all([raw(dir+'Diffuse',size,slate),raw(dir+'nor_gl',normalSize,slate),raw(dir+'arm',sm,slate),raw(dir+'Diffuse',sm,slate)])
  const mc=average(color), mn=average(normal), ma=average(orm)
  // Keep high-frequency luminance separate from hue shifts. Recesses
  // accumulate oxidation. Worn exposed ridges retain a warm metallic finish.
  for(let p=0;p<color.length;p+=3){
    const red=color[p]-mc[0],green=color[p+1]-mc[1],blue=color[p+2]-mc[2]
    const y=.33*red+.52*green+.15*blue
    const oxide=key==='patina'?sat((-y-8)*.065)*.66:0
    const l=c*y
    color[p]=byte(target[0]+l+(red-y)*s-oxide*85)
    color[p+1]=byte(target[1]+l+(green-y)*s-oxide*12)
    color[p+2]=byte(target[2]+l+(blue-y)*s+oxide*51)
  }
  for(let p=0;p<normal.length;p+=3){
    // JPEG scans can have a measurable net tilt. Correct in slope space.
    const z=Math.max(.18,(normal[p+2]-127.5)/127.5)
    const x=(normal[p]-mn[0])*n/127.5,y=(normal[p+1]-mn[1])*n/127.5
    const k=127.5/Math.sqrt(x*x+y*y+z*z)
    normal[p]=byte(127.5+k*x)
    normal[p+1]=byte(127.5+k*y)
    normal[p+2]=byte(127.5+k*z)
  }
  for(let p=0;p<orm.length;p+=3){
    const lum=.33*(coarse[p]-mc[0])+.52*(coarse[p+1]-mc[1])+.15*(coarse[p+2]-mc[2])
    const cavity=sat((ma[0]-orm[p])/82)
    const oxide=key==='patina'?sat((-lum-8)*.065):0
    const iron=key==='iron'?sat(lum*.013+.44):0
    const wet=(key==='paving'||key==='flagstone')
    const rough=r0+rc*(orm[p+1]-ma[1])/255 + (wet?lum*.0055:-lum*.0018) + cavity*(wet?-.115:.044) + oxide*.13
    orm[p]=byte(sat(1-ao*sat((ma[0]-orm[p]+.4*(255-ma[0]))/177),.12,1)*255)
    orm[p+1]=byte(255*sat(rough,.22,.985))
    orm[p+2]=byte(255*sat(key==='iron'?.30+.50*iron:metal-.48*oxide))
  }
  const maps=await Promise.all([encode(color,size,key,'color',87),encode(normal,normalSize,key,'normal',91),encode(orm,sm,key,'orm',84)])
  const index=cells.length
  cells.push({input:await sharp(folder+'/'+key+'-color.webp').resize(260).png().toBuffer(),left:index%5*260,top:Math.floor(index/5)*260})
  console.log(key, maps.map(m=>Math.round(m.size/1024)).join(' + '),'KiB')
}
if(!targetKeys.length)await sharp({create:{width:1300,height:780,channels:3,background:'#222'}}).composite(cells).png().toFile(cache+'/palettes.png')
