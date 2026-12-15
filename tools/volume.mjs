// Periodic low-frequency gradient field and cellular breakup. Generated once,
// trilinearly sampled by the weather pass without texture seams at the wrap.
import {writeFileSync} from 'node:fs'
import {randomSource,clamp,mix} from '../src/core/math.js'
const N=96,bytes=new Uint8Array(N*N*N*2)
const rng=randomSource(239194)
const points=new Map()
for(const n of [3,4,6,8,12,16,24,32,48]){
  const a=new Float32Array(n*n*n*4)
  for(let i=0;i<a.length;i++)a[i]=rng()
  points.set(n,a)
}
const idx=(n,x,y,z)=>4*((x+n)%n+n*((y+n)%n+n*((z+n)%n)))
function worley(n,x,y,z){
  const a=points.get(n),X=x*n,Y=y*n,Z=z*n,ix=X|0,iy=Y|0,iz=Z|0
  let near=2
  for(let k=iz-1;k<=iz+1;k++)for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
    const offset=idx(n,i,j,k),dx=i+a[offset]-X,dy=j+a[offset+1]-Y,dz=k+a[offset+2]-Z
    near=Math.min(near,dx*dx+dy*dy+dz*dz)
  }
  return 1-Math.sqrt(near)
}
const smooth=x=>x*x*x*(10+x*(6*x-15))
function frac(n,x,y,z){
  const a=points.get(n),X=x*n,Y=y*n,Z=z*n,ix=X|0,iy=Y|0,iz=Z|0
  const u=smooth(X-ix),v=smooth(Y-iy),w=smooth(Z-iz)
  let f=0
  for(let k=0;k<2;k++)for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    const o=idx(n,ix+i,iy+j,iz+k)
    const g=(X-ix-i)*(a[o]-.5)+(Y-iy-j)*(a[o+1]-.5)+(Z-iz-k)*(a[o+2]-.5)
    f+=g*(i?u:1-u)*(j?v:1-v)*(k?w:1-w)
  }
  return .5+f*1.56
}
for(let j=0;j<N*N*N;j++){
  const x=(j%N)/N,y=((j/N|0)%N)/N,z=(j/N/N|0)/N
  const a=frac(4,x,y,z)*.58+frac(8,x,y,z)*.245+frac(16,x,y,z)*.12+frac(32,x,y,z)*.055
  const b=worley(4,x,y,z)*.57+worley(8,x,y,z)*.285+worley(16,x,y,z)*.145
  const c=worley(6,x,y,z)*.6+worley(12,x,y,z)*.29+worley(24,x,y,z)*.11
  bytes[j*2]=Math.round(255*clamp(.5+(mix(a,b,.42)-.49)*1.46))
  bytes[j*2+1]=Math.round(255*clamp(.49+(c-.46)*1.35))
}
writeFileSync('public/assets/environments/billow.rg',bytes)
console.log('Baked',N,'cubed',bytes.byteLength,'bytes')
