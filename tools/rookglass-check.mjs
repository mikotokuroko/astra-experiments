// Deterministic checks for the real walk mesh, flight clearance, rig transforms,
// restoration and GPU submission budgets. No window or network required.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import * as T from 'three'
import {readField} from '../src/world/terrain/geography.js'
import {createCastle} from '../src/world/rookglass.js'
import {Journey} from '../src/game/journey.js'
import {takeoff,planLanding,land,LAUNCH_TIME,landingSite} from '../src/game/flight.js'
import {sanitise} from '../src/core/save.js'
import {HOME} from '../src/core/layout.js'

const buf=readFileSync(new URL('../public/assets/textures/terrain/relief.bin',import.meta.url))
const terrain=readField(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length))
const camera=new T.PerspectiveCamera(55,16/9,.135,9600)
const home=createCastle({camera,terrain})
const world={home,terrain,priory:{air:[]},bridge:{air:[]}}
const journey=()=>new Journey(world,sanitise(),{event(){}})
const view=(pos,target,extra={})=>{
  camera.position.fromArray(pos)
  camera.lookAt(...target)
  camera.updateMatrixWorld()
  home.root.updateMatrixWorld(true)
  home.update({camera,quality:'high',time:2,weather:.61,mode:'walk',...extra})
}

test('All materials, indices, transforms and collision volumes are finite and nonempty',()=>{
  const seen=new Set()
  let size=0
  home.root.updateMatrixWorld(true)
  home.root.traverse(m=>{
    assert(m.matrixWorld.elements.every(Number.isFinite))
    if(!m.isMesh||seen.has(m.geometry))return
    const g=m.geometry
    seen.add(g)
    assert(m.material?.isMaterial,m.name)
    assert(g.attributes.position.count>0)
    for(const a of Object.values(g.attributes)){
      const v=a.isInterleavedBufferAttribute?a.data.array:a.array
      if(!a.isInterleavedBufferAttribute||a.offset===0){
        assert(v.every(Number.isFinite),m.name)
        size+=v.byteLength
      }
    }
    assert(g.index&&g.index.count%3===0,m.name)
    assert(g.index.array.every(i=>i>=0&&i<g.attributes.position.count),m.name)
    size+=g.index.array.byteLength
  })
  for(const box of [...home.air,...home.solids,...home.bounds]){
    assert(box.every(Number.isFinite))
    for(let i=0;i<box.length;i+=2)assert(box[i]<box[i+1],JSON.stringify(box))
  }
  console.log('Castle CPU buffers, excluding async scans and material maps',(size/1024**2).toFixed(2),'MiB')
  assert(size<46*1024**2)
})

test('The player can reach every Rookglass interaction from spawn and walk back',()=>{
  const g=journey()
  assert(g.fits(g.player.x,g.player.z))
  g.go('walk')
  const goals={...home.points,sable:g.dragon.toArray()}
  delete goals.crown
  const reached={}
  const step=.25
  const queue=[[Math.round(g.player.x/step),Math.round(g.player.z/step),0]]
  const seen=new Set()
  for(let i=0;i<queue.length;i++){
    const [a,b,d]=queue[i],k=1024*b+a
    if(seen.has(k))continue
    seen.add(k)
    const x=a*step,z=b*step
    if(!g.fits(x,z))continue
    g.player.set(x,220,z)
    for(const [id,point] of Object.entries(goals)){
      if(reached[id]||Math.hypot(point[0]-x,point[2]-z)>4.6)continue
      g.walkYaw=Math.atan2(x-point[0],z-point[2])
      if(g.target()===id)reached[id]=d*step
    }
    queue.push([a+1,b,d+1],[a-1,b,d+1],[a,b+1,d+1],[a,b-1,d+1])
  }
  console.log('Accessible target distances from spawn in metres',reached)
  assert.deepEqual(Object.keys(reached).sort(),Object.keys(goals).sort())
  assert.equal(g.fits(-10,623),false)
  assert.equal(g.fits(0,667),false)
  for(let z=622;z<665;z+=.125)assert(g.fits(0,z),'Central route blocked at '+z)
})

test('The arch is open for a 27 m span up to 18 m over the deck',()=>{
  for(const [x0,x1,z0,z1,base,top] of home.air){
    if(x1<=-13.5||x0>=13.5||z1<594||z0>602)continue
    assert(top<=220||base>=238,'arch obstruction '+[x0,x1,z0,z1,base,top])
  }
  const g=journey()
  const check=()=>{
    const {x,y,z}=g.dragon
    assert(y>=terrain.height(x,z)-.03)
    const radius=3.1+7.55*g.flight
    for(const [x0,x1,z0,z1,base,top] of home.air){
      if(x+radius<=x0||x-radius>=x1||z<z0||z>z1)continue
      assert(y>=top-.032||y+9.2<=base,'blocked at '+[x,y,z]+' by '+[x0,x1,z0,z1,base,top])
    }
  }
  for(let k=0;k<=LAUNCH_TIME*120;k++){takeoff(g,k/120);check()}
  for(const x of [0,39,-42]){
    g.dragon.set(x,274,436)
    g.yaw=Math.atan2(x,g.dragon.z-HOME.dragonZ)
    g.pitch=-.19
    g.speed=36
    assert.equal(landingSite(g),HOME)
    g.approach=planLanding(g,HOME)
    for(let i=0;i<=1440;i++){
      g.elapsed=i/120
      const done=land(g,1/120)
      check()
      if(done)break
    }
    assert(g.dragon.distanceTo(new T.Vector3(0,220,613))<.001)
  }
})

test('All eight bells and clappers move independently then settle on skip',()=>{
  const bell=home.root.getObjectByName('Bells • chased bronze')
  const tongue=home.root.getObjectByName('Bells • iron clappers')
  assert.equal(bell.count,8)
  assert.equal(tongue.count,8)
  const first=Array.from(bell.instanceMatrix.array)
  const moved=new Set(),matrix=new T.Matrix4()
  for(let frame=0;frame<=840;frame++){
    const elapsed=frame/60
    home.update({camera,mode:'ending',time:elapsed,elapsed,restored:true})
    for(let j=0;j<8;j++){
      bell.getMatrixAt(j,matrix)
      assert(matrix.elements.every(Number.isFinite))
      if(Math.abs(matrix.elements[9]-first[j*16+9])>.19)moved.add(j)
    }
  }
  assert.equal(moved.size,8)
  home.update({camera,mode:'walk',restored:true})
  assert.deepEqual(Array.from(bell.instanceMatrix.array),first)
  const light=home.root.getObjectByName('Light over the northern gap')
  assert(light.visible)
  for(const restored of [false,true,false,true]) {
    home.update({camera,mode:'walk',restored})
    assert.equal(light.visible,restored)
    home.root.traverse(m=>{
      if(/ \/ (restored|aureole)$/.test(m.material?.name||''))assert.equal(m.material.visible,restored)
    })
  }
})

test('LOD switches retain the silhouette and bound static draw submissions',()=>{
  const far=home.root.getObjectByName('Rookglass • distant masonry')
  const model=(p,t,restored=false)=>{
    view(p,t,{restored})
    const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let calls=0,tri=0
    home.root.traverseVisible(m=>{
      if(!m.isMesh||!m.material.visible||!f.intersectsObject(m))return
      calls++
      tri+=(m.count||1)*Math.min(m.geometry.index.count,m.geometry.drawRange.count)/3
    })
    return {calls,tri}
  }
  const title=model([166,293,365],[98,274,648])
  const near=model([-10.82,222.36,614.3],[-19.42,222.88,629.42],true)
  const inside=model([0,222,661],[0,221,667])
  assert(!far.visible)
  const aerial=model([162,290,226],[20,272,658])
  assert(far.visible)
  const horizon=model([222,340,-374],[20,272,658])
  console.log('CPU frustum estimates excluding browser-only scans, points and shadows',{title,near,inside,aerial,horizon})
  assert(title.calls<90&&near.calls<120&&inside.calls<50)
  assert(aerial.calls<=21&&aerial.tri<title.tri&&horizon.tri<aerial.tri)
  view([0,222,625],[0,226,610])
  assert(!far.visible)
})
