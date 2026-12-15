// Sweep each approach from both walk cameras. Confirm the encounter is
// possible, the subject remains in shot and the normal projection returns.
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {setup,step} from '../tests/world.mjs'
import {CameraRig} from '../src/game/camera.js'
const aspects=[1.6,4/3,840/1100,2560/1080]
const locations={home:['letter','register','portrait'],priory:['tablet','grave','votive'],crypt:['records','tree','bell','seal']}
const log={}
const hz=30,dt=1/hz
for(const [site,pages] of Object.entries(locations))for(const page of pages){
  const g=setup({intro:true,stage:page==='seal'?2:6,site})
  g.enter()
  const pt=g.location.points[page]
  const camera=new PerspectiveCamera(55,1.6,.135,9600)
  const f=Object.create(g)
  Object.assign(f,{dt,camera,dragonHead:new Vector3(),dragonEye:new Vector3()})
  const point=new Vector3(...pt)
  const result=log[page]={paths:0,peakTurn:0,nearest:50,underDesk:0,reverse:0}
  for(let k=0;k<18;k++)for(const d of [1.41,2.59,3.04])for(const first of [false,true])for(const skew of [-1.51,0,.86]){
    const a=k*Math.PI/9
    const x=pt[0]+d*Math.sin(a),z=pt[2]+d*Math.cos(a)
    if(!g.fits(x,z))continue
    g.player.set(x,g.location.heightAt?.(x,z)??g.player.y,z)
    g.walkYaw=g.actorYaw=a+skew
    g.walkPitch=(k%3-1)*.58
    g.firstPerson=first
    if(g.target()!==page)continue
    g.go('walk');g.page='';g.interactCooldown=0
    camera.aspect=aspects[result.paths%aspects.length]
    const rig=new CameraRig(camera)
    rig.compute(g,f)
    const prev=camera.quaternion.clone()
    const counter=()=>{if(!rig.dissolve)result.peakTurn=Math.max(result.peakTurn,Math.round(camera.quaternion.angleTo(prev)*hz*100)/100);prev.copy(camera.quaternion)}
    const check=()=>{
      rig.compute(g,f)
      const sep=point.distanceTo(camera.position)
      result.nearest=Math.min(result.nearest,+sep.toFixed(3))
      if(point.clone().project(camera).z>1)result.reverse++
      if(['records','letter','register'].includes(page)&&sep<1&&camera.position.y<pt[1]+.19)result.underDesk++
      assert(camera.position.toArray().every(Number.isFinite))
      counter()
    }
    g.interact()
    assert.equal(g.mode,page==='seal'?'puzzle':'reading')
    for(let i=0;i<30;i++){step(g,dt);check()}
    const centre=point.clone().project(camera)
    assert(centre.z<1&&Math.abs(centre.x)<.81&&Math.abs(centre.y)<.88,page+' '+centre.toArray())
    if(page!=='seal'){
      g.showOriginal=true
      for(let i=0;i<30;i++){step(g,dt);check()}
      const full=point.clone().project(camera)
      assert.ok(full.z<1&&Math.abs(full.x)<.66&&Math.abs(full.y)<.76,page+' '+full.toArray())
    }
    g.close()
    for(let i=0;i<24;i++){
      step(g,dt);rig.compute(g,f);counter()
    }
    assert(!camera.view?.enabled)
    result.paths++
  }
  assert.ok(result.paths>10,page)
}
console.table(log)
console.log(Object.values(log).reduce((n,t)=>n+t.paths,0),'open and close paths')
for(const [page,result] of Object.entries(log)){
  assert.equal(result.reverse,0,page)
  assert.equal(result.underDesk,0,page)
  assert.ok(result.peakTurn<2,page+' turns too abruptly')
}
