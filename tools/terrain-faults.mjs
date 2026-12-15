// A tileable height section through the schist.
// R and G carry tangent slopes, B carries the sky seen from a fracture and
// A varies the weathering of the slate. One field serves both cliff systems.
import {savePNG} from './terrain/png.mjs'
import {randomSource,smooth,clamp,mix} from '../src/world/terrain/geography.js'
const n=768,N=n*n
const rng=randomSource(0xdff6531),width=146,height=116
const rock=new Float32Array(N),iron=new Float32Array(N)
const packed=new Uint8Array(N*4)
const wrap=(i,count)=>((i%count)+count)%count
const fract=u=>u-Math.floor(u)
const at=(i,j)=>rock[wrap(i,n)+n*wrap(j,n)]
function noise(nx,ny){
  const table=Float32Array.from({length:nx*ny},()=>rng()-.5)
  function read(x,y){return table[wrap(x,nx)+nx*wrap(y,ny)]}
  return (x,y)=>{
    const a=nx*x,b=y*ny,i=Math.floor(a),j=Math.floor(b),u=fract(a),v=fract(b)
    return mix(mix(read(i,j),read(i+1,j),u),mix(read(i,j+1),read(i+1,j+1),u),v)
  }
}
function faces(nx,ny){
  const cells=Array.from({length:nx*ny},()=>({x:.05+.9*rng(),y:.05+.9*rng(),h:rng(),
    dip:(rng()-.5)*.65,lateral:(rng()-.5)*.32}))
  return (u,v)=>{
    const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y)
    let first=1e5,second=1e5,face=0,level=0
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
      const block=cells[wrap(a,nx)+nx*wrap(b,ny)]
      const dx=x-a-block.x,dy=y-b-block.y
      const d=dx*dx+dy*dy+.41*Math.abs(dx*dy)
      if(d<first){
        second=first;first=d;face=block.h
        level=dy*block.dip+dx*block.lateral
      }else if(d<second)second=d
    }
    // A resistant facet with a broken, recessed join to its neighbour.
    const joint=Math.sqrt(second)-Math.sqrt(first)
    const edge=smooth(.0,.123,joint),cut=1-smooth(.0,.032,joint)
    return {edge,face,level,cut}
  }
}
const drift=noise(3,5),fold=noise(8,9),dislocate=noise(13,4),scree=noise(22,27)
const flake=noise(68,79),debris=noise(139,176),slate=noise(37,125)
const broad=faces(9,6),fine=faces(24,18)
const weather=noise(13,16),pits=noise(44,55)
function exposure(plate,open){
  // Some clefts are filled by sediment. The slope of the larger plate
  // persists through its filled edges, leaving isolated quartz seams.
  const cleft=(1-plate.edge)*open
  return (.39+.59*plate.face+plate.level)*(1-cleft)-.085*open*plate.cut
}
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const q=i+n*j,x=i/n,y=j/n
  const r=drift(x,y),w=fold(x,y),s=scree(x,y),t=flake(x,y),d=debris(x,y)
  const u=x+.072*r+.019*w+.0071*s+.0024*t+.00094*d
  const v=y+.032*r+.006*w+.0048*s+.0019*t+.0008*d
  const sheet=broad(u+.19*v-.19*y,v),crack=fine(u-.008*s,v+.006*s)
  const shoulder=dislocate(u,v)
  const bed=fract(13*(v+.012*shoulder)+.36*sheet.face+.075*crack.face)
  const lip=smooth(.02,.12,bed)*(1-smooth(.62,.987,bed))
  const splinter=slate(u,v+.012*shoulder+.005*sheet.face)
  const split=smooth(.08,.92,crack.edge)
  const broken=.23+.77*smooth(-.39,.18,shoulder+t*.25)
  const seams=weather(u,v)+.38*pits(u,v)+.19*t
  const depth=.21+.79*smooth(-.25,.19,seams)
  const sheetHeight=exposure(sheet,depth),flaking=exposure(crack,.29+.71*(1-depth))
  rock[q]=2.94*sheetHeight+broken*(.9*flaking+.66*lip)+.64*w+
    .431*s+.176*t+.079*d+.235*splinter+.019*(rng()-.5)
  iron[q]=clamp(.51+.28*r+.19*s+.37*(sheet.face-.5)+.23*(crack.face-.5)+
      .27*shoulder+.25*splinter+.087*lip-.074*(1-split)-.12*seams,.09,.96)
}
const rays=Array.from({length:10},(_,k)=>[Math.cos(k*Math.PI*.2),Math.sin(k*Math.PI*.2)])
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const q=i+n*j,h=rock[q]
  const sx=(at(i-1,j)-at(i+1,j))*n/(2*width)
  const sy=(at(i,j-1)-at(i,j+1))*n/(2*height)
  let sky=0
  for(const [x,y] of rays){
    let horizon=0
    for(const step of [1,3,6,11,23,43]){
      const sample=at(i+Math.round(step*x),j+Math.round(step*y))
      const slope=(sample-h-.041)*n/(step*131)
      horizon=Math.max(horizon,slope)
    }
    sky+=1-horizon/Math.sqrt(1+horizon*horizon)
  }
  const inv=1/Math.sqrt(1+sx*sx+sy*sy)
  packed[q*4]=Math.round(127.5*(1+sx*inv))
  packed[q*4+1]=Math.round(127.5*(1+sy*inv))
  packed[q*4+2]=Math.round(255*sky/rays.length)
  packed[q*4+3]=Math.round(255*iron[q])
}
savePNG('public/assets/textures/terrain/faults.png',n,n,packed)
console.log('Fractured schist',n,n,'samples with ten horizon rays each')
