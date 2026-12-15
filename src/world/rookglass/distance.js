import * as THREE from 'three'

// Dense tracery is subpixel on the far side of the lake. Repack the structural
// batches once, retain the long edges, then draw a shorter index range past 900 m.
// The close model remains intact and casts its own shadows on the terrace.
const stride=11
function compact(items) {
  const cap=items.reduce((a,g)=>a+g.index.count,0)
  const all=items.reduce((a,g)=>a+g.getAttribute('position').count,0)
  const first=new Uint32Array(cap),second=new Uint32Array(cap)
  const vertices=new Float32Array(all*stride)
  let n=0,p=0,q=0
  for(const g of items){
    const index=g.index.array,v=g.getAttribute('position').data.array
    const remap=new Int32Array(v.length/stride).fill(-1)
    function vertex(i){
      if(remap[i]>=0)return remap[i]
      const dest=n*stride,src=i*stride
      for(let k=0;k<stride;k++)vertices[dest+k]=v[src+k]
      return remap[i]=n++
    }
    for(let i=0;i<index.length;i+=3){
      const a=index[i]*stride,b=index[i+1]*stride,c=index[i+2]*stride
      const ax=v[b]-v[a],ay=v[b+1]-v[a+1],az=v[b+2]-v[a+2]
      const bx=v[c]-v[a],by=v[c+1]-v[a+1],bz=v[c+2]-v[a+2]
      const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
      const area=nx*nx+ny*ny+nz*nz
      if(area<.0119)continue
      const ia=vertex(index[i]),ib=vertex(index[i+1]),ic=vertex(index[i+2])
      if(area>.54) {
        first[p++]=ia;first[p++]=ib;first[p++]=ic
      } else {
        second[q++]=ia;second[q++]=ib;second[q++]=ic
      }
    }
  }
  if(!n)return null
  const compact=new THREE.BufferGeometry()
  const buf=new THREE.InterleavedBuffer(vertices.slice(0,n*stride),stride)
  for(const [key,count,off] of [['position',3,0],['normal',3,3],['uv',2,6],['color',3,8]])compact.setAttribute(key,new THREE.InterleavedBufferAttribute(buf,count,off))
  first.set(second.subarray(0,q),p)
  const Index=n<=65535?Uint16Array:Uint32Array
  compact.setIndex(new THREE.BufferAttribute(new Index(first.subarray(0,p+q)),1))
  compact.userData.horizonCount=p
  compact.computeBoundingSphere()
  return compact
}

export function distanceModel(root){
  const structural=root.children.filter(g=>g.userData.range===Infinity)
  const details=root.children.filter(g=>Number.isFinite(g.userData.range))
  const far=new THREE.Group()
  far.name='Rookglass • distant masonry'
  const batches=new Map()
  for(const g of structural)for(const mesh of g.children){
    if(!mesh.isMesh||mesh.material.transparent&&mesh.material.name!=='Rookglass / glass')continue
    if(!batches.has(mesh.material))batches.set(mesh.material,[])
    batches.get(mesh.material).push(mesh.geometry)
  }
  for(const [material,items] of batches){
    const geometry=compact(items)
    if(!geometry)continue
    const mesh=new THREE.Mesh(geometry,material)
    mesh.userData.lowDetail=true
    mesh.name='At distance / '+material.name
    mesh.receiveShadow=true
    far.add(mesh)
  }
  far.visible=false
  root.add(far)
  const hallOrigin=new THREE.Vector3(0,4,41)
  const centre=new THREE.Vector3(11,36,37)
  const directions=new THREE.Vector3()
  const behindPortal=new Set(structural.filter(group=>/^(Upper ward|Turrets|Belfry|Curtain|Marches|Old ward)/.test(group.name)))
  const interior=new Set(details.filter(group=>/^(Hall |The family)/.test(group.name)))
  return (pos,frame,room,camera)=>{
    const q=frame.quality==='balanced'?.86:1
    const d=pos.distanceTo(centre)
    far.visible=d>456*q
    // The terrace reflection uses these batches up close too.
    for(const mesh of far.children){
      const g=mesh.geometry
      g.setDrawRange(0,d>936*q?g.userData.horizonCount:g.index.count)
    }
    const inside=Math.abs(pos.x)<11.24&&pos.z>28.2&&pos.z<54.96&&pos.y>0&&pos.y<21
    const inFront=pos.z<28.2&&Math.abs(pos.x)<Math.max(11.53,5.1+(26-pos.z)*.54)&&pos.y<14+Math.max(0,26-pos.z)*.423&&pos.y>-.48
    const dir=camera.getWorldDirection?.(directions)
    const interiorFacing=inside&&(!dir||dir.z>.171)
    const hallVisible=inside||(inFront&&(!dir||dir.z>-.47||pos.z>21))
    for(const g of structural)g.visible=!far.visible&&!(interiorFacing&&behindPortal.has(g))
    for(const g of details) {
      const {range,sphere}=g.userData
      g.visible=!far.visible&&(!interior.has(g)||hallVisible)&&sphere.distanceToPoint(pos)<range*q
    }
    room.hall.visible=hallVisible&&pos.distanceToSquared(hallOrigin)<64**2
    if(room.hall.visible)room.furniture?.update(camera,pos)
    room.near.visible=!interiorFacing&&pos.x**2+pos.y**2+(pos.z-3)**2<84**2
  }
}

// Furniture is visible from the terrace only where the view passes through
// the open north door. When a chair and a cabinet share an instanced batch,
// keep the cut per placement and upload matrices only if membership changed.
export function gallerySightline(root) {
  const view=new THREE.Frustum(),clip=new THREE.Matrix4()
  const transform=new THREE.Matrix4().makeTranslation(...root.position.toArray())
  const m=new THREE.Matrix4(),entries=[]
  function include(mesh){
    const g=mesh.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    const boxes=[]
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m)
      boxes.push(g.boundingBox.clone().applyMatrix4(m).expandByScalar(.182))
    }
    const src=mesh.instanceMatrix.array.slice()
    entries.push({mesh,boxes,src,last:boxes.map((_,i)=>i)})
  }
  function visible(box,cam){
    if(!view.intersectsBox(box))return false
    // Check both faces of the two-metre arch. Project the conservative
    // extents onto each, retaining the full rectangular spring and crown.
    if(cam.z>20.2||box.min.z<26.71)return true
    for(const plane of [24.4,26.39]){
      const a=(plane-cam.z)/(box.min.z-cam.z)
      const b=(plane-cam.z)/(box.max.z-cam.z)
      const x0=box.min.x-cam.x,x1=box.max.x-cam.x
      if(cam.x+Math.min(x0*a,x0*b)>4.22||cam.x+Math.max(x1*a,x1*b)<-4.22)return false
      const y0=box.min.y-cam.y,y1=box.max.y-cam.y
      if(cam.y+Math.min(y0*a,y0*b)>12.65||cam.y+Math.max(y1*a,y1*b)<-.18)return false
    }
    return true
  }
  function update(camera,pos){
    if(!entries.length||!camera.isPerspectiveCamera)return
    const keep=pos.z>16.15
    if(!keep){
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(transform)
      view.setFromProjectionMatrix(clip)
    }
    for(const {mesh,boxes,src,last} of entries){
      let n=0,dirty=false
      for(let i=0;i<boxes.length;i++){
        if(!keep&&!visible(boxes[i],pos))continue
        if(last[n]!==i){
          mesh.instanceMatrix.array.set(src.subarray(16*i,16*i+16),16*n)
          last[n]=i
          dirty=true
        }
        n++
      }
      if(dirty)mesh.instanceMatrix.needsUpdate=true
      mesh.visible=n>0
      mesh.count=n
    }
  }
  return {include,update}
}
