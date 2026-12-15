// Stone and metalwork use the same local frame. +Z always points out of a facade.
// Accumulating vertices directly avoids building thousands of temporary Three meshes.
import * as THREE from 'three'

export const pi = Math.PI, tau = 2 * pi
export const sin = Math.sin, cos = Math.cos
const hypot = Math.hypot
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit = a => { const n = hypot(...a) || 1; return [a[0]/n,a[1]/n,a[2]/n] }
const opposite = a => [-a[0],-a[1],-a[2]]
const mul = (c,f) => typeof c==='number' ? c*f : [c[0]*f,c[1]*f,c[2]*f]
export { mul }
export const tint = (hex,amount=1) => new THREE.Color(hex).multiplyScalar(amount).toArray()
export const mix = (a,b,t) => a+(b-a)*t
export function random(seed) {
  return () => { seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296 }
}
const STRIDE = 11
class Block {
  constructor() {
    this.v = new Float32Array(STRIDE*768)
    this.i = new Uint32Array(1152)
    this.n = this.p = 0
  }
  reserve(vc,ic) {
    if((this.n+vc)*STRIDE>this.v.length){
      const buf = new Float32Array(Math.max(this.v.length*2,(this.n+vc)*STRIDE))
      buf.set(this.v); this.v=buf
    }
    if(this.p+ic>this.i.length){
      const buf = new Uint32Array(Math.max(this.i.length*2,this.p+ic))
      buf.set(this.i); this.i=buf
    }
    return this.n
  }
  vertex(f,x,y,z,nx,ny,nz,u,v,c) {
    const b=this.v
    let i=this.n++*STRIDE
    b[i++]=f.x+x*f.c+z*f.s; b[i++]=f.y+y; b[i++]=f.z+z*f.c-x*f.s
    b[i++]=nx*f.c+nz*f.s; b[i++]=ny; b[i++]=nz*f.c-nx*f.s
    b[i++]=u; b[i++]=v
    if(typeof c==='number') b[i]=b[i+1]=b[i+2]=c
    else { b[i]=c[0]; b[i+1]=c[1]; b[i+2]=c[2] }
  }
  quad(a,b,c,d) {
    const i=this.i
    i[this.p++]=a; i[this.p++]=b; i[this.p++]=c
    i[this.p++]=a; i[this.p++]=c; i[this.p++]=d
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    const attrib = new THREE.InterleavedBuffer(this.v.slice(0,this.n*STRIDE),STRIDE)
    for (const [name,count,offset] of [['position',3,0],['normal',3,3],['uv',2,6],['color',3,8]]) {
      g.setAttribute(name,new THREE.InterleavedBufferAttribute(attrib,count,offset))
    }
    const Index = this.n<=65535 ? Uint16Array : Uint32Array
    g.setIndex(new THREE.BufferAttribute(new Index(this.i.subarray(0,this.p)),1))
    g.computeBoundingSphere()
    return g
  }
}

export function archLine(x,y,r,h,n=10) {
  const k=(h*h-r*r)/(2*r)
  const angle=Math.atan2(h,k)
  const line=[]
  for (let i=0;i<=2*n;i++) {
    const a=angle*(i>n ? 2*n-i : i)/n
    line.push([x+(i>n ? -1:1)*(k-(k+r)*cos(a)),y+(k+r)*sin(a)])
  }
  return line
}

export class Mason {
  constructor(root,materials,seed=143) {
    this.root=root
    this.materials=materials
    this.rand=random(seed)
    this.f={x:0,y:0,z:0,s:0,c:1}
    this.chunk('Rookglass')
  }
  // Editorial groups with the same visibility are pooled in the renderer.
  // The Blender export keeps them separate for easier selection.
  section(name) {
    if(this.preserveSections)this.chunk(name)
  }
  chunk(name,range=Infinity,shadows=true) {
    if(this.blocks) this.flush()
    this.name=name
    this.range=range
    this.shadows=shadows
    this.blocks=new Map()
  }
  flush() {
    if(!this.blocks.size) return
    const group = new THREE.Group()
    group.name = this.name
    group.userData.range=this.range
    for(const [name,b] of this.blocks){
      const material=this.materials[name]
      if (!material) throw new Error('Rookglass missing material '+name)
      if(name==='roof'||name==='verdigris'){
        // A visible slate is roughly 26 by 17 cm, shorter than its hidden tail.
        for(let k=0;k<b.n*STRIDE;k+=STRIDE){
          b.v[k+6]*=.618;b.v[k+7]*=.744
        }
      }
      const mesh = new THREE.Mesh(b.geometry(),material)
      mesh.name=this.name+' / '+name
      mesh.castShadow=this.shadows && !material.transparent && !material.isMeshBasicMaterial
      mesh.receiveShadow=!material.isMeshBasicMaterial
      group.add(mesh)
    }
    const sphere = new THREE.Sphere()
    for (const mesh of group.children) sphere.union(mesh.geometry.boundingSphere)
    group.userData.sphere=sphere
    this.root.add(group)
    this.blocks.clear()
  }
  block(m) {
    if (!this.blocks.has(m)) this.blocks.set(m,new Block())
    return this.blocks.get(m)
  }
  at(x,y,z,angle,build) {
    const a=this.f, c=cos(angle),s=sin(angle)
    this.f={x:a.x+a.c*x+a.s*z,y:a.y+y,z:a.z+a.c*z-a.s*x,c:a.c*c-a.s*s,s:a.c*s+a.s*c}
    build()
    this.f=a
  }
  xyz(x,y,z) {
    const a=this.f
    return [a.x+a.c*x+a.s*z,a.y+y,a.z+a.c*z-a.s*x]
  }
  face(m,p,q,r,s,c=1,top=c,u=0,v=0,us=0,vs=0) {
    const edge=sub(q,p),up=sub(s||r,p),norm=cross(edge,up)
    const len=hypot(...norm)
    if(len<.00000001) return
    const nx=norm[0]/len,ny=norm[1]/len,nz=norm[2]/len
    const du=us||hypot(...edge)/3,dv=vs||hypot(...up)/3
    // Project taper shoulders onto the actual face axes. Stone courses meet at roof hips.
    let ru=s?du:du*.5,rv=dv,su=0,sv=dv
    if(!us&&!vs && du>0){
      const corner=sub(r,p),side=cross([nx,ny,nz],edge)
      const dot=(a,b)=>(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/(9*du)
      ru=dot(corner,edge);rv=dot(corner,side);su=dot(up,edge);sv=dot(up,side)
    }
    const b=this.block(m),f=this.f
    const k=b.reserve(s?4:3,s?6:3)
    b.vertex(f,...p,nx,ny,nz,u,v,c)
    b.vertex(f,...q,nx,ny,nz,u+du,v,c)
    b.vertex(f,...r,nx,ny,nz,u+ru,v+rv,top)
    if(s) {
      b.vertex(f,...s,nx,ny,nz,u+su,v+sv,top)
      b.quad(k,k+1,k+2,k+3)
    } else { b.i[b.p++]=k; b.i[b.p++]=k+1; b.i[b.p++]=k+2 }
  }
  panel(m,x,y,z,w,h,c=1,top=c,full=false) {
    const l=x-w/2,r=x+w/2,a=y-h/2,b=y+h/2
    this.face(m,[l,a,z],[r,a,z],[r,b,z],[l,b,z],c,top,full?0:l/3,full?0:a/3,full?1:0,full?1:0)
  }
  tile(m,x,y,z,w,d,c=1,turn=0,full=false) {
    if(turn) return this.at(x,y,z,turn,()=>this.tile(m,0,0,0,w,d,c,0,full))
    const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2
    this.face(m,[l,y,b],[r,y,b],[r,y,a],[l,y,a],c,c,full?0:l/3,full?0:-b/3,full?1:0,full?1:0)
  }
  box(m,x,y,z,w,h,d,c=1,top=c) {
    this.taper(m,x,y-h/2,z,w,d,h,w,d,c,top)
  }
  taper(m,x,y,z,w,d,h,wt,dt,c=1,top=c,dx=0,dz=0) {
    const l=x-w*.5,r=x+w*.5,a=z-d*.5,b=z+d*.5
    const A=[l,y,b],B=[r,y,b],C=[r,y,a],D=[l,y,a]
    const xt=x+dx,zt=z+dz,t=y+h
    const E=[xt-wt*.5,t,zt+dt*.5],F=[xt+wt*.5,t,zt+dt*.5],G=[xt+wt*.5,t,zt-dt*.5],H=[xt-wt*.5,t,zt-dt*.5]
    this.face(m,A,B,F,E,c,top,l/3,y/3)
    this.face(m,B,C,G,F,c,top,-b/3,y/3)
    this.face(m,C,D,H,G,c,top,-r/3,y/3)
    this.face(m,D,A,E,H,c,top,a/3,y/3)
    if (wt*dt>0) this.face(m,E,F,G,H,top,top,l/3,-b/3)
    this.face(m,D,C,B,A,mul(c,.66),mul(c,.66),l/3,a/3)
  }
  // A continuous turned profile. Optional smooth shading is useful on bells and finials.
  lathe(m,x,y,z,profile,n=12,c=1,angle=0,smooth=false) {
    const b=this.block(m),f=this.f
    const k=b.reserve(profile.length*(n+1),(profile.length-1)*n*6)
    let uvRadius=0
    for(const [,r] of profile)uvRadius=Math.max(uvRadius,r)
    const uvSpan=uvRadius>.42?Math.round(tau*uvRadius/3):tau*uvRadius/3
    for(let j=0;j<profile.length;j++){
      const [offset,r,value=1]=profile[j],color=mul(c,value)
      const lo=profile[Math.max(0,j-1)],hi=profile[Math.min(profile.length-1,j+1)]
      const slope=smooth?Math.atan2(lo[1]-hi[1],hi[0]-lo[0]):0
      for(let i=0;i<=n;i++){
        const t=tau*i/n+angle,s=sin(t),a=cos(t)
        b.vertex(f,x+s*r,y+offset,z+a*r,s*cos(slope),sin(slope),a*cos(slope),i*uvSpan/n,offset/3,color)
        if(i&&j){
          const l=k+j*(n+1)+i
          b.quad(l-n-2,l-n-1,l,l-1)
        }
      }
    }
  }
  shaft(m,x,y,z,r,h,c=1,n=10,rTop=r,angle=0) {
    this.lathe(m,x,y,z,[[0,r,.79],[h,rTop]],n,c,angle)
  }
  rod(m,p,q,r,c=1,n=6,rt=r) {
    const dir=sub(q,p),h=hypot(...dir)
    if(h<.000001) return
    const axis=unit(dir)
    const u=unit(cross(axis,Math.abs(axis[2])>.96 ? [0,1,0] : [0,0,1]))
    const v=cross(u,axis)
    const b=this.block(m),k=b.reserve((n+1)*2,n*6)
    for(let i=0;i<=n;i++){
      const a=i*tau/n,sa=sin(a),ca=cos(a)
      const x=u[0]*sa+v[0]*ca,y=u[1]*sa+v[1]*ca,z=u[2]*sa+v[2]*ca
      b.vertex(this.f,p[0]+x*r,p[1]+y*r,p[2]+z*r,x,y,z,i*tau*r/n/3,0,c)
      b.vertex(this.f,q[0]+x*rt,q[1]+y*rt,q[2]+z*rt,x,y,z,i*tau*r/n/3,h/3,c)
      if(i) b.quad(k+2*i-2,k+2*i,k+2*i+1,k+2*i-1)
    }
  }
  // Extrude a cornice or arch between two clockwise contours.
  band(m,outer,inner,z,d,c=1,varied=0) {
    const front=z+d/2,back=z-d/2
    let u=0
    for (let i=0;i<outer.length-1;i++) {
      const a=outer[i],b=outer[i+1],p=inner[i],q=inner[i+1]
      const color=varied?mul(c,1-this.rand()*varied):c
      const A=[...a,front],B=[...b,front],P=[...p,front],Q=[...q,front]
      this.face(m,P,Q,B,A,color,color,u,0)
      if(d>0){
        const A0=[...a,back],B0=[...b,back],P0=[...p,back],Q0=[...q,back]
        this.face(m,A0,B0,Q0,P0,color,color,u,0)
        this.face(m,A,B,B0,A0,color,color,u,0)
        this.face(m,P0,Q0,Q,P,mul(color,.74),mul(color,.74),u,0)
      }
      u+=hypot(b[0]-a[0],b[1]-a[1])/3
    }
  }
  arch(m,x,y,z,r,h,t,d,c=1,n=10,varied=0) {
    this.band(m,archLine(x,y,r+t,h+t,n),archLine(x,y,r,h,n),z,d,c,varied)
  }
  ring(m,x,y,z,r,t,d,c=1,n=24,start=0,end=tau) {
    const inside=[],outside=[]
    for(let i=0;i<=n;i++){
      const a=mix(start,end,i/n),s=sin(a),b=cos(a)
      inside.push([x+s*r,y+b*r]);outside.push([x+s*(r+t),y+b*(r+t)])
    }
    this.band(m,outside,inside,z,d,c)
  }
  torus(m,x,y,z,r,t,c=1,n=38,vn=9) {
    const batch=this.block(m),base=batch.reserve((n+1)*(vn+1),n*vn*6)
    for(let j=0;j<=vn;j++){
      const phi=tau*j/vn,extent=r+t*cos(phi)
      for(let i=0;i<=n;i++){
        const a=tau*i/n,dx=sin(a),dy=cos(a)
        batch.vertex(this.f,x+dx*extent,y+dy*extent,z+t*sin(phi),dx*cos(phi),dy*cos(phi),sin(phi),tau*r*i/n,tau*t*j/vn,c)
        if(i&&j) {
          const k=base+j*(n+1)+i
          batch.quad(k-n-2,k-1,k,k-n-1)
        }
      }
    }
  }
  // UVs share an atlas so a hundred different glazed openings still take a single draw.
  pane(contour,x,y,z,w,h,c,cell) {
    const u=[0,.25,.5,0,.25,.5][cell]+.004,v=cell>=3?.004:.504
    const du=(cell===2||cell===5?.5:.25)-.008,dv=.492
    const b=this.block('window'),n=contour.length,k=b.reserve(n+1,n*3)
    const vertex=(px,py)=>b.vertex(this.f,px,py,z,0,0,1,u+(.5+(px-x)/w)*du,v+(.5+(py-y)/h)*dv,c)
    vertex(x,y)
    for(const [px,py] of contour) vertex(px,py)
    for(let i=0;i<n;i++){
      b.i[b.p++]=k;b.i[b.p++]=k+1+((i+1)%n);b.i[b.p++]=k+1+i
    }
  }
  lancet(m,x,y,z,r,h,peak,c,top=c,n=7) {
    this.panel(m,x,y+h/2,z,2*r,h,c,top)
    const line=archLine(x,y+h,r,peak,n)
    for(let i=0;i<line.length-1;i++){
      this.face(m,[x,y+h,z],[...line[i+1],z],[...line[i],z],null,top)
    }
  }
}
