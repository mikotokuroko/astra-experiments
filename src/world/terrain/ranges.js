import * as THREE from 'three'
import {cascades,bendOfCreek} from './geography.js'

const patch=128
const stride=patch+1

// Each boundary stays at full density regardless of the two patches'
// internal resolutions. A fan at its last row prevents T-junctions.
function topology(size) {
  const index=[]
  for(let j=0;j<patch;j+=size)for(let i=0;i<patch;i+=size) {
    const a=i+j*stride, b=a+size,c=a+size*stride,d=c+size
    if (size===1 || (i>0 && j>0 && i+size<patch && j+size<patch)) {
      index.push(a,c,b,b,c,d)
    } else {
      const centre=(a+d)/2
      const line=(from,to,step)=>{
        for(let u=from;u!==to;u+=step)index.push(centre,u,u+step)
      }
      line(a,c,(i===0?1:size)*stride)
      line(c,d,j+size===patch?1:size)
      line(d,b,-(i+size===patch?1:size)*stride)
      line(b,a,j===0?-1:-size)
    }
  }
  return new THREE.Uint16BufferAttribute(index,1)
}

// A cliff edge can end below the survey yet project into open air when
// the surrounding tile drops a level of detail. Keep individual cells
// along these joins and the three stream beds at their original spacing.
function protectBanks(seams,field){
  const tiles=new Map()
  const {step,extent}=field
  function mark(x,z,u,w){
    const left=Math.floor((extent+Math.min(x,u))/step),right=Math.floor((extent+Math.max(x,u))/step)
    const top=Math.floor((extent+Math.min(z,w))/step),bottom=Math.floor((extent+Math.max(z,w))/step)
    for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
      const key=Math.floor(i/patch)+16*Math.floor(j/patch)
      let mask=tiles.get(key)
      if(!mask)tiles.set(key,mask=new Uint8Array(patch*patch))
      mask[i%patch+patch*(j%patch)]=1
    }
  }
  for(let i=0;i<seams.length;i+=4)mark(seams[i],seams[i+1],seams[i+2],seams[i+3])
  for(const f of cascades)for(let dx=-f.run;dx<=6;dx+=1.5){
    const x=f.x+dx*f.sign,z=f.z+bendOfCreek(f,dx)
    mark(x,z-f.width*.69,x,z+f.width*.69)
  }
  return tiles
}

// Subdivide only occupied cells. Where adjacent quads differ in size,
// stitch the larger quad through all shared vertices along its boundary.
function bankTopology(mask,size) {
  const marks=new Uint8Array(stride*stride),quads=[],index=[]
  for(let i=0;i<=patch;i++){
    marks[i]=marks[i+stride*patch]=1
    marks[i*stride]=marks[i*stride+patch]=1
  }
  function split(x,z,s){
    if(s>1)for(let i=x;i<x+s;i++)for(let j=z;j<z+s;j++){
      if(!mask[i+j*patch])continue
      const r=s/2
      split(x,z,r);split(x+r,z,r);split(x,z+r,r);split(x+r,z+r,r)
      return
    }
    const a=x+z*stride,c=a+s*stride
    marks[a]=marks[a+s]=marks[c]=marks[c+s]=1
    quads.push(a,s)
  }
  for(let i=0;i<patch;i+=size)for(let j=0;j<patch;j+=size)split(i,j,size)
  const rim=[]
  function side(a,b,d){
    for(let i=a;i!==b;i+=d)if(marks[i])rim.push(i)
  }
  for(let i=0;i<quads.length;i+=2){
    const a=quads[i],s=quads[i+1],b=a+s,c=a+s*stride,d=c+s
    rim.length=0
    if(s>1){
      side(a,c,stride);side(c,d,1);side(d,b,-stride);side(b,a,-1)
    }
    if(rim.length<=4)index.push(a,c,b,b,c,d)
    else for(let k=0;k<rim.length;k++)index.push((a+d)/2,rim[k],rim[(k+1)%rim.length])
  }
  return new THREE.Uint16BufferAttribute(index,1)
}

function tile(field,u,v,material) {
  const {n,step,extent,values}=field
  const positions=new Float32Array(stride*stride*3)
  const normals=new Int16Array(stride*stride*3)
  let idx=0,low=Infinity,high=-Infinity
  const startX=(u*patch)*step-extent
  const startZ=(v*patch)*step-extent
  for(let j=0;j<=patch;j++)for(let i=0;i<=patch;i++){
    const gx=u*patch+i,gz=v*patch+j
    const p=gz*n+gx,h=values[p]
    const dx=values[gx>0?p-1:p]-values[gx<n-1?p+1:p]
    const dz=values[gz>0?p-n:p]-values[gz<n-1?p+n:p]
    const stretch=32767/Math.sqrt(dx*dx+dz*dz+4*step*step)
    low=Math.min(low,h)
    high=Math.max(high,h)
    normals[idx]=dx*stretch
    positions[idx++]=startX+i*step
    normals[idx]=2*step*stretch
    positions[idx++]=h
    normals[idx]=dz*stretch
    positions[idx++]=startZ+j*step
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3))
  geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3,true))
  const box=new THREE.Box3(
    new THREE.Vector3(startX,low,startZ),
    new THREE.Vector3(startX+step*patch,high,startZ+step*patch)
  )
  geometry.boundingBox=box
  geometry.boundingSphere=box.getBoundingSphere(new THREE.Sphere())
  const mesh=new THREE.Mesh(geometry,material)
  mesh.name='Orrel range · '+step+' m · '+u+'/'+v
  mesh.matrixAutoUpdate=false
  mesh.receiveShadow=step===3
  return {mesh,box,step,level:-1}
}

export function buildRanges(fields,material,root,crests=null,seams=null,motion=null) {
  const banks=seams?protectBanks(seams,fields[0]):null
  const terrain=[]
  const indices=[1,2,4,8,16].map(topology)
  if(crests)for(const [i,geometry] of crests.entries()){
    const summit=new THREE.Mesh(geometry,material)
    summit.name='Orrel watershed · '+i
    summit.matrixAutoUpdate=false
    root.add(summit)
  }
  // Reuse the lower-resolution survey for standalone tools or if the
  // optional shaped crests are unavailable.
  for(let l=0;l<(crests?1:2);l++) {
    const field=fields[l],count=(field.n-1)/patch
    for(let u=0;u<count;u++) for(let v=0;v<count;v++){
      if (l>0 && u>=count/4 && u<count*.75 && v>=count/4 && v<count*.75)continue
      const t=tile(field,u,v,material)
      const mask=l===0&&banks?.get(u+v*16)
      t.topology=mask?[indices[0],...[2,4,8,16].map(size=>bankTopology(mask,size))]:indices
      if(l===0&&motion)motion.register(t,u+8*v)
      t.mesh.geometry.setIndex(t.topology[3])
      terrain.push(t)
      root.add(t.mesh)
    }
  }
  // The final ring covers 6.144 km. Skip the central hole at cell level,
  // so the two-square-wide grid can still match the preceding ring.
  const far=fields[2]
  if(!crests)for(let u=0;u<2;u++)for(let v=0;v<2;v++){
    const t=tile(far,u,v,material)
    const index=[]
    const altitude=t.mesh.geometry.attributes.position
    for(let j=0;j<patch;j+=2)for(let i=0;i<patch;i+=2) {
      const x=Math.abs(i+1+patch*(u-1)),z=Math.abs(j+1+patch*(v-1))
      if(x<64&&z<64)continue
      const a=i+j*stride,b=a+2,c=a+2*stride,d=c+2
      // Retain the half-step on ridgelines. Adjacent cells (including
      // those in separate patches) agree by sampling the shared edge.
      const left=(x===65&&z<64&&u===1)||altitude.getY(a+stride)>794
      const right=(x===65&&z<64&&u===0)||altitude.getY(b+stride)>794
      const top=(z===65&&x<64&&v===1)||altitude.getY(a+1)>794
      const bottom=(z===65&&x<64&&v===0)||altitude.getY(c+1)>794
      const m=a+stride+1
      if(!(left||right||top||bottom)&&altitude.getY(m)<795){
        index.push(a,c,b,b,c,d)
        continue
      }
      if(left)index.push(m,a,a+stride,m,a+stride,c)
      else index.push(m,a,c)
      if(bottom)index.push(m,c,c+1,m,c+1,d)
      else index.push(m,c,d)
      if(right)index.push(m,d,b+stride,m,b+stride,b)
      else index.push(m,d,b)
      if(top)index.push(m,b,a+1,m,a+1,a)
      else index.push(m,b,a)
    }
    t.mesh.geometry.setIndex(index)
    root.add(t.mesh)
  }

  return function updateRange(frame) {
    const camera=frame.camera.position
    const quality=frame.quality==='high'?1:.73
    for(const t of terrain){
      const dist=t.box.distanceToPoint(camera)
      const scale=Math.min(2,t.step/3)
      const d=dist/(quality*scale)
      const level=t.step>3?(dist<855*quality?0:dist<2500*quality?1:2):
        motion?motion.choose(t.region,d):d<178?0:d<423?1:d<875?2:d<1560?3:4
      if(level===t.level)continue
      t.level=level
      t.mesh.geometry.setIndex(t.topology[level])
    }
  }
}
