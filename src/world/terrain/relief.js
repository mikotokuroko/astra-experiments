import * as THREE from 'three'
import { clamp, mix, smooth, patch } from './geography.js'

// Both donated scans are open-backed. Record their measured front relief
// into a common frame, preserving ledges but removing the overall tilt of
// each survey. The outer few texels are extended into unsurveyed gaps.
export function survey(source) {
  const extent=96,n=extent+1
  const depth=new Float32Array(n*n).fill(-10)
  const points=source.attributes.position,idx=source.index
  const bounds=source.boundingBox??(source.computeBoundingBox(),source.boundingBox)
  const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3())
  const vertices=new Float32Array(points.count*3)
  for(let i=0;i<points.count;i++) {
    vertices[3*i]=((points.getX(i)-center.x)/size.x+.5)*extent
    vertices[3*i+1]=((points.getY(i)-center.y)/size.y+.5)*extent
    vertices[3*i+2]=(points.getZ(i)-center.z)/size.z
  }
  for(let i=0;i<idx.count;i+=3){
    const a=idx.getX(i)*3,b=idx.getX(i+1)*3,c=idx.getX(i+2)*3
    const u=vertices[a],v=vertices[a+1]
    const dx=vertices[b]-u,dy=vertices[b+1]-v
    const ex=vertices[c]-u,ey=vertices[c+1]-v
    const det=dx*ey-dy*ex
    if(Math.abs(det)<.00001)continue
    const x0=Math.max(0,Math.ceil(u+Math.min(0,dx,ex)))
    const y0=Math.max(0,Math.ceil(v+Math.min(0,dy,ey)))
    const x1=Math.min(extent,Math.floor(u+Math.max(0,dx,ex)))
    const y1=Math.min(extent,Math.floor(v+Math.max(0,dy,ey)))
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) {
      const s=((x-u)*ey-(y-v)*ex)/det,t=((y-v)*dx-(x-u)*dy)/det
      if(s<0||t<0||s+t>1)continue
      const z=vertices[a+2]*(1-s-t)+vertices[b+2]*s+vertices[c+2]*t
      depth[y*n+x]=Math.max(depth[y*n+x],z)
    }
  }
  const copy=new Float32Array(depth.length)
  for(let pass=0;pass<62;pass++) {
    let holes=0
    copy.set(depth)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=i+j*n
      if(copy[k]>-1)continue
      let sum=0,taps=0
      if(i>0&&copy[k-1]>-1){sum+=copy[k-1];taps++}
      if(i<extent&&copy[k+1]>-1){sum+=copy[k+1];taps++}
      if(j>0&&copy[k-n]>-1){sum+=copy[k-n];taps++}
      if(j<extent&&copy[k+n]>-1){sum+=copy[k+n];taps++}
      if(taps)depth[k]=sum/taps
      holes++
    }
    if(!holes)break
  }
  const low=depth.slice()
  for(let pass=0;pass<3;pass++){
    const radius=9
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      let sum=0
      for(let r=-radius;r<=radius;r++)sum+=low[clamp(i+r,0,extent)+j*n]
      copy[i+j*n]=sum/(radius*2+1)
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      let sum=0
      for(let r=-radius;r<=radius;r++)sum+=copy[i+clamp(j+r,0,extent)*n]
      low[i+j*n]=sum/(radius*2+1)
    }
  }
  for(let k=0;k<depth.length;k++)depth[k]=clamp(depth[k]-.87*low[k],-.235,.235)
  return (x,y)=>{
    const u=clamp(x+.5,.001,.999)*extent,v=clamp(y+.5,.001,.999)*extent
    const i=u|0,j=v|0,k=i+j*n
    return mix(mix(depth[k],depth[k+1],u-i),mix(depth[k+n],depth[k+n+1],u-i),v-j)
  }
}

// Transport that relief around a closed, eroded mass. Ringless sampling
// keeps the underside plausible when the rider banks under an overhang.
export function outcrop(relief,steps,layered) {
  const carrier=new THREE.IcosahedronGeometry(1,steps)
  const p=carrier.attributes.position
  const positions=[],tints=[],indices=[],directions=[],map=new Map()
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const key=Math.round(x*1000)+2048*Math.round(y*1000)+4194304*Math.round(z*1000)
    if(map.has(key)){indices.push(map.get(key));continue}
    const j=positions.length/3
    indices.push(j)
    map.set(key,j)
    const q=layered?3.42:3.07
    const r=.448/Math.pow(Math.abs(x)**q+Math.abs(y)**q+Math.abs(z)**q,1/q)
    let u=x*r,v=y*r,w=z*r
    const sx=relief(w,v),sy=relief(u,-w),sz=relief(u,v)
    const ridges=(sx*x*x+sy*y*y+sz*z*z)
    const seam=layered?Math.abs(Math.sin(v*14+u*2.31+w*1.37+.2))**.63:
      Math.abs(Math.sin(u*10+v*.95+w*1.3))**.48
    const wear=patch(4*u+v*1.4,4*w-v*2.3)-.5
    const rough=patch(9*u+2.3*v,8*w-3.8*v)-.5
    const offset=.56*ridges+.129*wear+.059*rough+.069*(seam-.76)
    u+=x*offset+.15*v-.063*w
    v+=y*offset*.81+.10*w-.14*u
    w+=z*offset-.034*u
    positions.push(u,v,w)
    directions.push(x,y,z)
    tints.push(clamp(.83+.17*seam+.19*v+.076*rough+.45*ridges,.44,1.12))
  }
  carrier.dispose()
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const normals=g.attributes.normal
  for(let i=0;i<tints.length;i++){
    const openness=normals.getX(i)*directions[3*i]+normals.getY(i)*directions[3*i+1]+normals.getZ(i)*directions[3*i+2]
    tints[i]*=mix(.7,1,smooth(.09,.9,openness))
  }
  g.setAttribute('chasm',new THREE.Float32BufferAttribute(tints,1))
  g.computeBoundingSphere()
  return g
}
