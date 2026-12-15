// Test the approach from the cheek, foreleg, saddle, haunch and tail.
// The two courts face in opposite directions. Walk cameras may start
// outside, against the folded wing or in first person.
import {PerspectiveCamera,Vector3,Raycaster,Quaternion} from 'three'
import assert from 'node:assert/strict'
import {setup,step} from '../tests/world.mjs'
import {CameraRig} from '../src/game/camera.js'
import {createDragon} from '../src/dragon/index.js'
const quick=process.argv.includes('--quick')
const hero=createDragon()
const cowl=hero.rider.getObjectByName('Cowl'),ray=new Raycaster()
const eye=new Vector3(),prior=new Vector3(),priorQ=new Quaternion(),aim=new Vector3()
const targets=[]
hero.root.traverse(o=>{if(o.isMesh&&!o.material.transparent)targets.push(o)})
const report={paths:0,frames:0,casts:0,blocked:0,nearEdge:0,peak:0,ground:0,board:0,alight:0,walk:0,dissolves:0}
const rows=[],turns={},fails=new Set()
for(const site of ['home','priory'])for(const side of [-1,1]){
  const place=site==='home'?1:-1
  for(const [idx,[x,z,look,first]] of [[3.46,-5.52,0],[1.13,-3.24,0],[2.58,-.43,0],[3.45,5.57,0],[1.26,4.99,0],
    [2.61,-1.46,1.91],[2.54,-.33,0,true],[3.61,-4.35,-2.4],[.17,-5.52,0],[4.74,4.17,2.47],[3.27,4.7,-.68]].entries()){
    const g=setup({site,stage:site==='home'?0:1,intro:true})
    g._checkpoint(site);g.go('walk');g.time=11+idx*1.83
    g.player.set(side*x,g.pad.y,g.dragon.z+place*z)
    g.actorYaw=g.walkYaw=Math.atan2(g.player.x,g.player.z-g.dragon.z)+look
    g.firstPerson=!!first
    assert.ok(g.fits(g.player.x,g.player.z))
    assert.equal(g.target(),'sable')
    const camera=new PerspectiveCamera(58,idx%2?1.332:1.78,.135,9600)
    const rig=new CameraRig(camera,hero)
    const f=Object.assign(Object.create(g),{dt:1/30,camera,dragonHead:new Vector3(),dragonEye:new Vector3()})
    const key=site+'-'+side+'-'+idx
    function draw(check=false){
      step(g,f.dt)
      hero.root.position.copy(g.dragon);hero.root.rotation.set(g.pitch,g.yaw,g.bank,'YXZ')
      hero.rider.position.copy(g.player);hero.rider.rotation.y=g.actorYaw
      hero.rider.visible=!(g.mode==='walk'&&g.firstPerson)
      hero.update(f);hero.head.getWorldPosition(f.dragonHead)
      prior.copy(camera.position);priorQ.copy(camera.quaternion)
      rig.compute(g,f)
      if(!check)return
      report.frames++
      const s=g.mode
      cowl.getWorldPosition(eye)
      if(rig.dissolve)report.dissolves++
      else{
        const turn=priorQ.angleTo(camera.quaternion)*180/(Math.PI*f.dt)
        const label=s==='mounting'?'board':s==='dismounting'?'alight':'walk'
        if(turn>report[label]){report[label]=turn;turns[label]=[key,g.mode,g.elapsed]}
        report.ground=Math.max(report.ground,prior.distanceTo(camera.position)/f.dt)
      }
      aim.copy(eye).project(camera)
      const fraction=Math.max(Math.abs(aim.x),Math.abs(aim.y))
      report.peak=Math.max(report.peak,fraction)
      if(fraction>.86||aim.z>1){
        report.nearEdge++
        if(!fails.has(key))rows.push([key,s,g.elapsed,'edge',aim.x,aim.y])
        fails.add(key)
      }
      if(quick||!['mounting','dismounting'].includes(s))return
      const at=g.transition
      if(!(at>.04&&at<.99&&Math.floor(5*at)>Math.floor(5*(at-.0109))))return
      if(s==='dismounting'&&idx!==0)return
      hero.root.updateMatrixWorld(true)
      ray.set(camera.position,aim.subVectors(eye,camera.position).normalize())
      ray.near=.136;ray.far=camera.position.distanceTo(eye)-.106
      const hit=ray.intersectObjects(targets,false).find(h=>h.object.visible)
      report.casts++
      if(hit){
        report.blocked++
        if(rows.length<16)rows.push([key,s,g.elapsed,hit.object.name,hit.distance])
      }
    }
    for(let i=0;i<21;i++)draw()
    g.interact()
    for(let j=0;j<133;j++)draw(true)
    assert.equal(g.mode,'perched')
    g.interact()
    for(let j=0;j<98;j++)draw(true)
    assert.equal(g.mode,'walk')
    report.paths++
  }
}
hero.dispose()
console.log(report,turns)
if(rows.length)console.table(rows.slice(0,12))
assert.equal(report.nearEdge,0)
assert.equal(report.blocked,0)

