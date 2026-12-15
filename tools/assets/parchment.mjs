// Seamless laid paper with broad pulp flecks and narrow wire marks.
import sharp from 'sharp'
const size=512, bytes=Buffer.alloc(size*size*3)
let seed=587119
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296}
const sum=new Float32Array(size*size)
function noise(w,h,amplitude) {
  const v=Float32Array.from({length:w*h}, ()=>random()-.5)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x*w/size,t=y*h/size,i=u|0,j=t|0,ix=(i+1)%w,jy=(j+1)%h
    const s=u-i,r=t-j
    const a=v[j*w+i]*(1-s)+v[j*w+ix]*s
    const b=v[jy*w+i]*(1-s)+v[jy*w+ix]*s
    sum[y*size+x]+=(a+(b-a)*r)*amplitude
  }
}
for(let n=4;n<=size;n*=2) noise(n,n,9)
noise(128,512,14)
noise(46,512,8)
for(let p=0;p<sum.length;p++){
  const m=sum[p]+Math.sin((p/size|0)*Math.PI*2*105/size)*1.8
  bytes[3*p]=Math.min(248,205+m)
  bytes[3*p+1]=Math.min(240,184+m*1.12)
  bytes[3*p+2]=Math.min(230,138+m*1.30)
}
await sharp(bytes,{raw:{width:size,height:size,channels:3}}).webp({quality:90}).toFile('public/assets/textures/surfaces/paper-color.webp')
