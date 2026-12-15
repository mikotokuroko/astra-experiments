import {readFileSync} from 'node:fs'
import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {resolveForest} from '../src/world/terrain/canopy.js'
import {buildEscarpments} from '../src/world/terrain/stone.js'
import {readBands} from '../src/world/terrain/walls.js'
import {readField} from '../src/world/terrain/geography.js'
import assert from 'node:assert/strict'
const data=readField(readFileSync('public/assets/textures/terrain/relief.bin').buffer)
data.scans=(await new GLTFLoader().parseAsync(readFileSync('public/assets/models/scans/crags.glb').buffer,'')).scene
if(!process.argv.includes('--sculpt'))data.bands=readBands(readFileSync('public/assets/textures/terrain/ledges.bin').buffer)
const root=new THREE.Group()
console.time('rocks')
const rock=buildEscarpments({materials:{rock:{},moss:{}}},data,root)
console.timeEnd('rocks')
console.time('canopy')
const planted=resolveForest(data,rock.surface,rock.anchor)
console.timeEnd('canopy')
const total=()=>root.children.reduce((s,x)=>s+(x.count||1)*x.geometry.index.count/3,0)
console.log(root.children.length,'calls',total(),'maximum tris',planted.forest.length/5,'trees')
// Project the lowest point of each loose chip onto the true ledge, before
// comparing against the conservative flight envelope. A visible gap here
// would make the smaller stones appear suspended above the moss.
const chips=root.children.find(m=>m.name.includes('Ice piers'))
const crown=root.getObjectByName('The basalt crown')
const down=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0))
const origin=new THREE.Vector3(),p=new THREE.Vector3(),matrix=new THREE.Matrix4()
rock.update({quality:'high',camera:{position:new THREE.Vector3(0,207,557)}})
let worstGap=-100
for(let i=0;i<chips.count;i++){
  const vertices=chips.geometry.attributes.position
  chips.getMatrixAt(i,matrix)
  origin.y=Infinity
  for(let j=0;j<vertices.count;j++){
    p.fromBufferAttribute(vertices,j).applyMatrix4(matrix)
    if(p.y<origin.y)origin.copy(p)
  }
  down.ray.origin.set(origin.x,235,origin.z)
  const ground=Math.max(data.height(origin.x,origin.z),down.intersectObject(crown,false)[0]?.point.y||0)
  const gap=origin.y-ground
  worstGap=Math.max(worstGap,gap)
  if(gap>.03)console.log('Scree',i,origin.toArray(),gap)
}
console.log('Scree',chips.count,'maximum gap',worstGap.toFixed(4))
assert(worstGap<.03,'Stone suspended above the castle shelf')
for(const quality of ['high','balanced']){
  for(const z of [601,12,-351,-742,1263,2396]) {
    rock.update({quality,camera:{position:new THREE.Vector3(0,75,z)}})
    for(const mesh of root.children) {
      const g=mesh.geometry
      assert.equal(g.index.count%3,0)
      const n=g.attributes.normal
      for(let i=0;i<g.index.count;i++) {
        const v=g.index.getX(i)
        if(v>=n.count||n.getX(v)**2+n.getY(v)**2+n.getZ(v)**2<.5)throw Error('Bad cliff normal '+mesh.name)
      }
    }
  }
}
for(let x=-64;x<=64;x+=2)for(let z=-35;z<=35;z+=2)assert.equal(planted.surface(x,z),0,'Bridge clearance')
for(let x=-12;x<=12;x+=2)for(let z=-700;z<=528;z+=2)assert.equal(planted.surface(x,z),0,'River clearance '+x+','+z)
for(let x=-22;x<=22;x+=2)for(let z=595;z<645;z+=2)assert.ok(planted.surface(x,z)<217,'Castle deck')
for(let x=-19;x<=19;x+=2)for(let z=-765;z<-715;z+=2)assert.ok(planted.surface(x,z)<8,'Priory deck')
for(let x=-1520;x<1520;x+=7)for(let z=-1520;z<1520;z+=7){
  const y=planted.surface(x,z)
  assert.ok(Number.isFinite(y)&&y>=data.height(x,z)&&y>=0)
  if(x*x+z*z<1550**2)assert.ok(y<961)
}
let clearance=Infinity, risks=0
for(let i=0;i<planted.forest.length;i+=5) {
  const x=planted.forest[i]/16,z=planted.forest[i+1]/16,size=planted.forest[i+2]/256
  const y=planted.bases[i/5]
  const gap=planted.surface(x,z)+3.6-(y+size)
  clearance=Math.min(clearance,gap)
  if(gap<0) {
    if(risks<5)console.log('Close crown', x,y,z,size,gap)
    risks++
  }
}
console.log('Minimum clearance',clearance,'exposed trees',risks)
assert.equal(risks,0,'Canopy clearance')
for(const extent of [1536,3072]) {
  let worst=0
  for(let i=-extent;i<=extent;i++)for(const sign of [-1,1])for(const swap of [true,false]) {
    const sample=offset=>swap?data.height(i,sign*(extent+offset)):data.height(sign*(extent+offset),i)
    worst=Math.max(worst,Math.abs(sample(.00001)-sample(0)))
  }
  assert(worst<.003,'Grid seam mismatch at '+extent+' m')
  console.log('Grid seam',extent,'maximum sampled gap',worst.toFixed(5),'m')
}
console.log('Surface and collision checks passed.')
// Every detached shore fragment must enter the surveyed bank. Test both
// detailed and distant meshes independently of the collision raster.
const foreshore=root.children.filter(m=>m.name.startsWith('Rock strata · Shore'))
let rocks=0,high=0,peak=-Infinity,drift=0,excess=0
for(const mesh of foreshore){
  const m=new THREE.Matrix4(),p=new THREE.Vector3(),center=new THREE.Vector3()
  rocks+=mesh.count
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m)
    center.setFromMatrixPosition(m)
    const clearance=data.height(center.x,center.z)-center.y
    assert.ok(clearance>0,'Rock centre above ground')
    let levels=[]
    for(const d of [0,1500]){
      rock.update({quality:'high',camera:{position:new THREE.Vector3(center.x,center.y+d,center.z)}})
      const v=mesh.geometry.attributes.position
      let sunk=Infinity,top=-Infinity
      for(let j=0;j<v.count;j++){
        p.fromBufferAttribute(v,j).applyMatrix4(m)
        const gap=p.y-data.height(p.x,p.z)
        sunk=Math.min(sunk,gap);top=Math.max(top,p.y)
        if(Math.abs(p.x)<64&&Math.abs(p.z)<35)throw Error('Stone in main passage')
        excess=Math.max(excess,p.y-rock.surface(p.x,p.z))
      }
      assert.ok(sunk<-.05,'Detached foreshore debris')
      peak=Math.max(peak,sunk)
      levels.push(top)
    }
    if(levels[0]>0)high++
    drift=Math.max(drift,Math.abs(levels[1]-levels[0]))
  }
}
assert.ok(rocks>220&&rocks<780)
assert.ok(excess<3.6,'A stone projects above the clearance allowance')
console.log('Shoreline',rocks,'stones,',high,'above water, weakest support',peak.toFixed(3),
  'm, highest above raster',excess.toFixed(3),'m, LOD change',drift.toFixed(3),'m')

// Spin the view across individual coves. Any stone whose actual bounding
// sphere reaches the view must still have its original transform and tint.
const records=foreshore.map(mesh=>{
  const full=[]
  for(let i=0;i<mesh.count;i++){
    const m=new THREE.Matrix4(),c=new THREE.Color()
    mesh.getMatrixAt(i,m);mesh.getColorAt(i,c)
    full.push({m,c})
  }
  return {mesh,full}
})
const camera=new THREE.PerspectiveCamera(58,1.6,.135,9600),view=new THREE.Frustum()
const v=new THREE.Matrix4(),sphere=new THREE.Sphere(),tint=new THREE.Color()
let visible=0,all=0,kept=0
for(let i=0;i<270;i++){
  const turn=i*.273,z=237-4.2*i
  camera.position.set(49*Math.sin(turn),39+31*Math.cos(turn*.23),z)
  camera.lookAt(camera.position.x+Math.cos(turn)*40,camera.position.y-7,z+Math.sin(turn)*40)
  camera.updateMatrixWorld()
  view.setFromProjectionMatrix(v.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  rock.update({quality:i%2?'high':'balanced',camera})
  for(const {mesh,full} of records){
    all+=full.length
    kept+=mesh.count
    const present=new Map()
    for(let k=0;k<mesh.count;k++){
      mesh.getMatrixAt(k,v)
      present.set(v.elements[12],k)
    }
    for(const {m,c} of full){
      sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(m)
      if(!view.intersectsSphere(sphere))continue
      const k=present.get(m.elements[12])
      assert.ok(mesh.visible&&k!==undefined,'Missing stone in moving view')
      mesh.getMatrixAt(k,v);mesh.getColorAt(k,tint)
      assert.ok(m.equals(v)&&c.equals(tint),'A stone changed pose or colour')
      visible++
    }
  }
}
assert.ok(kept<.51*all,'Bank compaction leaves too many hidden stones')
console.log('In view',visible,'drawn',kept,'of',all,'stones')
