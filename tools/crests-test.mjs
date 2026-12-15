// Confirm that every tile joins its neighbours and the original playable
// border. No internal one-sided edges, mismatched normals or T-junctions.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as THREE from 'three'
import {readField} from '../src/world/terrain/geography.js'
import {readCrests} from '../src/world/terrain/crests.js'
import {buildRanges} from '../src/world/terrain/ranges.js'
const read=file=>{
  const data=readFileSync(file)
  return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)
}
const field=readField(read('public/assets/textures/terrain/relief.bin'))
const file=process.argv[2]||'public/assets/textures/terrain/crests.bin'
const meshes=readCrests(read(file))
const points=new Map(),edges=new Map()
const unit=12,extent=6144,side=1025,half=512
let area=0,inner=0,outer=0,triangles=0,seams=0
const coords=k=>[(k%side-half)*unit,(Math.floor(k/side)-half)*unit]
function edge(a,b){
  const key=Math.min(a,b)*2**21+Math.max(a,b)
  const sign=a<b?1:-1
  if(edges.has(key)){
    assert.equal(edges.get(key),-sign,'Overlapping or reversed triangle')
    edges.delete(key)
  }else edges.set(key,sign)
}
for(const geom of meshes){
  const {position:p,normal:n}=geom.attributes
  const id=new Int32Array(p.count)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.max(Math.abs(x),Math.abs(z))
    assert.ok(x%unit===0&&z%unit===0&&r>=1536&&r<=extent)
    const key=x/unit+half+(z/unit+half)*side
    id[i]=key
    const pos=[y,n.getX(i),n.getY(i),n.getZ(i)]
    if(points.has(key)){
      seams++
      assert.deepEqual(points.get(key),pos)
    }else points.set(key,pos)
    assert.ok(Math.abs(1-Math.hypot(pos[1],pos[2],pos[3]))<.012&&pos[2]>0)
    if(r===1536)assert.ok(Math.abs(y-field.height(x,z))<.07)
  }
  const index=geom.index.array
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    const dx=p.getX(b)-p.getX(a),dz=p.getZ(b)-p.getZ(a)
    const twice=dz*(p.getX(c)-p.getX(a))-dx*(p.getZ(c)-p.getZ(a))
    assert.ok(twice>0)
    area+=twice*.5;triangles++
    edge(id[a],id[b]);edge(id[b],id[c]);edge(id[c],id[a])
  }
}
for(const key of edges.keys()){
  const [x,z]=coords(Math.floor(key/2**21)),[a,b]=coords(key%2**21)
  const r=x===a?Math.abs(x):z===b?Math.abs(z):0
  if(r===1536){
    assert.equal(Math.abs(x-a)+Math.abs(z-b),unit)
    inner++
  }else{
    assert.equal(r,extent,'Crack along '+[x,z,a,b])
    outer++
  }
}
assert.equal(inner,1024)
assert.equal(area,4*(extent**2-1536**2))
console.log({area,inner,outer,triangles,seams,vertices:points.size})
function test(crests){
  const root=new THREE.Group(),camera=new THREE.PerspectiveCamera(54,1.6,.08,9300)
  const adapt=buildRanges(field.fields,new THREE.MeshBasicMaterial(),root,crests)
  const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4()
  let total=0,draws=0,max=0,positions=0
  for(const alt of [35,346,700,970])for(let i=0;i<36;i++){
    const a=i*Math.PI/18,b=3*a+.3
    camera.position.set(692*Math.sin(a),alt,740*Math.cos(a))
    camera.lookAt(camera.position.x+Math.sin(b)*2200,700,camera.position.z+Math.cos(b)*2200)
    camera.updateMatrixWorld()
    adapt({camera,quality:'high'})
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let n=0
    for(const m of root.children){
      if(!frustum.intersectsObject(m))continue
      n+=m.geometry.index.count/3
      draws++
    }
    total+=n;positions++
    max=Math.max(max,n)
  }
  return {positions,mean:Math.round(total/positions),max,draws:+(draws/positions).toFixed(1)}
}
console.log({coarse:test(null),shaped:test(meshes)})
