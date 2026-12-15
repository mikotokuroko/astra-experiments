// The moving camera and both articulated actors use the same 120 Hz route
// as the browser. Sample collision against the changing skin as Sable lands.
import assert from 'node:assert/strict'
import {PerspectiveCamera,Quaternion,Vector3} from 'three'
import {RETURN} from '../src/core/layout.js'
import {createDragon} from '../src/dragon/index.js'
import {CameraRig} from '../src/game/camera.js'
import {setup,step} from '../tests/world.mjs'

const hero=createDragon()
const skull=hero.root.getObjectByName('Atlas')
const p=new Vector3(),aim=new Vector3(),delta=new Vector3()
const meshes=[]
hero.root.traverse(n=>{if(n.isMesh&&n.geometry.attributes?.position)meshes.push(n)})
const report={frames:0,meshSamples:0,closest:100,fastest:0,angle:0,eye:0,sightline:0,cut:0,heading:0}
for(const delay of [0,3.2,7.9,14.7,23.1,47.3]){
  const g=setup({site:'priory',stage:4,intro:true})
  step(g,delay)
  g.enter(true)
  assert.equal(g.mode,'reunion')
  const camera=new PerspectiveCamera(55,1.6,.135,9600)
  const rig=new CameraRig(camera,hero)
  const f=Object.create(g),hz=30,dt=1/hz
  Object.assign(f,{dt,camera,dragonHead:new Vector3(),dragonEye:new Vector3()})
  const oldP=g.player.clone(),oldC=new Vector3(),oldQ=new Quaternion()
  for(let j=1;j<=17*hz;j++){
    const time=j/hz
    step(g,dt)
    hero.root.position.copy(g.dragon)
    hero.root.rotation.set(g.pitch,g.yaw,g.bank,'YXZ')
    hero.rider.position.copy(g.player)
    hero.rider.rotation.y=g.actorYaw
    hero.update(f)
    hero.head.getWorldPosition(f.dragonHead)
    hero.eye.getWorldPosition(f.dragonEye)
    rig.compute(g,f)
    report.frames++
    report.fastest=Math.max(report.fastest,g.player.distanceTo(oldP)*hz)
    oldP.copy(g.player)
    assert.ok(g.fits(g.player.x,g.player.z),`Court collision at ${time} ${g.player.toArray()}`)
    if(time>9)report.angle=Math.max(report.angle,oldQ.angleTo(camera.quaternion)*hz)
    if(time>RETURN.finish&&time<RETURN.finish+dt*1.2){
      report.cut=Math.max(report.cut,oldC.distanceTo(camera.position))
      report.heading=Math.max(report.heading,oldQ.angleTo(camera.quaternion))
    }
    oldC.copy(camera.position);oldQ.copy(camera.quaternion)
    if(time>=RETURN.finish){
      const target=delta.copy(g.player)
      target.y+=1.58
      p.set(0,0,0).applyMatrix4(skull.matrixWorld)
      aim.set(0,0,-1).transformDirection(skull.matrixWorld)
      const tilt=aim.angleTo(target.sub(p))*180/Math.PI
      report.sightline=Math.max(report.sightline,tilt)
      report.eye=Math.max(report.eye,Math.abs(f.dragonEye.y-g.player.y-2.4))
    }
    if(delay===0&&time>10.52&&time<14.25){
      hero.root.updateMatrixWorld(true)
      for(const mesh of meshes){
        const geo=mesh.geometry,position=geo.attributes.position
        for(let i=0;i<position.count;i+=3){
          p.fromBufferAttribute(position,i)
          if(mesh.isSkinnedMesh)mesh.applyBoneTransform(i,p)
          p.applyMatrix4(mesh.matrixWorld).sub(g.player)
          p.y=Math.max(0,p.y-1.84,-p.y)
          const dist=p.length()
          report.meshSamples++
          if(dist<report.closest){
            report.closest=dist;report.part=mesh.name;report.time=time
          }
        }
      }
    }
  }
  assert.equal(g.story,5)
}
hero.dispose()
console.log(report)
assert.ok(report.fastest<4.12)
assert.ok(report.cut<.04&&report.heading<.01)
assert.ok(report.closest>.38)
assert.ok(report.sightline<9)
