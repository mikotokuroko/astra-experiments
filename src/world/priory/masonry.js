import * as T from 'three'

// The builder keeps the shaped stonework in material batches. Repeated bay details
// disappear together at distance without touching the silhouettes.
export const TAU = Math.PI * 2
export const clamp = (x, lo=0, hi=1) => Math.min(hi, Math.max(lo,x))
export const ease = t => (t=clamp(t), t*t*(3-2*t))
export const lerp = (x,y,t) => x + (y-x)*t
export function dice(seed=1789){
  let s=seed>>>0
  return () => ((s=Math.imul(s,1664525)+1013904223)>>>0)/4294967296
}
const paletteCache = new WeakMap()
const fallback = {
  stone:0x93897b, darkStone:0x554f49, lightStone:0xc7bba5, ashlar:0xc6b8a6,
  flagstone:0x837e77, paving:0x8c877e, roof:0x42484e, wood:0x533924, brass:0xb78245,
  ivy:0x455233, iron:0x4b4640, cloth:0x651922, glass:0x7c9b9e, moss:0x4c5a38, rock:0x655d54,
  leather:0x673c29, gold:0xefc581, paper:0xe5ce9f
}
const surface = (color,extra={})=>new T.MeshStandardMaterial({color,roughness:.82,vertexColors:true,...extra})
const unlit = (color,extra={})=>new T.MeshBasicMaterial({color,vertexColors:true,...extra})
export function palette(ctx) {
  let p = paletteCache.get(ctx)
  if (p) return p
  p = {}
  for (const [key,color] of Object.entries(fallback)) {
    const orig=ctx.materials?.[key]
    p[key]=orig ? orig.clone() : surface(color)
    p[key].vertexColors=true
    p[key].name='Orrel / '+key
  }
  // Locally tinted materials use linear vertex colours to vary each stone,
  // darken undercuts and patinate bronze, without extra textures.
  p.patina=surface(0x8b6b45,{roughness:.47,metalness:.55})
  p.ivy.side=T.DoubleSide
  // Each ivy blade pivots at the stem (v=1). Keep the displaced tip within
  // a few centimetres of the rigid surface so it cannot cross the wall.
  p.ivy.userData.wind={value:0}
  p.ivy.onBeforeCompile=shader=>{
    shader.uniforms.ivyTime=p.ivy.userData.wind
    shader.vertexShader='uniform float ivyTime;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float gust=dot(position,vec3(.98,1.38,.71)) + 2.74*ivyTime;
       float flicker=sin(gust)+.37*sin(2.23*gust-ivyTime);
       transformed+=vec3(.015*flicker,.008*sin(gust+.2),.021*flicker)*(1.-uv.y);`)
  }
  p.ivy.customProgramCacheKey=()=> 'OrrelIvy1'
  p.wax=surface(0xd3bd9b,{roughness:.68})
  p.recess=surface(0x242622,{roughness:.94})
  p.felt=surface(0x510e1a)
  p.ink=unlit(0x1e1b1a)
  p.shine=unlit(0xffad4c)
  p.jewel=unlit(0xffffff,{side:T.DoubleSide})
  p.trim=surface(0xb5a074,{metalness:.3,roughness:.56})
  p.quartz=surface(0xabbabe,{metalness:.3,roughness:.38})
  p.nacre=surface(0xc1ab78,{metalness:.26,roughness:.44})
  for(const [k,v] of Object.entries(p))if(!v.name)v.name='Orrel / '+k
  paletteCache.set(ctx,p)
  return p
}
function tint(c,s) {return typeof c==='number'?c*s:[c[0]*s,c[1]*s,c[2]*s]}
export const scaleTone=tint
const cross = (ax,ay,az,bx,by,bz) => {
  let x=ay*bz-az*by, y=az*bx-ax*bz, z=ax*by-ay*bx
  const l=1/(Math.sqrt(x*x+y*y+z*z)||1)
  return [x*l,y*l,z*l]
}
export function circle(x,y,r,n=24,a=0,b=TAU,ry=r) {
  const path=[]
  for(let i=0;i<=n;i++) {
    const angle=lerp(a,b,i/n)
    path.push([x+Math.cos(angle)*r,y+Math.sin(angle)*ry])
  }
  return path
}
// Pointed arch from two circular arcs, tangent to the jambs even for tall openings.
export function lancet(x,y,a,h,n=10) {
  const c=(a*a-h*h)/(2*a), r=a-c, end=Math.acos(-c/r)
  const path=[]
  for(let i=0;i<=2*n;i++) {
    const t=i<=n?i/n:2-i/n, half=c+r*Math.cos(end*t)
    path.push([x+(i<n?-half:half),y+r*Math.sin(end*t)])
  }
  return path
}
export function offset(path,amount) {
  const n=path.length-1
  const loop=Math.abs(path[n][0]-path[0][0])+Math.abs(path[n][1]-path[0][1])<.001
  return path.map(([x,y],i)=>{
    const prev=i===0?(loop?path[n-1]:null):path[i-1]
    const next=i===n?(loop?path[1]:null):path[i+1]
    const dx1=prev?x-prev[0]:next[0]-x, dy1=prev?y-prev[1]:next[1]-y
    const dx2=next?next[0]-x:dx1, dy2=next?next[1]-y:dy1
    const l1=Math.hypot(dx1,dy1)||1, l2=Math.hypot(dx2,dy2)||1
    const u=dx1/l1+dx2/l2, v=dy1/l1+dy2/l2, d=amount/Math.max(.4,(u*dx1+v*dy1)/l1)
    return [x-v*d,y+u*d]
  })
}

export class Mason {
  constructor(ctx,seed=9) {
    this.p=palette(ctx)
    this.rand=dice(seed)
    this.parts={}
    this.x=0;this.y=0;this.z=0;this.c=1;this.s=0
  }
  world(x,y,z){ return [this.x+this.c*x+this.s*z,this.y+y,this.z+this.c*z-this.s*x] }
  at(x,y,z,yaw,build) {
    const ox=this.x,oy=this.y,oz=this.z,c=this.c,s=this.s
    const ct=Math.cos(yaw), st=Math.sin(yaw)
    this.x+=c*x+s*z;this.z+=c*z-s*x;this.y+=y;this.c=c*ct-s*st;this.s=c*st+s*ct
    build(this)
    this.x=ox;this.y=oy;this.z=oz;this.c=c;this.s=s
  }
  face(mat,a,b,c,d=null,tone=1,uv=null) {
    let out=this.parts[mat]
    if(!out) out=this.parts[mat]={verts:[],normals:[],uv:[],colors:[],faces:[]}
    const base=out.verts.length/3
    const [nx,ny,nz]=cross(b[0]-a[0],b[1]-a[1],b[2]-a[2],c[0]-a[0],c[1]-a[1],c[2]-a[2])
    if(nx===0&&ny===0&&nz===0) return
    const wx=this.c*nx+this.s*nz, wz=this.c*nz-this.s*nx
    const axis=Math.abs(ny)>.65?1:Math.abs(nx)>Math.abs(nz)?0:2
    const color=typeof tone==='number'? [tone,tone,tone] : tone
    for(let i=0;i<(d?4:3);i++) {
      const pt=i===0?a:i===1?b:i===2?c:d
      const x=pt[0], y=pt[1], z=pt[2]
      out.verts.push(this.x+this.c*x+this.s*z,this.y+y,this.z+this.c*z-this.s*x)
      out.normals.push(wx,ny,wz)
      // 3m physical repeat. World-offset UVs keep pieces aligned within a bay.
      if(uv)out.uv.push(...uv[i])
      else out.uv.push(((axis===0?z:x)+(axis===0?this.z:this.x))/3,
        (axis===1?-z-this.z:y+this.y)/3)
      out.colors.push(color[0],color[1],color[2])
    }
    out.faces.push(base,base+1,base+2)
    if(d) out.faces.push(base,base+2,base+3)
  }
  tri(m,a,b,c,t=1){this.face(m,a,b,c,null,t)}
  block(m,x,y,z,w,h,d,t=1) {
    const x0=x-w*.5,x1=x+w*.5,y0=y-h*.5,y1=y+h*.5,z0=z-d*.5,z1=z+d*.5
    const a=[x0,y0,z1], b=[x1,y0,z1], c=[x1,y1,z1], e=[x0,y1,z1]
    const f=[x0,y0,z0], g=[x1,y0,z0], i=[x1,y1,z0], j=[x0,y1,z0]
    this.face(m,a,b,c,e,t);this.face(m,g,f,j,i,t)
    this.face(m,f,a,e,j,t);this.face(m,b,g,i,c,t)
    this.face(m,e,c,i,j,t);this.face(m,f,g,b,a,tint(t,.61))
  }
  // Stack a cut or turned profile about Y. Each entry is [elevation, radius, optional Z radius].
  turn(m,x,z,profile,n=8,t=1,angle=0) {
    let prev=[]
    for(let k=0;k<profile.length;k++) {
      const [y,r,rz=r]=profile[k], ring=[]
      for(let i=0;i<n;i++) {
        const a=angle+TAU*i/n
        ring.push([x+Math.cos(a)*r,y,z+Math.sin(a)*rz])
      }
      if(k) for(let i=0;i<n;i++) {
        const j=(i+1)%n
        if(r===0)this.tri(m,prev[i],ring[i],prev[j],t)
        else if(profile[k-1][1]===0)this.tri(m,prev[i],ring[i],ring[j],t)
        else this.face(m,prev[i],ring[i],ring[j],prev[j],t)
      }
      prev=ring
    }
  }
  pole(m,a,b,r,t=1,n=6,r2=r) {
    const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2]
    const l=Math.sqrt(dx*dx+dy*dy+dz*dz)
    if(l<1e-5)return
    const ux=dx/l, uy=dy/l, uz=dz/l
    const [vx,vy,vz]=Math.abs(uy)<.9?cross(ux,uy,uz,0,1,0):cross(ux,uy,uz,1,0,0)
    const [wx,wy,wz]=cross(ux,uy,uz,vx,vy,vz)
    let p,q
    for(let i=0;i<=n;i++) {
      const u=Math.cos(TAU*i/n),v=Math.sin(TAU*i/n)
      const x=vx*u+wx*v,y=vy*u+wy*v,z=vz*u+wz*v
      const c=[a[0]+r*x,a[1]+r*y,a[2]+r*z],d=[b[0]+r2*x,b[1]+r2*y,b[2]+r2*z]
      if(i) {
        if(r2===0)this.tri(m,p,c,d,t)
        else this.face(m,p,c,d,q,t)
      }
      p=c;q=d
    }
  }
  // A parallel set of rings shares the exact turning plane at each knot.
  // Unlike overlapping cones the taper remains watertight at tight forks.
  stem(mat,points,start,end,tint=1,n=8) {
    let previous
    const length=points.length-1
    for(let i=0;i<=length;i++) {
      const a=points[Math.max(0,i-1)],p=points[i],b=points[Math.min(length,i+1)]
      const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
      const inv=1/(Math.hypot(dx,dy)||1)
      const nx=-dy*inv,ny=dx*inv
      const [kx,ky,kz]=cross(dx,dy,dz,nx,ny,0)
      const r=lerp(start,end,i/length),ring=[]
      for(let k=0;k<n;k++) {
        const c=Math.cos(TAU*k/n)*r,s=Math.sin(TAU*k/n)*r
        ring.push([p.x+c*nx+s*kx,p.y+c*ny+s*ky,p.z+s*kz])
      }
      if(i)for(let k=0;k<n;k++) {
        const j=(k+1)%n
        this.face(mat,previous[k],previous[j],ring[j],ring[k],tint)
      }
      previous=ring
    }
  }
  // Pair two ordered 2D contours, including jambs, archivolts and sloped coping.
  strip(m,lower,upper,z,depth,t=1,closed=true) {
    const f=z+depth/2,b=z-depth/2
    let a,e,g,k
    for(let i=0;i<lower.length;i++) {
      const [x,y]=lower[i], [u,v]=upper[i]
      const c=[x,y,f],d=[u,v,f],h=[x,y,b],j=[u,v,b]
      if(i) {
        this.face(m,a,c,d,e,t);this.face(m,h,g,k,j,t)
        this.face(m,g,h,c,a,tint(t,.76));this.face(m,e,d,j,k,t)
      }
      if(closed&&i===0)this.face(m,h,c,d,j,t)
      if(closed&&i===lower.length-1)this.face(m,c,h,j,d,t)
      a=c;e=d;g=h;k=j
    }
  }
  band(m,path,z,width,depth,t=1) {
    this.strip(m,offset(path,-width*.5),offset(path,width*.5),z,depth,t)
  }
  // Detail laid into a planar surface. Supply vertices counter-clockwise.
  sheet(m,pts,z,t=1) {
    const origin=[...pts[0],z]
    for(let i=1;i<pts.length-1;i++)this.tri(m,origin,[...pts[i],z],[...pts[i+1],z],t)
  }
  // Chipped limestone. An asymmetric snapped face and a smaller, tilted
  // crown distinguish loose debris from the finished blocks it fell from.
  fragment(m,x,y,z,w,h,d,t=1) {
    const n=6+Math.floor(this.rand()*3),a=this.rand()*TAU
    const tilt=this.rand()*.28,drift=this.rand()*.16-.08
    const foot=[],waist=[],top=[]
    for(let i=0;i<n;i++) {
      const theta=a+TAU*(i+.31*this.rand())/n,k=.368+.27*this.rand()
      const u=k*Math.cos(theta)*w,v=k*Math.sin(theta)*d
      const scale=.56+.27*this.rand(),high=tilt*Math.cos(theta)
      foot.push([x+u*.89,y-.18*h,z+v*.91])
      waist.push([x+u,y+h*(.238+.25*this.rand()+high*.4),z+v])
      top.push([x+u*scale+w*drift,y+h*(.814+high+.128*this.rand()),z+v*scale])
    }
    for(let i=0;i<n;i++) {
      const j=(i+1)%n
      this.face(m,foot[i],waist[i],waist[j],foot[j],tint(t,.691))
      this.face(m,waist[i],top[i],top[j],waist[j],tint(t,.77+.18*this.rand()))
      this.tri(m,top[i],[x+w*drift,y+h*.931,z],top[j],t)
      this.tri(m,foot[j],[x,y-.18*h,z],foot[i],tint(t,.46))
    }
  }
  // Continuous chamfer around an octagonal or rectangular shaft.
  cut(m,x,y,z,w,h,d,e,t=1) {
    const a=w/2,b=d/2,k=Math.min(e,a*.86,b*.86)
    const outline=[[a-k,b],[a,b-k],[a,-b+k],[a-k,-b],[-a+k,-b],[-a,-b+k],[-a,b-k],[-a+k,b]]
    const p=outline.map(v=>[x+v[0],y-h/2,z+v[1]]), q=p.map(v=>[v[0],y+h/2,v[2]])
    for(let i=0;i<8;i++) {
      const j=(i+1)%8
      this.face(m,p[i],p[j],q[j],q[i],t)
      if(i>0&&i<7){this.tri(m,q[0],q[i],q[j],t);this.tri(m,p[0],p[j],p[i],t)}
    }
  }
  finish(target,name,cast=true,receive=true) {
    const group=new T.Group()
    group.name=name
    for(const [key,o] of Object.entries(this.parts)) {
      if(o.faces.length===0)continue
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(o.verts,3))
      geo.setAttribute('normal',new T.Float32BufferAttribute(o.normals,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(o.colors,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(o.uv,2))
      geo.setIndex(o.faces)
      geo.computeBoundingSphere()
      const m=this.p[key]
      if(!m) throw new Error('Unknown masonry surface '+key)
      const mesh=new T.Mesh(geo,m)
      mesh.name=name+' / '+key
      mesh.castShadow=cast&&!m.isMeshBasicMaterial
      mesh.receiveShadow=receive&&!m.isMeshBasicMaterial
      mesh.updateMatrix()
      mesh.matrixAutoUpdate=false
      group.add(mesh)
    }
    this.parts={}
    target.add(group)
    return group
  }
}
