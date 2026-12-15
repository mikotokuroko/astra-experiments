import { savePNG } from './terrain/png.mjs'
import { clamp, mix, randomSource } from '../src/world/terrain/geography.js'

// Hill fescue, seedheads, reeds and bracken. Values are leaf luminance,
// warmth and blossom / rachis mask. Alpha stores blade coverage.
const width=1024,height=320,cell=256
const pixels=new Uint8Array(width*height*4)
const rand=randomSource(0x35b12)
let patch=0
function stroke(x,y,u,v,r,tone,warm,seed=0) {
  const x0=Math.max(4,Math.floor(Math.min(x,u)-r-1))
  const x1=Math.min(cell-5,Math.ceil(Math.max(x,u)+r+1))
  const y0=Math.max(3,Math.floor(Math.min(y,v)-r-1))
  const y1=Math.min(height-4,Math.ceil(Math.max(y,v)+r+1))
  const dx=u-x,dy=v-y,scale=1/Math.max(.0001,dx*dx+dy*dy)
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++) {
    const t=clamp(((i-x)*dx+(j-y)*dy)*scale)
    const dist=Math.hypot(i-x-t*dx,j-y-t*dy)
    const a=clamp(.62+r-dist)
    if(!a)continue
    const k=(patch*cell+i+j*width)*4
    const f=a+pixels[k+3]/255*(1-a)
    pixels[k]=mix(pixels[k],255*clamp(tone),a/f)
    pixels[k+1]=mix(pixels[k+1],255*clamp(warm),a/f)
    pixels[k+2]=mix(pixels[k+2],255*clamp(seed),a/f)
    pixels[k+3]=f*255
  }
}
function sedge(reed,dry) {
  const count=reed?89:dry?117:157
  for(let i=0;i<count;i++) {
    const x=127+(rand()-.5)*(reed?109:82)
    const n=(x-127)/48
    const bend=(reed?19:52)*n+48*(rand()-.5)
    const rise=(.38+.62*rand())*(285-Math.pow(Math.abs(n),2)*(reed?12:86))
    const base=314-rand()*6
    const rachis=reed?i%9===0:dry?i%8===0:false
    const root=(.58+rand())*(reed?2.2:1.38)
    const light=.39+.44*rand()
    const warm=(dry?.51:0)+rand()*(dry?.44:.72)
    const at=t=>[x+bend*t*t+.21*bend*t,base-rise*t+Math.abs(bend)*t**3*.48]
    for(let j=0;j<12;j++) {
      const t=j/12
      stroke(...at(t),...at(t+1/12),root*(1.-t*.91),light*(.5+.6*t),warm)
    }
    if(!rachis)continue
    for(let j=0;j<13;j++){
      const [u,v]=at(.88+j*.018)
      stroke(u,v,u+Math.sin(j*2.49)*5+.083*bend,v-5.6,1.4,.58+.29*rand(),.76,.97)
    }
  }
}
function bracken() {
  for(let f=0;f<11;f++){
    const dir=(f%2===0?-1:1)
    const x=128+(rand()-.5)*49
    const reach=dir*(35+rand()*86)
    const length=194+rand()*103
    const tone=.31+.49*rand()
    const warm=.08+.28*rand()
    const at=t=>[x+reach*t*t,311-length*t+Math.abs(reach)*.51*t**3]
    for(let j=0;j<42;j++) {
      const t=j/42
      stroke(...at(t),...at(t+1/42),1.64-1.3*t,tone+.16*t,warm,.19)
      if(t<.19||j%2===0)continue
      const [x0,y0]=at(t)
      for(const sign of [-1,1]) {
        const w=sign*(11+rand()*15)*(1.23-t)
        const dy=16+rand()*13
        const dx=w+reach*t*.14
        for(let k=0;k<7;k++) {
          const h=k/7,x=x0+h*dx,y=y0-h*dy
          const r=(1-h)*3.4
          stroke(x,y,x+dx/7,y-dy/7,1.41-.7*h,tone+.27*h,warm)
          stroke(x,y,x+sign*r,y-r*.47,1.16,tone+.19*h,warm)
          stroke(x,y,x-sign*r,y-r,1.16,tone+.2*h,warm)
        }
      }
    }
  }
}
sedge(false,false)
patch++
sedge(false,true)
patch++
sedge(true,false)
patch++
bracken()
savePNG('public/assets/textures/terrain/herbage.png',width,height,pixels)
