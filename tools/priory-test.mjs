// Run with node --test tools/priory-test.mjs, no DOM or browser required.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createPriory, createBridge, createCrypt } from '../src/world/priory.js'
import { Journey } from '../src/game/journey.js'
import { sanitise } from '../src/core/save.js'
import { within } from '../src/core/math.js'
const world={
  priory:createPriory({}),bridge:createBridge({}),crypt:createCrypt({}),
  home:{air:[],solids:[],points:{},bounds:[]},terrain:{height:()=>0}
}
const {priory,bridge,crypt}=world
const game = new Journey(world,sanitise(),{event(){},start(){}})
const camera={position:new Vector3()}
const frame={camera,player:game.player,time:0,dt:1/60,gateOpen:0,indoors:0,phase:0,restored:false,quality:'high'}
function prepare(site,stage){
  game._checkpoint(site)
  game.progress.stage=stage
  game.go('walk')
  Object.assign(frame,{time:0,site,indoors:game.indoors,restored:game.restored,gateOpen:game.gateOpen})
  camera.position.copy(game.player)
  for(const w of [priory,bridge,crypt]){
    w.update(frame)
    w.root.updateMatrixWorld(true)
  }
}

test('All generated buffers have finite attributes, valid triangles and non-inverted footprints',()=>{
  for(const w of [priory,bridge,crypt]){
    for(const r of [...w.air,...w.bounds,...w.solids]) {
      assert.ok(r[0]<r[1]&&r[2]<r[3]&&(r.length===4||r[4]<r[5]),'Bad footprint '+r)
    }
    w.root.traverse(obj=>{
      if(!obj.isMesh)return
      const {attributes,index}=obj.geometry
      for(const attrib of Object.values(attributes))assert.ok(attrib.array.every(Number.isFinite),obj.name)
      if(index){
        assert.equal(index.count%3,0,obj.name)
        assert.ok(index.array.every(i=>i>=0&&i<attributes.position.count),obj.name)
      }
    })
  }
})

test('Wide flight lane remains clear beneath the pointed central span',()=>{
  prepare('priory',1)
  const up=new Vector3(0,1,0),front=new Vector3(0,0,-1)
  const ray=new Raycaster()
  ray.far=42
  const meshes=[]
  bridge.root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
  for(let x=-54;x<=54;x+=3){
    for(const y of [7,14,25,39]) {
      ray.set(new Vector3(x,y,21),front)
      const hits=ray.intersectObjects(meshes)
      assert.equal(hits.length,0,'Blocked flight at '+x+','+y)
      const obstacle=bridge.air.find(r=>within(x,0,r)&&y>r[4]&&y<r[5])
      assert.equal(obstacle,undefined,'Collision disagreement at '+x+','+y)
    }
  }
  ray.far=120
  ray.set(new Vector3(0,0,0),up)
  const roof=ray.intersectObjects(meshes)[0]
  assert.ok(roof&&roof.distance>92&&roof.distance<96,'Arch soffit must reach 95 m')
})

function reachable(targets) {
  const x0=Math.round(game.player.x*2),z0=Math.round(game.player.z*2)
  const visited=new Set(),queue=[[x0,z0]],result=new Map()
  for(let qi=0;qi<queue.length;qi++) {
    const [x,z]=queue[qi],id=x+z*2000
    if(visited.has(id))continue
    visited.add(id)
    if(!game.fits(x/2,z/2))continue
    for(const key of targets){
      if(result.has(key))continue
      const [u,,v]=game.location.points[key]
      if(Math.hypot(u-x/2,v-z/2)>2.44)continue
      game.player.set(x/2,game.location.heightAt?.(x/2,z/2)??game.player.y,z/2)
      game.walkYaw=Math.atan2(game.player.x-u,game.player.z-v)
      if(game.target()===key)result.set(key,[x/2,z/2])
    }
    queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1])
  }
  for(const key of targets)assert.ok(result.has(key),'Unreachable point '+key)
  return {result,visited}
}
test('The cloister, flooded chapel and lift have reachable interaction positions',()=>{
  prepare('priory',1)
  const {result}=reachable(['tablet','grave','lift','votive'])
  for(const [name,[x,z]] of result){
    game.player.set(x,priory.heightAt(x,z),z)
    assert.ok(game.fits(x,z),name)
  }
})
test('The real journey blocks the threshold until solved; open nave reaches all interaction points',()=>{
  prepare('crypt',2)
  reachable(['records','seal','lift'])
  assert.equal(game.fits(0,-798.6),false)
  prepare('crypt',3)
  const {result}=reachable(['lift','records','tree','bell'])
  for(const [name,[x,z]] of result)assert.ok(game.fits(x,z),name)
  for(let z=-761;z>=-814;z-=.1)assert.ok(game.fits(0,z),'Main aisle blocked at '+z)
})
test('Lift floor aligns to both landings and covers 64 metres with no reversal',()=>{
  prepare('priory',1)
  let y=9
  for(let i=0;i<=120;i++){
    frame.indoors=i/120
    priory.update(frame)
    assert.equal(priory.lift.position.y,9-frame.indoors*64)
    assert.ok(priory.lift.position.y<=y)
    y=priory.lift.position.y
  }
  assert.equal(y,-55)
})
test('Neither player nor camera passes through stone during descent or ascent',()=>{
  prepare('crypt',2)
  const fixed=[]
  function scan(o){
    if(o===priory.lift)return
    if(o.isMesh)fixed.push(o)
    for(const child of o.children)scan(child)
  }
  scan(crypt.root)
  scan(priory.root)
  for(const [x,eye,z] of [[0,1.12,0],[1.22,2.14,2.05],[1.22,2.14,-2.05]]){
    for(const dir of [-1,1]){
      const ray=new Raycaster(new Vector3(x,(dir<0?9:-55)+eye,-761+z),new Vector3(0,dir,0),0,64)
      const hits=ray.intersectObjects(fixed,false)
      if(hits.length){
        const h=hits[0]
        assert.fail('Lift intersects '+h.object.parent.name+' at '+h.point.toArray())
      }
    }
  }
})
test('Rising gate clears the portal, recovered branch and bell change only at the ritual',()=>{
  prepare('crypt',2)
  const gate=crypt.root.getObjectByName('Register gate')
  const key=crypt.root.getObjectByName('A ninth return')
  const tongue=crypt.root.getObjectByName('The tongue')
  const bell=crypt.root.getObjectByName('The ninth bell')
  assert.ok(gate&&key&&tongue&&bell)
  assert.equal(gate.position.y,0)
  const handles=gate.getObjectByName('Orrel • drop handles')
  assert.ok(handles&&Math.abs(handles.rotation.x)<1e-7)
  frame.gateOpen=.5
  crypt.update(frame)
  assert.ok(Math.abs(handles.rotation.x)>.01&&Math.abs(handles.rotation.x)<.13)
  assert.equal(key.visible,false)
  assert.equal(tongue.visible,false)
  frame.gateOpen=1
  frame.phase=.67
  crypt.update(frame)
  assert.equal(gate.position.y,7.5)
  assert.ok(Math.abs(handles.rotation.x)<1e-7)
  assert.ok(tongue.visible&&key.visible&&Math.abs(bell.rotation.x)>.003)
  frame.phase=1
  frame.restored=true
  crypt.update(frame)
  assert.ok(Math.abs(bell.rotation.x)<.0001)
  assert.ok(key.visible&&tongue.visible)
})

test('A completed register restores corresponding marks throughout the precinct',()=>{
  frame.phase=0
  prepare('priory',1)
  const marks=[
    [priory.root,'The western ninth'],
    [priory.shaft,'The final division'],
    [bridge.root,'The final division'],
    [crypt.root,'The restored aisle'],
    [crypt.root,'Restored bell seal']
  ].map(([parent,name])=>parent.getObjectByName(name))
  for(const restored of [false,true,false]){
    frame.restored=restored
    frame.indoors=0
    priory.update(frame)
    bridge.update(frame)
    frame.indoors=1
    crypt.update(frame)
    for(const mark of marks){
      assert.ok(mark?.children.length)
      assert.equal(mark.visible,restored,mark.name)
    }
  }
})

test('Bell tongue swings from its crown to the sound bow without crossing the casting',()=>{
  prepare('crypt',3)
  frame.restored=false
  const tongue=crypt.root.getObjectByName('The tongue')
  const bell=crypt.root.getObjectByName('Bronze bell with a cast lip')
  const {points,segments}=bell.geometry.parameters
  const inside=points.slice(points.findLastIndex(p=>p.x===0))
  const edge=Math.cos(Math.PI/segments)
  const ring=tongue.getObjectByName('The tongue / iron').geometry.attributes.position
  const point=new Vector3()
  let minGap=Infinity
  for(let i=0;i<=240;i++) {
    frame.phase=i/240
    crypt.update(frame)
    if(!tongue.visible)continue
    tongue.updateMatrix()
    for(let j=0;j<ring.count;j+=2) {
      point.fromBufferAttribute(ring,j).applyMatrix4(tongue.matrix)
      const {x,y,z}=point
      if(y> -1.42||y< -4.912)continue
      const k=inside.findIndex(p=>p.y<=y)
      const p0=inside[k-1],p1=inside[k]
      const r=p0.x+(p1.x-p0.x)*(y-p0.y)/(p1.y-p0.y)
      minGap=Math.min(minGap,r*edge-Math.hypot(x,z))
    }
  }
  assert.ok(minGap>=0&&minGap<.02,'Minimum radial gap in metres '+minGap)
})
