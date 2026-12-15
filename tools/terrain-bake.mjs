// Run from the project root with Node 24+. No runtime download or external DEM.
import { mkdirSync,writeFileSync } from 'node:fs'
import { grids,clamp,smooth,readField,mix } from '../src/world/terrain/geography.js'
import { plantForest } from '../src/world/terrain/nursery.js'
import { raw,settle } from './terrain/geology.mjs'
import { erode,slump } from './terrain/erosion.mjs'
import { savePNG } from './terrain/png.mjs'

const target='public/assets/textures/terrain/'
mkdirSync(target,{recursive:true})
const mod='--coarse'===process.argv[2]?1:2
const field=grids[0]
const size=field.cells*mod, step=field.step/mod, n=size+1, start=-field.extent
const h=new Float32Array(n*n)
console.time('Uplift')
for(let j=0;j<=size;j++)for(let i=0;i<=size;i++)h[j*n+i]=raw(start+i*step,start+j*step)
console.timeEnd('Uplift')
console.time('Erosion')
erode(h,n,step,Math.round(.76*n*n))
slump(h,n,step,14)
for(let j=0;j<=size;j++)for(let i=0;i<=size;i++){
  const k=i+j*n
  h[k]=settle(start+i*step,start+j*step,h[k])
}
console.timeEnd('Erosion')
const packed=new ArrayBuffer(4+grids.reduce((total,g)=>total+2*(g.cells+1)**2,0))
new DataView(packed).setUint32(0,0x52474c32)
let offset=4
for (const {extent,step:p,cells:m} of grids) {
  const dst=new Int16Array(packed,offset,(m+1)**2)
  for(let j=0;j<=m;j++)for(let i=0;i<=m;i++) {
    const x=i*p-extent,z=j*p-extent
    const y=extent===1536?h[(i+j*n)*mod]:raw(x,z)
    dst[i+j*(m+1)]=Math.round(clamp(16*y,-32000,32000))
  }
  // Outer edge of this level lies exactly on the next, coarser grid.
  if(extent<6144)for(let i=0;i<m;i+=4)for(let t=1;t<4;t++) {
    for(const first of [i,i+m*(m+1)])dst[first+t]=Math.round(mix(dst[first],dst[first+4],t/4))
    for(const first of [i*(m+1),i*(m+1)+m])dst[first+t*(m+1)]=Math.round(mix(dst[first],dst[first+4*(m+1)],t/4))
  }
  offset+=dst.byteLength
}

const {height}=readField(packed)
const max=Math.max,min=Math.min,sqrt=Math.sqrt
const blocker=new Float32Array(n*n)
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=start+i*step,z=start+j*step,index=i+j*n
  let b=h[index]
  if(Math.abs(x)<252&&Math.abs(z)<6)b=max(b,115)
  if(z>598&&z<724&&x>-55&&x<94)b=max(b,(z<634?220:246))
  if(z>641&&z<696&&x>-28&&x<35)b=max(b,278)
  if(z<-719&&z>-771&&Math.abs(x)<22)b=max(b,9)
  if(z<-751&&z>-775&&Math.abs(x+29)<6)b=max(b,42)
  blocker[index]=b
}
console.time('Relief')
const rg=new Uint8Array(size*size*4)
const steps=[2,5,12,26,52,115].map(x=>max(1,Math.round(x/step)))
const rays=[1,n,1+n,n-1,-1,-n,-1-n,1-n]
const horizon=new Float32Array(n*n)
for(let j=1;j<size;j++)for(let i=1;i<size;i++){
  const p=j*n+i,k=(j*size+i)*4
  const y=h[p]
  let dx=h[p-1]-h[p+1],dz=h[p-n]-h[p+n]
  const s=1/(Math.abs(dx)+Math.abs(dz)+step*2)
  rg[k]=Math.round((dx*s*.5+.5)*255)
  rg[k+1]=Math.round((dz*s*.5+.5)*255)
  const prev=Math.max(blocker[p-n-1],horizon[p-n-1])*.8088+Math.max(blocker[p-n],horizon[p-n])*.1912
  horizon[p]=prev-step*.705882
  const shade=smooth(-4,2.7,max(0,y)-horizon[p])
  rg[k+2]=Math.round(255*shade)
  let enclosure=0
  const pad=min(i,size-i,j,size-j)
  for(let a=0;a<8;a++){
    let grade=0
    const ray=rays[a]
    for(const r of steps){
      if(r>pad)break
      grade=max(grade,(h[p+ray*r]-y)/r)
    }
    const d=step*(a%4>=2?Math.SQRT2:1)
    enclosure+=grade/sqrt(d*d+grade*grade)
  }
  rg[k+3]=Math.round(255*clamp(1.12-enclosure*.104,.34,1))
}
console.timeEnd('Relief')
console.time('Forest')
const forest=[]
const count=plantForest(height,(x,y,z,r,type,tint,yaw)=>{
  forest.push(Math.round(x*16),Math.round(z*16),Math.round(r*256),Math.floor(type*256)|Math.floor(tint*256)<<8,Math.floor(yaw*65535))

  const c=Math.round((x-start)/step),d=Math.round((z-start)/step)
  const l=Math.ceil(1.6*r/step),w=Math.ceil(r*.26/step)
  for(let j=-w;j<=l+w;j++){
    const t=clamp(j/l)
    const b=c+Math.round(.8088*t*l),v=d+j
    if(v<0||v>=size)continue
    for(let i=-w;i<=w;i++){
      const u=b+i
      if(u<0||u>=size)continue
      const dx=u-c,dz=v-d
      const rr=Math.sqrt(dx*dx+dz*dz)
      const ao=.51*(1-smooth(.06*w,w*1.32,rr))
      const shade=.79*(1-smooth(.11,1.2,Math.abs(i)/(w*(.97-.72*t))))*smooth(-w,1,j)*(1-smooth(.75,1,t))
      const k=(u+v*size)*4
      rg[k+2]*=1-shade
      rg[k+3]*=1-ao
    }
  }
})
const trees=Buffer.from(new Int16Array(forest).buffer)
writeFileSync(target+'relief.bin',Buffer.concat([Buffer.from(packed),trees]))
console.timeEnd('Forest')
console.log(count+' spruces')
console.time('Encode')
savePNG(target+'catchment.png',size,size,rg)
console.timeEnd('Encode')
await import('./terrain-strata.mjs')
