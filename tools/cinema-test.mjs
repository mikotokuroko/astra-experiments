// Follow Sable's actual eye across the crane shot at different title dwell
// times. The head has its own breath, blink and attention cycle.
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Quaternion} from 'three'
import {createDragon} from '../src/dragon/index.js'
import {CameraRig} from '../src/game/camera.js'
import {setup,step} from '../tests/world.mjs'
const hero=createDragon(),eye=hero.root.getObjectByName('Eye L'),hz=30
const ranges={}
for(const delay of [.72,3.1,7.67,12.23,24,60]){
  const g=setup()
  const camera=new PerspectiveCamera(55,1.6,.135,9600)
  const rig=new CameraRig(camera)
  const f=Object.create(g)
  Object.assign(f,{dt:1/hz,camera,dragonHead:new Vector3(),dragonEye:new Vector3()})
  function update(){
    hero.root.position.copy(g.dragon)
    hero.root.rotation.set(g.pitch,g.yaw,g.bank,'YXZ')
    hero.rider.position.copy(g.player)
    hero.update(f);hero.head.getWorldPosition(f.dragonHead)
    eye.getWorldPosition(f.dragonEye)
    rig.compute(g,f)
  }
  step(g,delay);update()
  g.enter(false)
  const last=new Quaternion()
  for(let j=1;j<18*hz;j++){
    step(g,1/hz);update()
    const t=j/hz,rad=last.angleTo(camera.quaternion)*hz
    last.copy(camera.quaternion)
    if(t<10||t>15.9)continue
    const eye=f.dragonEye.clone(),d=eye.distanceTo(camera.position),s=eye.project(camera)
    if(t>12.06&&t<13.31){
      assert.ok(Math.abs(s.x)<.25&&Math.abs(s.y)<.16,'The near eye has drifted from the crane target')
      assert.ok(d>1.68&&d<2.63,'The camera no longer holds a close view')
    }
    assert.ok(rad<.93,'Sudden camera turn near Sable')
    const interval=String(Math.floor(t*2)/2)
    const r=ranges[interval]??={x:[1,-1],y:[1,-1],d:[40,0],rate:0}
    for(const [k,v] of Object.entries({x:s.x,y:s.y,d})){
      r[k][0]=Math.min(r[k][0],v)
      r[k][1]=Math.max(r[k][1],v)
    }
    r.rate=Math.max(r.rate,rad)
  }
}
for(const t of Object.keys(ranges).map(Number).sort((a,b)=>a-b)){
  const r=ranges[t]
  console.log(t,...Object.entries(r).map(([k,v])=>k+' '+[v].flat().map(x=>x.toFixed(2)).join(' / ')))
}
hero.dispose()

