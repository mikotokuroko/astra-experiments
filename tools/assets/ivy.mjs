// A five-lobed ivy leaf for the priory. The petiole reaches (0.5,1) in UV.
import sharp from 'sharp'
import { cache } from './source.mjs'
const size=512
let seed=727913
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const clamp=(n,lo=0,hi=255)=>Math.max(lo,Math.min(hi,n))
const blade='M255 44 C213 15 168 36 120 30 C79 24 58 34 26 21 C51 50 44 81 78 106 Q93 118 120 123 C69 154 54 207 10 254 C52 245 82 266 132 240 Q173 214 179 234 C181 293 211 343 226 395 Q239 455 273 506 C281 452 314 425 322 367 C328 320 354 283 347 222 C378 229 413 240 442 225 Q475 212 506 212 C457 183 437 123 375 116 C411 96 425 55 468 28 C415 54 384 27 340 33 C300 37 284 34 255 44 Z'
const mask='<path fill="white" d="'+blade+'"/><path d="M256 -5 Q258 23 255 53" stroke="white" stroke-width="10" fill="none"/>'
const veins=[]
function vein(a,b,thick,depth,bend) {
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
  const sample=t=>[a[0]+dx*t+dy*bend*t*(1-t),a[1]+dy*t-dx*bend*t*(1-t)]
  const p=sample(.5)
  veins.push('<path d="M'+a.join(' ')+' Q'+[2*p[0]-.5*(a[0]+b[0]),2*p[1]-.5*(a[1]+b[1])].join(' ')+' '+b.join(' ')+'" stroke-linecap="round" fill="none" stroke="white" opacity="'+[.34,.5,.82,1][depth]+'" stroke-width="'+thick+'"/>')
  if(!depth)return
  const n=depth===3?11:depth===2?6:3
  for(let j=1;j<=n;j++){
    const t=(j-.52+random()*.3)/(n+.6)
    const v=sample(t),s=j%2?1:-1,l=len*(depth===3?.19:.26)*(1-.57*t)*(.6+.7*random())
    const angle=Math.atan2(dy,dx)+s*(.6+.58*random())
    vein(v,[v[0]+l*Math.cos(angle),v[1]+l*Math.sin(angle)],Math.max(.32,thick*.39),depth-1,s*(random()-.4)*.62)
  }
}
for(const [x,y,t,d,b] of [[270,501,4.6,3,-.13],[17,250,3,3,-.22],[498,209,3.2,3,.22],[33,24,2.5,2,-.46],[454,35,2.5,2,.4]]){
  vein([255,44],[x,y],t,d,b)
}
const svg=content=>Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">'+content+'</svg>')
const channel=async body=>sharp(svg(body)).ensureAlpha().extractChannel('alpha').raw().toBuffer()
const [alpha,veinMap]=await Promise.all([channel(mask),channel(veins.join(''))])
const blur=await sharp(veinMap,{raw:{width:size,height:size,channels:1}}).blur(3.5).greyscale().raw().toBuffer()
const soft=await sharp(alpha,{raw:{width:size,height:size,channels:1}}).blur(3).greyscale().raw().toBuffer()
const pixels=Buffer.alloc(4*size*size),normal=Buffer.alloc(3*size*size),height=new Float32Array(size*size)
const mottling=new Float32Array(size*size)
for(let k=6;k<=384;k*=2) {
  const values=Float32Array.from({length:(k+1)**2},()=>random()-.5)
  for(let i=0;i<size*size;i++){
    const x=(i%size)/size*k,y=(i/size|0)/size*k
    const u=x-(x|0),v=y-(y|0),j=(y|0)*(k+1)+(x|0)
    mottling[i]+=((1-u)*(1-v)*values[j]+u*(1-v)*values[j+1]+(1-u)*v*values[j+k+1]+u*v*values[j+k+2])*(k>10?10:17)
  }
}
for(let p=0;p<alpha.length;p++){
  const x=p%size,y=p/size|0
  const v=veinMap[p]/255,h=blur[p]/255,e=clamp(1-soft[p]/255,0,1)
  const grain=mottling[p]+(random()-.5)*9
  const sun=(x/size-.5)*17+(y/size-.5)*11
  const twig=(y<44&&Math.abs(x-256)<7)?1:0
  const age=Math.max(0,mottling[p]-9)+e*9
  pixels[p*4]=clamp(62+.91*grain+52*v+22*h+age*2+sun+34*twig)
  pixels[p*4+1]=clamp(87+grain+41*v+18*h+age+sun+8*twig)
  pixels[p*4+2]=clamp(45+.68*grain+20*v+14*h+sun*.42-5*twig)
  pixels[p*4+3]=alpha[p]
  height[p]=v*.95+h*.43+grain*.015-e*.78
}
for(let p=0;p<alpha.length;p++){
  const dx=((height[p-1]??0)-(height[p+1]??0))*.68
  const dy=((height[p+size]??0)-(height[p-size]??0))*.68
  const q=127.5/Math.sqrt(1+dx*dx+dy*dy)
  normal[p*3]=128+dx*q
  normal[p*3+1]=128+dy*q
  normal[p*3+2]=127+q
}
const target='public/assets/textures/surfaces/ivy-'
const albedo=sharp(pixels,{raw:{width:size,height:size,channels:4}})
await albedo.clone().flatten({background:'#242723'}).png().toFile(cache+'/ivy.png')
await albedo.resize(256).webp({quality:90,alphaQuality:100}).toFile(target+'color.webp')
await sharp(normal,{raw:{width:size,height:size,channels:3}}).resize(256).webp({quality:90}).toFile(target+'normal.webp')
