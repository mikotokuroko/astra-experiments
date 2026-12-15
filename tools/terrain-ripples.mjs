import {savePNG} from './terrain/png.mjs'
import {clamp,randomSource} from '../src/world/terrain/geography.js'

// Two independent periodic spectra. Encoding derivatives of the same
// wave height in both axes avoids uncorrelated normal-map channels.
const n=384
const random=randomSource(0x471e3d1)
const dst=new Uint8Array(n*n*4)
const angle=2*Math.PI/n
const lut=Float64Array.from({length:n},(_,i)=>Math.cos(angle*i))
for(let k=0;k<2;k++) {
  const du=new Float64Array(n*n),dv=new Float64Array(n*n)
  for(let i=0;i<192;i++){
    const band=Math.floor(i/32)
    const size=(2+random()*3.15)*2**band
    const dir=(random()+random()+random()-1.5)*(k===0?.77:1.38)+(k===0?1.1:-.85)
    const u=Math.round(Math.cos(dir)*size)
    const v=Math.round(Math.sin(dir)*size)
    const amp=(.24+.76*random())*Math.pow(size,-1.2)
    const phase=Math.floor(random()*n)
    for(let z=0;z<n;z++) {
      const p=((z*v+phase)%n+n)%n
      for(let x=0,j=z*n;x<n;x++,j++){
        const slope=lut[(p+x*u+n*512)%n]*amp
        du[j]+=slope*u
        dv[j]+=slope*v
      }
    }
  }
  let rms=0
  for(let i=0;i<n*n;i++)rms+=du[i]*du[i]+dv[i]*dv[i]
  const gain=51/Math.sqrt(.5*rms/(n*n))
  for(let i=0;i<n*n;i++) {
    dst[4*i+2*k]=Math.round(255*clamp(.5+gain*du[i]/255))
    dst[4*i+2*k+1]=Math.round(255*clamp(.5+gain*dv[i]/255))
  }
}
savePNG('public/assets/textures/terrain/ripples.png',n,n,dst)
