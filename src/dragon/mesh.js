// Sable's mesh workshop. Rings, relief plates and sweeps share one set of
// buffers per finish. All positions are in metres, with the nose along -Z.
import * as T from 'three'
export const V = (x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const Q = ()=>new T.Quaternion()
export const TAU = Math.PI*2
export const clamp = (v,a=0,b=1)=>Math.min(b,Math.max(a,v))
export const mix = (a,b,t)=>a+(b-a)*t
export const smooth = (a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
export const bell = x=>Math.exp(-x*x)
export const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)
export const signs=[-1,1]
export function randomStream(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export const colour = (hex,amount=1)=>new T.Color(hex).multiplyScalar(amount)
export const asV=p=>p.isVector3?p:V(...p)
export const off=(v,x,y,z)=>v.clone().add(V(x,y,z))
export const coord=(origin,q,x,y,z)=>V(x,y,z).applyQuaternion(q).add(origin)
export const group=(name,parent)=>{
  const root=new T.Group()
  root.name=name
  if(parent)parent.add(root)
  return root
}
const _z=V(),_x=V(),_y=V(),_m=new T.Matrix4()
export function orient(q,dir,up=Y) {
  _z.copy(dir).normalize()
  if(_z.lengthSq()<1e-10)_z.copy(Z)
  _x.crossVectors(up,_z)
  if(_x.lengthSq()<1e-6)_x.crossVectors(Math.abs(_z.x)>.8?Y:X,_z)
  _x.normalize()
  _y.crossVectors(_z,_x)
  return q.setFromRotationMatrix(_m.makeBasis(_x,_y,_z))
}
// Independently solved joints let the limbs use ground targets while the
// neck and tail follow travelling curves. There is no recursive Euler drift.
export class Rig {
  constructor(parent,name) {
    this.name=name
    this.group=group(name,parent)
    this.bones=[]
  }
  bone(label) {
    const b=new T.Bone()
    b.name=label
    b.slot=this.bones.length
    this.bones.push(b)
    this.group.add(b)
    return b
  }
  chain(label,n) {
    return Array.from({length:n},(_,i)=>this.bone(label+'.'+String(i).padStart(2,'0')))
  }
  bind() {
    this.group.updateMatrixWorld(true)
    this.skeleton=new T.Skeleton(this.bones)
  }
}
const _dir=V()
export function aimChain(bones, up=Y) {
  const last=bones.length-1
  for(let i=0;i<=last;i++){
    _dir.subVectors(bones[Math.min(last,i+1)].position,bones[Math.max(i-1,0)].position)
    orient(bones[i].quaternion,_dir,up)
  }
}
export const between=(a,b,t)=>[a,b,t]
function spline(a,b,c,d,t){
  return b+.5*t*((c-a)+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
}
export function sample(list,t) {
  const k=clamp(t,0,list.length-1),i=Math.min(Math.floor(k),list.length-2)
  return spline(list[Math.max(i-1,0)],list[i],list[i+1],list[Math.min(list.length-1,i+2)],k-i)
}
export function onChain(chain,t) {
  const k=clamp(t,0,chain.length-1),i=Math.min(Math.floor(k),chain.length-2)
  const pa=chain[Math.max(i-1,0)].position,pb=chain[i].position,pc=chain[i+1].position,pd=chain[Math.min(chain.length-1,i+2)].position
  const f=k-i
  return {
    p:V(spline(pa.x,pb.x,pc.x,pd.x,f),spline(pa.y,pb.y,pc.y,pd.y,f),spline(pa.z,pb.z,pc.z,pd.z,f)),
    q:chain[i].quaternion.clone().slerp(chain[i+1].quaternion,f),
    w:between(chain[i],chain[i+1],f)
  }
}

class Surface {
  constructor(name,skinned){
    this.name=name
    this.skinned=skinned
    this.positions=[]
    this.colors=[]
    this.uv=[]
    this.idx=[]
    this.weights=[]
    this.joints=[]
    this.welds=[]
    this.inset=[]
    this.growth=[]
  }
  vert(p,c,u,v,w,shade=0) {
    const i=this.positions.length/3
    this.positions.push(p.x,p.y,p.z)
    if(!c.isColor)c=colour(c)
    this.colors.push(c.r,c.g,c.b)
    this.uv.push(u,v)
    if(shade>0)this.inset[i]=Math.round(clamp(shade)*255)
    if(this.skinned){
      if(!w)throw Error('No deformation weight on '+this.name)
      const pair=Array.isArray(w)
      this.joints.push(pair?w[0].slot:w.slot,pair?w[1].slot:0,0,0)
      this.weights.push(pair?1-w[2]:1,pair?w[2]:0,0,0)
    }
    return i
  }
  // A second, local coordinate system follows each overlapping scale.
  // The third byte carries its phase. Zero marks ordinary unplated skin.
  grown(i,x,y,phase){
    this.growth[3*i]=Math.round(clamp(x)*255)
    this.growth[3*i+1]=Math.round(clamp(y)*255)
    this.growth[3*i+2]=1+Math.round(clamp(phase)*254)
  }
  quad(a,b,c,d,reverse=false) {
    if(reverse)this.idx.push(a,d,b,d,c,b)
    else this.idx.push(a,b,d,d,b,c)
  }
  grid(nx,ny,callback,reverse=false,weld=false) {
    const start=this.positions.length/3
    for(let j=0;j<=ny;j++){
      for(let i=0;i<=nx;i++){
        callback(i/nx,j/ny,i,j)
        if(j&&i){
          const c=start+j*(nx+1)+i
          this.quad(c-nx-2,c-nx-1,c,c-1,reverse)
        }
      }
      if(weld)this.welds.push([start+j*(nx+1),start+j*(nx+1)+nx])
    }
  }
  build(material,rig) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    const tile=material.userData.sableSurface
    if(tile==='guard'){
      this.growth.length=g.attributes.position.count*3
      g.setAttribute('growth',new T.Uint8BufferAttribute(this.growth,3,true))
    }
    if(this.inset.length||tile==='guard'||tile==='scutes'){
      // One normalized byte per vertex. Unmarked parts see the open sky.
      this.inset.length=g.attributes.position.count
      g.setAttribute('inset',new T.Uint8BufferAttribute(this.inset,1,true))
    }
    g.setIndex(this.idx)
    g.computeVertexNormals()
    const normals=g.attributes.normal
    for(const [a,b] of this.welds){
      _dir.fromBufferAttribute(normals,a).add(_x.fromBufferAttribute(normals,b)).normalize()
      normals.setXYZ(a,_dir.x,_dir.y,_dir.z)
      normals.setXYZ(b,_dir.x,_dir.y,_dir.z)
    }
    // If a grid converges to a pole, its first or last corner can be in
    // only one zero-area triangle. Share the adjacent corner's normal.
    for(let j=0;j<normals.count;j++){
      const n=normals.array,k=j*3
      if(n[k]||n[k+1]||n[k+2])continue
      const near=j&&n[k-3]**2+n[k-2]**2+n[k-1]**2>.5?j-1:j+1
      if(near<normals.count)normals.copyAt(j,normals,near)
      else normals.setXYZ(j,0,1,0)
    }
    if(rig) {
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weights,4))
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4))
    }
    const mesh=rig?new T.SkinnedMesh(g,material):new T.Mesh(g,material)
    if(rig){
      mesh.bind(rig.skeleton,new T.Matrix4())
      // Bounds cover both the furled and outstretched poses.
      mesh.boundingSphere=new T.Sphere(V(0,2,0),14)
    }
    mesh.name=this.name
    mesh.castShadow=true
    mesh.receiveShadow=true
    return mesh
  }
}
export class Workshop {
  constructor(parent,materials,rig=null) {
    this.parent=parent
    this.materials=materials
    this.rig=rig
    this.batch=new Map()
  }
  surface(finish) {
    if(!this.batch.has(finish))this.batch.set(finish,new Surface(this.parent.name+' / '+finish,!!this.rig))
    return this.batch.get(finish)
  }
  finish() {
    for(const [key,surf] of this.batch){
      const m=this.materials[key]
      if(!m)throw Error('Unknown finish '+key)
      this.parent.add(surf.build(m,this.rig))
    }
    this.batch.clear()
  }
  // Rounded volume with an optional axis frame and embedded colour variation.
  oval(key,centre,radii,c,w=null,q=null,n=12,m=8) {
    const s=this.surface(key),o=asV(centre)
    s.grid(n,m,(u,v)=>{
      const a=TAU*u,b=Math.PI*(v-.5)
      const p=V(Math.cos(a)*Math.cos(b)*radii[0],Math.sin(b)*radii[1],Math.sin(a)*Math.cos(b)*radii[2])
      if(q)p.applyQuaternion(q)
      s.vert(p.add(o),typeof c==='function'?c(u,v):c,u,v,w)
    },true,true)
  }
  // A free sweep through arbitrary points. The transported frame keeps the
  // fluting on curved horns stable around the bend.
  tube(key,points,radii,c,w=null,n=8,options={}) {
    const s=this.surface(key),ps=points.map(asV)
    const ax=V(),by=V(),tangent=V()
    let length=0
    const verts=ps.length-1,offset=s.positions.length/3
    s.grid(n,verts,(u,v,i,j)=>{
      const p=ps[j],a=TAU*u
      if(i===0){
        tangent.subVectors(ps[Math.min(verts,j+1)],ps[Math.max(0,j-1)]).normalize()
        if(j===0){
          const normal=options.up || (Math.abs(tangent.y)>.95?Z:Y)
          ax.crossVectors(normal,tangent).normalize()
        }else{
          length+=p.distanceTo(ps[j-1])
          ax.addScaledVector(tangent,-ax.dot(tangent)).normalize()
        }
        by.crossVectors(tangent,ax)
      }
      const r=typeof radii==='number'?radii:radii[j]
      const k=options.ridge?options.ridge(a,v,j):1
      const point=p.clone().addScaledVector(ax,Math.cos(a)*k*r).addScaledVector(by,Math.sin(a)*k*r*(options.flat??1))
      s.vert(point,typeof c==='function'?c(u,v,j):c,u*(options.wrap??1),length*(options.repeat??1),typeof w==='function'?w(j,v):w)
    },false,true)
    if(ps[0].distanceToSquared(ps[verts])>1e-8){
      for(const j of [0,verts]){
        const radius=typeof radii==='number'?radii:radii[j]
        if(radius<.003)continue
        const v=j/verts, start=offset+j*(n+1)
        const p=ps[j].clone().lerp(ps[j===0?1:verts-1],-.045)
        const cap=s.vert(p,typeof c==='function'?c(.5,v,j):c,.5,v,typeof w==='function'?w(j,v):w)
        for(let i=0;i<n;i++){
          if(j===0)s.idx.push(cap,start+i+1,start+i)
          else s.idx.push(cap,start+i,start+i+1)
        }
      }
    }
  }
  band(key,centre,x,y,r,c,w=null,n=22,arc=TAU,from=0,sections=6){
    const o=asV(centre),a=asV(x),b=asV(y)
    const ps=Array.from({length:n+1},(_,i)=>{
      const t=from+arc*i/n
      return o.clone().addScaledVector(a,Math.cos(t)).addScaledVector(b,Math.sin(t))
    })
    this.tube(key,ps,r,c,w,sections)
  }
  // Lay relief directly on the triangulated skin. Each corner inherits the
  // joints at its own latitude, so the edge follows a bending neck or elbow.
  scaledSkin(bones,sides,steps,ring,last=bones.length-1) {
    const skin=this.surface('skin'),s=this.surface('plates')
    const stride=sides+1,start=skin.positions.length/3,rows=steps*last
    skin.grid(sides,rows,ring,false,true)
    const p=V(),b=V(),c=V(),q=Q()
    function vertex(a,t,h,tint,u,v,shade=0) {
      const x=(a/TAU-Math.floor(a/TAU))*sides,y=clamp(t,0,last)*steps
      const i=Math.min(sides-1,Math.floor(x)),j=Math.min(rows-1,Math.floor(y))
      let du=x-i,dv=y-j,at=start+i+j*stride,d=1
      if(du+dv>1){at+=stride+1;d=-1;du=1-du;dv=1-dv}
      p.fromArray(skin.positions,at*3)
      b.fromArray(skin.positions,(at+d)*3).sub(p)
      c.fromArray(skin.positions,(at+stride*d)*3).sub(p)
      p.addScaledVector(b,du).addScaledVector(c,dv)
      const k=Math.min(last-1,Math.floor(y/steps)),w=between(bones[k],bones[k+1],y/steps-k)
      q.copy(w[0].quaternion).slerp(w[1].quaternion,w[2])
      p.add(b.set(h*Math.cos(a),h*Math.sin(a),0).applyQuaternion(q))
      if(skin.inset.length){
        const crease=(skin.inset[at]||0)*(1-du-dv)+(skin.inset[at+d]||0)*du+(skin.inset[at+d*stride]||0)*dv
        shade+=(1-shade)*crease/255
      }
      return s.vert(p,tint,u,v,w,shade)
    }
    // Low inset root, offset keel, narrow lifted tip and buried perimeter.
    // Normals go around the bevel without averaging in a reversed bottom cap.
    function scute(angle,t,width,length,lift,tint,sweep=0) {
      const offset=s.positions.length/3
      const lean=Math.cos(119*angle+57*t),fleck=Math.sin(17*angle+219*t)
      for(const [x,y,h,shade] of [
        [-.3,-.56,-.53,.21],[.32,-.57,-.56,.22],[.5,-.17,-.37,.29],
        [.44,.21,-.31,.32],[.19,.47,-.41,.36],[0,.61,-.52,.27],
        [-.2,.46,-.43,.33],[-.45,.19,-.29,.34],[-.5,-.19,-.43,.29],
        [0,-.31,.24,.69],[.319,-.09,.47,.92],[.277,.18,.644,1.22],
        [.024*lean,.46+.047*fleck,.56,1.22],[-.286,.17,.616,1.08],
        [-.308,-.087,.41,.84],[.053*fleck,.124,1.12,1.43]
      ]){
        const i=vertex(angle+(x+(sweep+.09*lean)*y)*width,t+(y+.073*fleck*x)*length,
          h*lift,tint.clone().multiplyScalar(shade),x*.56+lean*.68,y*.62+fleck*.57,smooth(.55,-.18,h))
        s.grown(i,x+.5,y*.81+.482,.5+.31*lean+.18*fleck)
      }
      for(const i of [
        0,1,9,1,2,10,1,10,9,2,3,11,2,11,10,3,4,11,4,12,11,4,5,12,
        5,6,12,6,13,12,6,7,13,7,8,14,7,14,13,8,0,14,0,9,14,
        9,10,15,10,11,15,11,12,15,12,13,15,13,14,15,14,9,15
      ])s.idx.push(offset+i)
    }
    return {vertex,scute}
  }
  // Overlapping raised leaf with a central keel, inset at its base.
  plate(key,centre,normal,along,width,length,lift,c,w=null,tip=null) {
    const o=asV(centre),s=this.surface(key)
    const side=V().crossVectors(along,normal).normalize()
    const long=V().crossVectors(normal,side).normalize()
    const base=colour(0xffffff).copy(c.isColor?c:colour(c))
    const verts=[]
    const scatter=Math.sin(o.x*317.21+o.y*128.31+o.z*68.35)
    const wobble=Math.cos(o.x*98.1+o.y*213.7+o.z*81.1)
    for(const [a,b,h,tint] of [
      [-.29,-.43,-.41,.61],[.285,-.45,-.43,.63],[.49,-.13,.02,.83],
      [.37,.27,.18,.94],[.046*wobble,.54+.08*scatter,.29,1.09],[-.36,.23+.04*wobble,.15,.91],[-.48,-.07,.03,.8],
      [0,-.24,.71,.97],[.032*scatter,.19,1,1.06],[-.267,-.02,.72,.91],[.263,.032,.78,1.06],
      [-.195,.357,.59,1.06],[.203,.37,.53,1.083]
    ]){
      const p=o.clone().addScaledVector(side,width*(a+.095*scatter*b)).addScaledVector(long,(b+.089*wobble*a)*length).addScaledVector(normal,h*lift)
      const index=s.vert(p,tip&&b>.5?tip:base.clone().multiplyScalar(tint),a*.79+.56*scatter,b*.84+.53*wobble,w,.52*smooth(.34,-.34,h))
      if(key==='plates')s.grown(index,.5+a,.438+.87*b,.5+.29*scatter+.198*wobble)
      verts.push(index)
    }
    for(const index of [0,1,7,1,2,10,1,10,7,2,3,10,3,12,10,12,8,10,12,4,8,8,4,11,11,5,9,11,9,8,6,0,9,5,6,9,0,7,9,9,7,8,7,10,8])s.idx.push(verts[index])
    if(length>.08){
      // Bevel the trailing perimeter into the skin, instead of leaving
      // infinitely thin lifted edges in a silhouetted profile.
      const sink=s.vert(o.clone().addScaledVector(normal,-lift*.85),base.clone().multiplyScalar(.36),.5,.5,w)
      for(const [l,r] of [[2,3],[3,12],[12,4],[4,11],[11,5],[5,6]])s.idx.push(verts[r],verts[l],sink)
    }
  }
}
