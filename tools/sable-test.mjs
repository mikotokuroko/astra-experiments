// Exercise articulated geometry at a fixed 60 Hz. This checks deformation,
// seat tracking and CPU work. It does not estimate browser rendering speed.
import * as T from 'three'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {duration,mounting,cue,direct} from './sable-sequence.mjs'
import {createDragon} from '../src/dragon/index.js'
import {handRail} from '../src/dragon/tack.js'

const start=performance.now()
const actor=createDragon()
const buildTime=performance.now()-start
const scene=new T.Scene()
scene.add(actor.root,actor.rider)
const bones=[],lids=[],meshes=[],wings=[],materials=new Set()
let triangles=0,vertices=0,minNormal=Infinity,degenerate=0
scene.traverse(node=>{
  if(node.isBone)bones.push(node)
  if(!node.isMesh)return
  meshes.push(node)
  if(node.userData.runtimeOnly)return
  if(node.name.includes('membrane'))wings.push(node)
  materials.add(node.material)
  const g=node.geometry,a=g.attributes
  for(const attribute of Object.values(a))assert(attribute.array.every(Number.isFinite),node.name+' invalid attribute')
  if(node.name.includes('Upper lid')){
    lids.push(node)
    for(const channel of ['position','normal']){
      assert.equal(g.morphAttributes[channel].length,2)
      for(const target of g.morphAttributes[channel]){
        assert.equal(target.count,a.position.count)
        assert(target.array.every(Number.isFinite),'Broken eyelid shape')
      }
    }
  }
  for(const i of g.index.array)assert(i<a.position.count,node.name+' index range')
  for(let i=0;i<a.position.count;i++){
    const n=Math.hypot(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i))
    if(n<.90)degenerate++
    minNormal=Math.min(n,minNormal)
    if(!node.isSkinnedMesh)continue
    const w=a.skinWeight
    assert(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<.00001)
    assert(w.getX(i)>=0&&w.getY(i)>=0)
    assert(a.skinIndex.getX(i)<node.skeleton.bones.length)
    assert(a.skinIndex.getY(i)<node.skeleton.bones.length)
  }
  triangles+=g.index.count/3
  vertices+=a.position.count
})
console.log({buildTime,triangles,vertices,meshes:meshes.length,bones:bones.length,materials:materials.size,minNormal,degenerate})
assert.equal(degenerate,0)
assert.equal(bones.length,226)
assert.equal(wings.length,2)
assert.equal(lids.length,2)
assert.equal(actor.dragonFeet.length,4)
assert.equal(actor.heirFeet.length,2)
const p=new T.Vector3(),s=new T.Vector3()
const pelvis=actor.rider.getObjectByName('Pelvis')
let maxGripError=0,gripChecks=0
function checkRail(){
  for(const side of [-1,1]){
    const glove=actor.rider.getObjectByName(side<0?'Glove.L':'Glove.R')
    glove.localToWorld(s.set(-side*.04,-.095,0))
    actor.seat.localToWorld(p.set(side*handRail.grasp,handRail.height,handRail.depth))
    const error=s.distanceTo(p)
    gripChecks++;maxGripError=Math.max(maxGripError,error)
    assert(error<.0001,'Glove slipped from pommel '+error)
  }
}
const history=bones.map(b=>({p:b.position.clone(),q:b.quaternion.clone(),angle:0,at:0,speed:0,step:0,name:b.name}))
const fps=60
let maxSeatError=0,nWeb=0,minY=Infinity,maxY=-Infinity
const spans=[]
let totalTime=0,frames=0
for(let i=0;i<=fps*duration;i++){
  const t=i/fps, f=cue(t,1/fps)
  const before=performance.now()
  direct(actor,f)
  const after=performance.now()
  for(const lid of lids){
    const [half,closed]=lid.morphTargetInfluences
    assert(half>=0&&closed>=0&&half+closed<=1.00001)
    if(i===0)assert(half+closed<.001)
    if(i===212)assert(closed>.98)
  }
  if(i>60){totalTime+=after-before;frames++}
  scene.updateMatrixWorld(true)
  for(let j=0;j<bones.length;j++){
    const b=bones[j], h=history[j]
    assert(b.matrixWorld.elements.every(Number.isFinite),'Invalid transform '+b.name)
    assert(Math.abs(1-b.quaternion.lengthSq())<.00001)
    const d=b.position.distanceTo(h.p)
    const a=b.quaternion.angleTo(h.q)
    if(i&&a>h.angle){h.angle=a;h.at=t}
    if(i&&d>h.speed){h.speed=d;h.step=t}
    h.p.copy(b.position);h.q.copy(b.quaternion)
  }
  if(f.mounted){
    p.copy(pelvis.position)
    p.y-=.843
    actor.seat.localToWorld(p)
    pelvis.getWorldPosition(s)
    maxSeatError=Math.max(maxSeatError,s.distanceTo(p))
    checkRail()
  }
  if(i%5===0){
    let left=Infinity,right=-Infinity
    for(const wing of wings){
      const a=wing.geometry.attributes
      const m=a.position.array
      assert(m.every(Number.isFinite)&&a.normal.array.every(Number.isFinite),'Invalid membrane')
      for(let j=0;j<m.length;j+=3){
        left=Math.min(left,m[j]);right=Math.max(right,m[j])
        minY=Math.min(minY,m[j+1]);maxY=Math.max(maxY,m[j+1])
      }
    }
    nWeb++
    if([0,6,14.75,24].includes(t))spans.push([t,right-left])
  }
  if(!f.flight&&!f.stride&&!f.crouch&&f.mode!=='mounting'){
    for(const foot of actor.dragonFeet)assert(Math.abs(foot.position.y-.19)<.01,'Lost ground contact')
  }
}
assert(maxSeatError<.0001,'Pelvis drift')
assert(spans[0][1]<6&&spans[2][1]>21&&spans.at(-1)[1]<6,'Fold or extension incomplete')
console.log({frames,duration,maxSeatError,nWeb,minY,maxY,spans,averagePoseMs:totalTime/frames})
const largest=(key)=>history.sort((a,b)=>b[key]-a[key]).slice(0,6).map(h=>[h.name,h[key],h[key==='angle'?'at':'step']])
console.log('Maximum joint rotation per sample, radians and time',largest('angle'))
console.log('Maximum joint translation per sample, metres and time',largest('speed'))
assert(history.every(h=>h.angle<.80),'Discontinuous orientation at 60 Hz')
for(const which of [-1,1]){
  for(let i=0;i<180;i++){
    const t=i/60
    direct(actor,{...cue(14+t*.1,1/60),time:t,flap:1,brake:i>120?1:0,
      bank:.87*which,pitch:-.89*Math.sin(Math.PI*i/180),beat:t*.93,yaw:which>0?Math.PI:0})
    scene.updateMatrixWorld(true)
    checkRail()
    for(const b of bones)assert(b.matrixWorld.elements.every(Number.isFinite),b.name+' invalid dive')
  }
}
// Test both approach sides at both pads. The Priory reverses local X and Z.
// At the end of the mount the game also switches rider root to the dragon.
for(const yaw of [0,Math.PI])for(const side of [-1,1]){
  actor.root.position.set(0,yaw?9:220,yaw?-731:613)
  actor.root.rotation.set(0,yaw,0)
  for(let i=0;i<=Math.round((6-mounting)*60)+21;i++){
    const t=mounting+i/60
    const f=cue(Math.min(5.999,t),1/60)
    f.time=t;f.yaw=yaw
    f.localPlayer.x=Math.abs(f.localPlayer.x)*side
    if(t>=6){
      f.mode='perched';f.mount=1;f.crouch=0;f.localPlayer.set(0,0,0)
    }
    actor.rider.position.copy(f.localPlayer).applyQuaternion(actor.root.quaternion).add(actor.root.position)
    actor.rider.rotation.set(0,yaw+side*Math.PI/2,0)
    actor.update(f)
    scene.updateMatrixWorld(true)
    if(f.mount===1){
      p.copy(pelvis.position);p.y-=.843
      actor.seat.localToWorld(p)
      pelvis.getWorldPosition(s)
      assert(s.distanceTo(p)<1e-5,'Lost seat on side change')
      checkRail()
    }
    for(const b of bones)assert(b.matrixWorld.elements.every(Number.isFinite),b.name+' invalid mount')
    for(const wing of wings){
      const a=wing.geometry.attributes.position.array
      for(let j=1;j<a.length;j+=3)assert(a[j]>.02,'Ground penetration during mount')
    }
  }
}
console.log('Mounted from both sides at both pad orientations',{gripChecks,maxGripError})
actor.root.visible=false
actor.update({time:22,mode:'walk',walk:1,run:true,gait:.4,restored:false})
for(const m of materials)if(m.name.includes('lost ninth'))assert(!m.visible)
actor.root.visible=true
actor.update({time:25,mode:'walk',summon:3.15,restored:true,localPlayer:new T.Vector3(-6,0,-8)})
for(const m of materials)if(m.name.includes('lost ninth'))assert(m.visible)
actor.dispose()
assert.equal(scene.children.length,0)
console.log('Sable pose checks passed')

