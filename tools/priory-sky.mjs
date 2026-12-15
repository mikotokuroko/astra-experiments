// Offline hemispherical light transport for the Drowned Priory. Rasterise
// the actual ruins into occupied cells, then test a dome of sky directions
// around all surfaces. No browser, renderer, GPU or third party assets needed.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {createPriory} from '../src/world/priory.js'
import {skyGrid, skyFile} from '../src/world/priory/skylight.js'

const [nx,ny,nz]=skyGrid.size
const {density,corner}=skyGrid
const slab=nx*ny,N=slab*nz
const solid=new Uint8Array(N)
// Y and Z are relative to the court. Only static stone, timber, rubble
// and shutters cast a shadow. Ivy, foliage, moving objects and glass do not.
const nave=createPriory({}).root.children[0]
let triangles=0
for (const layer of nave.children.slice(0,2)) {
  for(const mesh of layer.children){
    if(!mesh.isMesh||!['lightStone','stone','ashlar','darkStone','roof','wood','flagstone','rock','moss'].includes(mesh.material.name.split(' / ').at(-1))) continue
    const g=mesh.geometry,ids=g.index.array
    const pts=Float32Array.from(g.attributes.position.array,(x,i)=>(x-corner[i%3])*density)
    for(let i=0;i<ids.length;i+=3) {
      const ia=ids[i]*3,ib=ids[i+1]*3,ic=ids[i+2]*3
      const x=pts[ia],y=pts[ia+1],z=pts[ia+2]
      const x1=pts[ib]-x,y1=pts[ib+1]-y,z1=pts[ib+2]-z
      const x2=pts[ic]-x,y2=pts[ic+1]-y,z2=pts[ic+2]-z
      const n=Math.max(1,Math.ceil(2.25*Math.max(Math.hypot(x1,y1,z1),Math.hypot(x2,y2,z2),Math.hypot(x2-x1,y2-y1,z2-z1))))
      for(let a=0;a<=n;a++){
        const u=a/n,px=x+x1*u,py=y+y1*u,pz=z+z1*u
        for(let b=0;b<=n-a;b++){
          const v=b/n
          const X=Math.floor(px+x2*v),Y=Math.floor(py+y2*v),Z=Math.floor(pz+z2*v)
          if(X>=0&&Y>=0&&Z>=0&&X<nx&&Y<ny&&Z<nz)solid[X+Y*nx+Z*slab]=1
        }
      }
      triangles++
    }
  }
}
assert(triangles>55000)
console.log(triangles,'triangles',solid.reduce((a,b)=>a+b),'solid voxels')
const near=solid.slice()
for(const stride of [1,nx,slab]) {
  // Conservative dilation. Extra cells at row boundaries merely add samples.
  const prev=near.slice()
  for(let i=0;i<N;i++)if(prev[i])for(let k=-4;k<=4;k++)near[i+stride*k]=1
}
const streams=[]
const count=96
for(let i=0;i<count;i++) {
  const theta=i*Math.PI*(3-Math.sqrt(5)),dy=(i+.535)/count,r=Math.sqrt(1-dy*dy)
  const dx=r*Math.sin(theta),dz=r*Math.cos(theta)
  const steps=[]
  let last=0
  for(let s=1;s<density*18;s+=1){
    const x=Math.round(s*dx),y=Math.round(s*dy),z=Math.round(s*dz)
    const offset=x+y*nx+z*slab
    if(last===offset)continue
    last=offset
    steps.push([x,y,z,offset,Math.exp(-Math.max(0,s-1)/(6.4*density))])
  }
  streams.push({steps,weight:.53+.94*dy})
}
const access=new Float32Array(N).fill(1)
let probes=0
const offsets=new Int32Array(100),weights=new Float32Array(100)
const X=new Int32Array(100),Y=new Int32Array(100),Z=new Int32Array(100)
for(const {steps,weight} of streams){
  const limit=steps.length
  for(let i=0;i<limit;i++) {
    const s=steps[i]
    X[i]=s[0];Y[i]=s[1];Z[i]=s[2];offsets[i]=s[3];weights[i]=s[4]*weight/count
  }
  for(let z=0,id=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,id++){
    if(!near[id]||solid[id])continue
    probes++
    for(let k=0;k<limit;k++) {
      if(solid[id+offsets[k]]){
        const a=x+X[k],b=y+Y[k],c=z+Z[k]
        if(a>=0&&a<nx&&b<ny&&c>=0&&c<nz)access[id]-=weights[k]
        break
      }
    }
  }
}
// Interpolate into opaque neighbours so a partial footprint on a stepped
// diagonal never introduces a black contact seam.
const samples=access.slice()
for(let i=0;i<N;i++){
  if(!solid[i])continue
  let sum=0,n=0
  for(const a of [1,-1,nx,-nx,slab,-slab])if(solid[i+a]===0){sum+=access[i+a];n++}
  samples[i]=n?sum/n:.3
}
for(const stride of [1,nx,slab]) {
  const prev=samples.slice()
  for(let i=stride;i<N-stride;i++)if(near[i])samples[i]=.21*(prev[i-stride]+prev[i+stride])+.58*prev[i]
}
// Quantise smooth irradiance to 6 bits before compression. Sampling is
// trilinear and the field only modulates a fraction of indirect light.
const voxels=Uint8Array.from(samples,a=>Math.round(255*Math.round(Math.max(0,Math.min(1,a))*63)/63))
const hash=a=>createHash('sha256').update(a).digest('hex')
const path=new URL('../public'+skyFile,import.meta.url)
if(process.argv.includes('--verify')){
  const stored=gunzipSync(fs.readFileSync(path))
  assert.equal(hash(stored),hash(voxels),'The stored priory field is stale')
}else fs.writeFileSync(path,gzipSync(voxels,{level:9}))
console.log(probes,'rays',fs.statSync(path).size,'bytes',hash(voxels))

