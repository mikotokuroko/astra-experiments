import * as THREE from 'three'
import { unpackBand } from './walls.js'
import { patch, smooth, clamp, mix, hash2 } from './geography.js'

const repeat=x=>Math.abs(x-2*Math.floor(x*.5)-1)-.5

// Joint patterns follow tilted bands rather than the world horizon. Two
// independent surveys supply the small, broken lips and larger rock folds.
function joints(u,y,seed) {
  const a=u+.157*y+19*patch(.015*u,seed+.012*y)
  const b=y-.09*u+9*patch(.017*u+seed,.031*y)
  const r=a/21+seed,m=b/37
  const ix=Math.floor(r),iz=Math.floor(m)
  let closest=100,next=100,strength=0
  for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++) {
    const x=i+.92*hash2(i,j)-r,z=j+.96*hash2(j+33,i)-m
    const d=Math.sqrt(x*x+z*z)
    if(d<closest) {
      next=closest
      closest=d
      strength=hash2(i+46,j+193)
    }else next=Math.min(next,d)
  }
  const crevice=smooth(.005,.21,next-closest)
  const plates=(.88+strength*4.61)*crevice-1.9*(1-crevice)
  return {a,b,r,m,strength,crevice,plates}
}

function joint(u,y,seed,faceA,faceB) {
  const {a,b,r,m,strength,crevice,plates}=joints(u,y,seed)
  const fault=smooth(.23,.76,patch(r*.32,m*.61))
  const slip=fracture(b/8.9+.061*patch(a*.27,b*.12))
  const small=faceA(repeat(a/26),repeat(b/10.7))
  const large=faceB(repeat(a/51+2.18),repeat(b/46))
  const notch=.78*slip+small*6.7+large*11.6
  const ledges=1.7+fault*6.53+plates+notch
  const light=.48+.31*crevice+.15*strength+.12*slip+.48*small+.37*large
  return [ledges,clamp(light,.28,1.13)]
}
function fracture(t) {
  const x=t-Math.floor(t)
  return smooth(0,.19,x)*(1-smooth(.53,.97,x))-.34
}

// Return each cut rim into the slope. A pair of submerged end points can
// still bridge a cleft. The ground between two points is piecewise planar,
// so its minimum clearance occurs at a grid line or a triangle diagonal.
function rim(profile,shape,height,seams) {
  const {nx:dx,nz:dz}=profile
  const p=Array.from(shape.positions),ao=Array.from(shape.ambient)
  const behind=new Int32Array(ao.length).fill(-1)
  function add(x,y,z,light) {
    const index=ao.length
    p.push(x,y,z)
    ao.push(light)
    return index
  }
  function root(i) {
    if(behind[i]>=0)return behind[i]
    const x=p[3*i],y=p[3*i+1],z=p[3*i+2]
    if(y<height(x,z)-.48)return behind[i]=i
    let d=0,h=0
    do {
      d+=1.5
      h=height(x-d*dx,z-d*dz)
    } while(d<24&&h<y+1.35-.25*d)
    return behind[i]=add(x-d*dx,Math.min(y-.25*d,h-1.8),z-d*dz,ao[i]*.81)
  }
  function fan(t,front,a,b){
    const x=p[3*a],y=p[3*a+1],z=p[3*a+2]
    const u=p[3*b]-x,v=p[3*b+1]-y,w=p[3*b+2]-z
    let gap=-.31,at=-1
    function cut(s,d){
      const stop=Math.max(s,s+d)
      for(let q=3*Math.ceil(Math.min(s,s+d)/3);q<stop;q+=3) {
        const f=(q-s)/d
        if(f<.00001||f>.99999)continue
        const e=y+f*v-height(x+f*u,z+f*w)
        if(e>gap){gap=e;at=f}
      }
    }
    cut(x,u);cut(z,w);cut(x+z,u+w)
    if(at<0){
      seams?.push(x,z,x+u,z+w)
      if(front!==a&&front!==b)t.push(front,a,b)
      return
    }
    const middle=add(x+at*u,y+at*v-gap-1.28,z+at*w,mix(ao[a],ao[b],at))
    fan(t,front,a,middle)
    fan(t,front,middle,b)
  }
  function join(t,a,b){
    const innerA=root(a),innerB=root(b)
    if(innerA!==a)t.push(b,a,innerA)
    fan(t,b,innerA,innerB)
  }
  return {join,p,ao}
}

function indices(nx,ny,stride,mask,join) {
  const tris=[]
  for(let j=0;j<ny;j+=stride)for(let i=0;i<nx;i+=stride){
    const a=i+j*(nx+1),b=a+stride,c=a+stride*(nx+1),d=c+stride
    if(!(mask[a]&stride))continue
    if(((i+j)/stride)%2===0)tris.push(a,b,c,b,d,c)
    else tris.push(a,b,d,a,d,c)
    const row=stride*(nx+1)
    if(j===0||!(mask[a-row]&stride))join(tris,a,b)
    if(i+stride===nx||!(mask[b]&stride))join(tris,b,d)
    if(j+stride===ny||!(mask[c]&stride))join(tris,d,c)
    if(i===0||!(mask[a-stride]&stride))join(tris,c,a)
  }
  return new THREE.Uint16BufferAttribute(tris,1)
}

function section(profile,height,nx,ny){
  const {x,z,nx:dx,nz:dz,width,low,high,reach,depth,grain}=profile
  const tx=dz,tz=-dx
  const count=(nx+1)*(ny+1)
  const profileD=new Float32Array(count)
  const visibility=new Float32Array(count)
  const summits=new Float32Array(nx+1)
  const sampled=new Float32Array(Math.ceil(reach+depth)+1)
  // Invert the local height field to get a continuous cliff in vertical
  // coordinates. Along steep faces this yields far better density than a
  // horizontal lattice. The curtain always terminates inside the substrate.
  for(let i=0;i<=nx;i++) {
    const u=(i/nx-.5)*width
    const X=x+tx*u,Z=z+tz*u
    let peak=-1e5
    for(let q=0;q<sampled.length;q++){
      const dist=reach-q
      peak=Math.max(peak,height(X+dx*dist,Z+dz*dist))
      sampled[q]=peak
    }
    summits[i]=peak
    let sample=1
    for(let j=0;j<=ny;j++) {
      const k=i+j*(nx+1)
      const y=mix(low,high,j/ny)
      while(sample<sampled.length-1&&sampled[sample]<Math.min(y,peak-.01))sample++
      const prev=sampled[sample-1],curr=sampled[sample]
      const dist=reach-sample+1-clamp((y-prev)/Math.max(.01,curr-prev))
      const power=smooth(0,Math.min(12,.4*width),halfWidth(width,u))
      const cutoff=smooth(0,9,peak-y)*smooth(0,7,y-sampled[0])*smooth(0,9,y-low)*(1-smooth(high-13,high,y))
      const grade=smooth(.29,1.27,(sampled[Math.min(sampled.length-1,sample+5)]-sampled[Math.max(0,sample-5)])*.1)
      profileD[k]=dist
      visibility[k]=cutoff*power*grade*(profile.gate?profile.gate(u,y):1)
      if(profile.crown) {
        // The terrace is founded on a single continuous rock shoulder.
        // Roll the crest back beneath the masonry along a shallow arc
        // before the height field starts to flatten out under the keep.
        const head=smooth(122,168,y)*(1-smooth(42,76,Math.abs(X-4)))
        const lip=560+.207*Math.abs(X)+.19*(y-135)+.033*Math.max(0,y-171)**2
          +.021*Math.max(0,y-182)**2+5.5*(patch(X*.036,32+y*.045)-.5)
        // Emerge just above the eroded bench between the two piers.
        const toe=(1-smooth(8,27,Math.abs(X-2)))*smooth(183,197,y)*(1-smooth(199,207,y))
        profileD[k]=mix(dist,z-lip+toe*(3.49+2.56*patch(.079*X,.109*y)),head)
        visibility[k]=mix(visibility[k],smooth(.7,14,high-y),head)
      }
    }
  }

  // A rock face inverted from a height field cannot bridge a gap between
  // two unconnected shoulders. Retract the lip on each side, then stop
  // emitting below-ground triangles there, including coarser LOD spans.
  for(let k=0;k<count;k++) {
    const a=profileD[k]
    const left=k%(nx+1)===0?0:Math.abs(a-profileD[k-1])
    const right=k%(nx+1)===nx?0:Math.abs(a-profileD[k+1])
    const rise=k<=nx?0:Math.abs(a-profileD[k-nx-1])
    const fall=k>=count-1-nx?0:Math.abs(a-profileD[k+nx+1])
    visibility[k]*=1-smooth(3.04,5.66,Math.max(left,right,rise,fall)/grain)
  }
  return {profileD,visibility,summits}
}

function sculpt(profile,surveys,height,nx,ny){
  const {x,z,nx:dx,nz:dz,width,low,high,grain,seed,scale=1}=profile
  const tx=dz,tz=-dx
  const count=(nx+1)*(ny+1)
  const positions=new Float32Array(count*3)
  const ambient=new Float32Array(count)
  const {profileD,visibility,summits}=section(profile,height,nx,ny)
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const k=i+j*(nx+1)
    const u=(i/nx-.5)*width,y=mix(low,high,j/ny)
    const [lift,ao]=profile.crown?[0,.9]:joint(u+seed*37,y,seed,surveys[0],surveys[1])
    const weight=visibility[k]
    let base=profileD[k]
    if(i>0&&i<nx&&j>0&&j<ny) {
      const estimate=.25*(profileD[k-1]+profileD[k+1]+profileD[k-nx-1]+profileD[k+nx+1])
      base+=clamp(estimate-base,-2.1,2.1)*.58
    }
    const d=base+mix(-4.1,lift*scale,weight)
    positions[3*k]=x+tx*u+dx*d
    positions[3*k+2]=z+tz*u+dz*d
    const buried=height(positions[3*k],positions[3*k+2])-3.2
    positions[3*k+1]=mix(Math.min(clamp(buried,y-4.8,y),summits[i]-3),y,smooth(.04,.33,weight))
    ambient[k]=ao
  }
  const mask=new Uint8Array(count)
  for(const stride of [1,2,4])for(let j=0;j<ny;j+=stride)for(let i=0;i<nx;i+=stride){
    const a=i+j*(nx+1),b=a+stride,c=a+stride*(nx+1),d=c+stride
    if(Math.max(visibility[a],visibility[b],visibility[c],visibility[d])<.015)continue
    const span=Math.max(profileD[a],profileD[b],profileD[c],profileD[d])-Math.min(profileD[a],profileD[b],profileD[c],profileD[d])
    if(span<=grain*stride*3.8+1.4)mask[a]|=stride
  }
  if(profile.crown)weatherCrown(profile,positions,ambient,visibility,surveys,nx,ny)
  return {positions,ambient,mask}
}

// The rock under Rookglass is a single sill swept by runoff. Keep the
// scanned ledges, bounds and seam weights from the reusable wall bake, but
// exchange the block joints for raked buttresses and broken bedding here.
function weatherCrown(profile,positions,ambient,visibility,surveys,nx,ny) {
  const {low,high,scale}=profile
  const base=positions.slice()
  const stride=nx+1
  // Filter the inverted elevation survey before carving. On a near-vertical
  // face, a small change of aspect otherwise projects a whole grid cell.
  function shoulder(i,j,k) {
    let d=0,n=0
    for(let v=-8;v<=8;v+=2)for(let u=-6;u<=6;u+=2){
      if(i+u<0||j+v<0||i+u>nx||j+v>ny)continue
      const q=k+u+v*stride
      const z=base[q*3+2]-base[k*3+2]
      const w=(1-Math.abs(v)*.103)*(1-Math.abs(u)*.134)*(1-smooth(10,28,Math.abs(z)))*visibility[q]
      d+=z*w;n+=w
    }
    return d/Math.max(1,n)
  }
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const k=i+j*(nx+1)
    if(visibility[k]<.001)continue
    const y=mix(low,high,j/ny),x=positions[k*3]
    const bed=y+.294*x+9*patch(.023*x,.031*y)+.07*x*Math.sin(.015*y)
    const tilt=x+.156*y-.00145*(y-94)**2+12*patch(.027*x,.016*y)+.0012*x*x
    const outcrop=smooth(.143,.852,patch(.026*tilt+.0082*bed,bed*.017))
    const slip=patch(.022*tilt-.005*bed,.094*bed)
    const chip=patch(.131*tilt,.204*bed)
    // Three oblique faults break the upper ledges at different heights.
    const f=tilt+3.45*slip+chip
    const groove=Math.min(Math.abs(f+41-.33*y)*.86,Math.abs(f-41+.17*y),Math.abs(f-70-.18*y)*.7)
    const exposure=patch(.018*x,.018*y)
    const cut=(1-smooth(.12,6.8,groove))*(.07+.86*smooth(.19,.77,exposure))
    const tongue=patch(.067*tilt,.017*bed)
    const strata=surveys[0](repeat((tilt+4.6*slip)/19.24),repeat((bed+2.5*chip)/18.7))
    const domes=surveys[1](repeat((tilt-.21*bed+3.4*chip)/49.58),repeat((bed+4.36*slip)/37.32))
    const depth=3.97+3.11*outcrop-3.19*cut+2.19*(slip-.5)
      +1.42*(chip-.5)+2.93*(tongue-.39)+7.96*strata+11.2*domes
    // A slipped bed of the easterly shoulder and its weathered toe run out
    // into the gorge. These are part of the same surface, so the landing
    // envelope, planting map and mirrored silhouette use exactly this fold.
    const seam=patch(.028*x+.0017*y,.023*y-.009*x)
    const u=x+Math.sin(.039*y)*6.8+.126*(y-89)+13.82*(seam-.5)+2.84*(chip-.5)
    const v=y+4.1*(tongue-.5)+2.1*(patch(.31*x,.47*y)-.5)
    const east=smooth(16,48,u)*(1-smooth(81,116,u))*smooth(14,31,x)
    const west=smooth(-113,-73,u)*(1-smooth(-55,-15,u))*(1-smooth(-42,-21,x))
    const cove=1-smooth(.09,8.42,Math.abs(u-39-.096*y+Math.sin(y*.062)*3.54))
    const crest=153-.388*(x-24)+9.78*(seam-.5)+4*Math.sin(x*.198)
    const bench=1-smooth(crest-3.48,crest+2.16,v)
    const terrace=1-smooth(crest-63.4,crest-55.6,v)
    const split=smooth(-.71,8.27,Math.abs(u-67.5-.186*y))
    const wall=east*(4.6+bench*(19.15+4.41*slip)+terrace*(12.77+2.48*outcrop))
      *(.77+.23*split)*(.53+.47*smooth(-11,64,v))*(1-smooth(155,185,v))
    const brow=97+.53*(x+71)+6*(chip-.5)+15.41*(seam-.5)
    const fold=west*((1-smooth(brow-1,brow+5,v))*(13.8+4.22*seam)
      +(1-smooth(148-.21*x,157-.21*x,v))*(4.9+4.4*chip)
      +14.1*(1-smooth(26,35,v)))
    const talus=(1-smooth(.05,27,v-8*seam-6*slip))*smooth(12,41,Math.abs(x))*(9.83+4.72*tongue)
    const rift=east*cove*smooth(18,32,y)*(1-smooth(142,182,y))
    const spur=wall+fold+talus-rift*(2.49+wall*.329)
    const curve=shoulder(i,j,k)
    positions[k*3+2]+=visibility[k]*(.88*curve-scale*depth-spur)
    const shade=.19*rift+.084*east*(1-split)+.147*cut
    ambient[k]=clamp(.726+.115*outcrop+.106*slip+.13*tongue+.87*strata+.51*domes-shade,.32,1.09)
  }
}

export function cliffBand(profile,surveys,height,material,stamp,root,bands,capture,silhouette,seams){
  const {nx:dx,nz:dz,width,low,high,grain}=profile
  const nx=Math.ceil(width/grain/4)*4,ny=Math.ceil((high-low)/grain/4)*4
  const shape=unpackBand(bands,profile,nx,ny)??sculpt(profile,surveys,height,nx,ny)
  if(capture)capture(profile,nx,ny,shape)
  const {join,p,ao}=rim(profile,shape,height,seams)
  const levels=[1,2,4].map(q=>indices(nx,ny,q,shape.mask,join))
  const positions=Float32Array.from(p),ambient=Float32Array.from(ao)
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.BufferAttribute(positions,3))
  geo.setAttribute('chasm',new THREE.BufferAttribute(ambient,1))
  geo.setIndex(levels[0])
  geo.computeVertexNormals()
  // Coarse triangles may still address vertices whose entire immediate
  // neighbourhood was trimmed. Supply a continuous fallback normal on
  // those vertices for GPU normalization.
  const normal=geo.attributes.normal
  for(let i=0;i<normal.count;i++){
    const x=normal.getX(i),y=normal.getY(i),z=normal.getZ(i)
    if(x*x+y*y+z*z<.5)normal.setXYZ(i,dx,.16,dz)
  }
  silhouette?.push({geo,index:levels[2].array})
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  const mesh=new THREE.Mesh(geo,material)
  mesh.name=profile.name
  mesh.receiveShadow=true
  mesh.matrixAutoUpdate=false
  root.add(mesh)
  stamp(geo,mesh.matrix,levels)
  return frame=>{
    const d=geo.boundingBox.distanceToPoint(frame.camera.position)
    const relative=frame.quality==='high'?d:d*1.43
    mesh.visible=d<2340
    const level=relative<446?0:relative<972?1:2
    geo.setIndex(levels[level])
    mesh.castShadow=profile.name==='The basalt crown'&&relative<320
  }
}

// A separate, continuous stone sill around both wooded islands. Its
// raked beds crop out through the banks, then dip under the lake. Leave
// the wooded tops of the surveyed hills undisturbed.
export function islandShelves(height,surveys,material,stamp,root,silhouette) {
  const vertices=[],light=[],tri=[]
  for(const [cx,cz,rx,rz,crest] of [[-144,-516,29,20,16],[210,-657,31,42,33]]){
    const stride=rx*2+1
    for(let j=-rz;j<=rz;j++)for(let i=-rx;i<=rx;i++) {
      const x=cx+i*3,z=cz+j*3,h=height(x,z),k=light.length
      const u=x+.34*z+.22*h+6*patch(.028*x,.027*z)
      const v=z-.42*x-.34*h
      const grit=patch(.12*u,.116*v)
      const joint=smooth(.24,.71,patch(.072*u,.046*v))
      const ridge=patch(.021*u,.033*v)
      const shelf=fracture((h+.21*x-.15*z+grit*.7)/6.1)
      const crag=surveys[1](repeat(u/36),repeat(v/18))
      const edge=crest*(.74+.48*patch(.033*v,.021*u))
      const weight=smooth(-11,-2.6,h)*(1-smooth(.13*edge,edge,h))*
        smooth(0,3,Math.min(rx-Math.abs(i),rz-Math.abs(j)))
      const toe=smooth(.39,.77,.61*ridge+.26*joint+.16*grit)
      const lift=.32+8.6*toe+1.88*shelf+grit*2.74+crag*8.7
      const y=h+mix(-1.7,Math.max(1.38,lift),weight)
      vertices.push(x,y,z)
      light.push(.68+.19*joint+.13*grit+.13*shelf)
      if(i===-rx||j===-rz)continue
      const a=k-stride-1,b=k-stride,c=k-1
      if(Math.max(vertices[3*a+1],vertices[3*b+1],vertices[3*c+1],y)<-2)continue
      if((i+j)&1)tri.push(a,c,b,b,c,k)
      else tri.push(a,c,k,a,k,b)
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geo.setAttribute('chasm',new THREE.Float32BufferAttribute(light,1))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  const mesh=new THREE.Mesh(geo,material)
  mesh.name='The drowned shelves'
  mesh.receiveShadow=true
  mesh.matrixAutoUpdate=false
  root.add(mesh)
  stamp(geo,mesh.matrix)
  silhouette.push({geo,index:geo.index.array})
}

function halfWidth(width,x){ return width*.5-Math.abs(x) }
