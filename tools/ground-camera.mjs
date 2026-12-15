// Long settles on both flanks, then a real-rate orbit. Check sight lines
// through the posed skin, including the deforming wings and lower jaw.
import assert from 'node:assert/strict'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {createDragon} from '../src/dragon/index.js'
import {CameraRig} from '../src/game/camera.js'
import {step,setup} from '../tests/world.mjs'
const hero=createDragon(),p=new Vector3(),axis=new Vector3(),ray=new Raycaster()
const targets=[]
hero.root.traverse(obj=>{if(obj.isMesh&&!obj.material.transparent)targets.push(obj)})
const dt=1/24,rows=[],report={frames:0,shots:0,casts:0,blocked:0,orbit:0,shortest:10,peak:0}
const quick=process.argv.includes('--quick')
for(const site of ['home','priory'])for(const hand of [-1,1]){
  const g=setup({site,stage:site==='home'?0:1,intro:true})
  const camera=new PerspectiveCamera(55,1.6,.135,9600),rig=new CameraRig(camera,hero)
  const f=Object.create(g)
  Object.assign(f,{dt,camera,dragonHead:new Vector3(),dragonEye:new Vector3()})
  g._checkpoint(site);g.go('perched');g.mount=1;g.seatSide=hand;g.time=66.7
  const last=new Vector3()
  function draw(){
    step(g,dt)
    hero.root.position.copy(g.dragon)
    hero.root.rotation.set(g.pitch,g.yaw,g.bank,'YXZ')
    hero.rider.position.copy(g.player);hero.rider.rotation.y=g.actorYaw
    hero.update(f);hero.head.getWorldPosition(f.dragonHead)
    rig.compute(g,f)
    report.frames++
  }
  function cast(t,orbit){
    hero.root.updateMatrixWorld(true)
    report.shots++
    for(const h of [1.58,.99]){
      p.copy(f.player);p.y+=h
      ray.set(camera.position,axis.subVectors(p,camera.position).normalize())
      ray.near=.136;ray.far=camera.position.distanceTo(p)-.09
      const hit=ray.intersectObjects(targets,false).find(h=>h.object.visible)
      report.casts++
      if(hit){
        if(orbit)report.orbit++
        else report.blocked++
        if(rows.length<10)rows.push([site,hand,t.toFixed(2),h,hit.object.name,hit.distance.toFixed(2)])
      }
    }
  }
  for(let j=0;j<29;j++)draw()
  g.dismount()
  for(let j=0;j<24*7;j++){
    draw()
    if(j>48&&j%(quick?24:12)===0)cast(j*dt,false)
  }
  last.copy(camera.position)
  for(let j=0;j<24*5;j++){
    g.walkYaw+=Math.PI*2*dt/5
    draw()
    const step=last.distanceTo(camera.position)
    report.peak=Math.max(step,report.peak)
    last.copy(camera.position)
    p.copy(f.player);p.y+=1.58
    report.shortest=Math.min(report.shortest,p.distanceTo(camera.position))
    if(!quick&&j%8===0)cast(7+j*dt,true)
  }
}
hero.dispose()
console.log(report)
if(rows.length)console.table(rows)
assert.equal(report.blocked,0,'Dismount obstruction')
assert.equal(report.orbit,0,'Orbit obstruction')
