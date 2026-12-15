// Evaluate the live wing mesh from the real chase camera during a tour.
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Vector3,Quaternion} from 'three'
import {createDragon} from '../src/dragon/index.js'
import {riderSightline} from './rider-sightline.mjs'
import {CameraRig} from '../src/game/camera.js'
import {setup,step,until} from '../tests/world.mjs'
const p=new Vector3(), mvp=new Matrix4(), prev=new Vector3(), previous=new Quaternion()
const hero=createDragon()
const wings=hero.root.children.filter(m=>m.name.startsWith('Hand and arm membrane'))
assert.equal(wings.length,2)
const fps=30,dt=1/fps
const profile=process.argv.includes('--profile')
const inspect=process.argv.includes('--inspect'),near=process.argv.includes('--near')
const mirror=process.argv.includes('--mirror'),quick=process.argv.includes('--turn'),reverse=process.argv.includes('--reverse')
function simulate(name,aspect,routine){
  const g=setup()
  g.enter(true)
  until(g,()=>g.focus==='sable',8,{z:1})
  g.interact();until(g,()=>g.mode==='perched')
  const rider=riderSightline(hero)
  if(profile)g.cameraMode=3
  if(near)g.cameraMode=1
  const cam=new PerspectiveCamera(55,aspect,.135,9600)
  const rig=new CameraRig(cam,hero)
  const f=Object.create(g)
  Object.assign(f,{dt,camera:cam,dragonHead:new Vector3()})
  let angleAt=0,frames=0,miss=0,below=0,right=0,peak=0,ymin=0,ymax=0,angle=0,vel=0,low=Infinity,worst
  function frame(){
    hero.root.position.copy(g.dragon)
    hero.root.rotation.set(g.pitch,g.yaw,g.bank,'YXZ')
    hero.rider.position.copy(g.player);hero.rider.rotation.set(0,g.actorYaw,0)
    hero.update(f);hero.head.getWorldPosition(f.dragonHead)
    hero.root.updateMatrixWorld(true)
    rig.compute(g,f)
    if(g.mode==='flying'){
      let edge=0
      if(near&&(!quick||g.elapsed>43))edge=rider.sample(cam,g)
      else if(near)edge=0
      else for(const wing of wings){
        mvp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(wing.matrixWorld)
        const a=wing.geometry.attributes.position
        for(let i=0;i<a.count;i+=3){
          p.fromBufferAttribute(a,i).applyMatrix4(mvp)
          right=Math.max(right,Math.abs(p.x))
          ymin=Math.min(ymin,p.y);ymax=Math.max(ymax,p.y)
          edge=Math.max(edge,Math.abs(p.x),Math.abs(p.y))
        }
      }
      if(edge>peak){
        peak=edge
        worst=[g.elapsed,g.pitch,g.bank,g.flap,g.speed].map(v=>+v.toFixed(2))
      }
      if(edge>1)miss++
      low=Math.min(low,cam.position.y-g.ground(cam.position.x,cam.position.z))
      if(cam.position.y<0)below++
      vel=Math.max(vel,prev.distanceTo(cam.position)*fps)
      const roll=previous.angleTo(cam.quaternion)*fps
      if(roll>angle){angleAt=g.elapsed;angle=roll}
      frames++
    }
    previous.copy(cam.quaternion);prev.copy(cam.position)
  }
  function hold(seconds,input){
    for(let i=0;i<Math.round(seconds*fps);i++){
      step(g,dt,input);frame()
    }
  }
  hold(.53);g.jumpOrLaunch();hold(6.46)
  if(routine==='guide'){
    g.toggleGuideFlight();hold(25)
    assert.ok(g.progress.visited.includes('bridge'))
  }else if(routine==='lake'){
    hold(3,{throttle:1,climb:-1});hold(2,{climb:-1});hold(5.9);hold(7.2,{climb:-1});hold(3.4)
    assert.ok(g.progress.visited.includes('lake'))
  }else{
    hold(.77,{throttle:1,bank:1});hold(7,{throttle:1});hold(2)
    hold(18,{climb:1});hold(3.61,{bank:-1});hold(.87)
    hold(8.96,{climb:-1});hold(2.61)
    const direction=mirror?-1:1
    if(reverse){
      for(const sign of [1,-1,1,-1,1,-1])hold(1.133,{bank:sign*direction,climb:1})
    }else{
      hold(5.4,{bank:direction,climb:1});hold(1.4,{climb:1,bank:-direction})
    }
    assert.ok(g.progress.visited.includes('peaks'))
  }
  console.log(name,{frames,miss,peak:+peak.toFixed(3),worst,horizontal:+right.toFixed(2),vertical:[+ymin.toFixed(2),+ymax.toFixed(2)],angularVelocity:+angle.toFixed(2),angleAt:+angleAt.toFixed(3),velocity:+vel.toFixed(2),ground:+low.toFixed(2)})
  assert.ok(Number.isFinite(peak)&&below===0&&low>0)
  if(near)console.log(rider.report)
  if(inspect)return
  if(near){
    assert.equal(rider.report.blocked,0,'A membrane blocked the view of the rider')
    assert(rider.report.nearest>.31,'A membrane passed too close to the camera')
  }
  assert.equal(miss,0,(near?'Rider':'Wing')+' left the 16∶10 frame during '+name)
  assert.ok(angle<1.7,'Unexpected camera rotation on '+name)
}
for(const route of quick?['climb']:['guide','lake','climb'])simulate(route,process.argv.includes('--square')?4/3:1.6,route)
hero.dispose()
