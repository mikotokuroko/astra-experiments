// Check the moving view, including the lag of the live lens. Compare the
// letterbox against the points on the actual casting, in three window shapes.
import {PerspectiveCamera,Vector3} from 'three'
import assert from 'node:assert/strict'
import {CameraRig} from '../src/game/camera.js'
import {setup,step} from '../tests/world.mjs'

const q=new Vector3(),p=new Vector3(),c=new Vector3()
const metrics={frames:0,sealX:0,sealY:0,signatureX:0,signatureY:0,tabletX:0,clearance:10,exposure:11,samples:0}
for(const aspect of [840/1100,1440/900,2560/1080])for(const reduced of [false,true])for(const rate of [30,60]){
  const g=setup({site:'crypt',intro:true,stage:3},{reduced})
  const camera=new PerspectiveCamera(56,aspect,.062,9600)
  const rig=new CameraRig(camera),w=g.world.crypt
  const body=w.root.getObjectByName('Bronze bell with a cast lip')
  const ninth=w.root.getObjectByName('A ninth return')
  const f=Object.create(g)
  const dt=1/rate
  Object.assign(f,{camera,dt})
  g.enter(true);g.player.set(0,-55,-811);g.go('ritual')
  let seconds=0
  for(let j=1;j<rate*11;j++){
    step(g,dt)
    rig.compute(g,f)
    w.update(f)
    body.updateWorldMatrix(true,false)
    if(g.phase>.511&&g.phase<.614)assert(ninth.visible)
    if(g.phase>.511&&g.phase<.614&&ninth.children[0].material.opacity>=.99){
      seconds+=dt
      // Include the bronze extremities as well as the previously missing name.
      for(const side of [-1,1]){
        for(const y of [9.672-.861,9.672+.861]){
          p.set(side*.867,y-55,-814.91).project(camera)
          metrics.sealX=Math.max(metrics.sealX,Math.abs(p.x))
          metrics.sealY=Math.max(metrics.sealY,Math.abs(p.y))
        }
        p.set(side*6.687,-55+4.56,-814.82).project(camera)
        metrics.tabletX=Math.max(metrics.tabletX,Math.abs(p.x))
      }
    }
    if((g.phase<.18||g.phase>.53)&&g.phase<.614)for(const side of [-1,1])for(const y of [1.438,1.784]){
      p.set(side*1.294,y-55,-814.745).project(camera)
      metrics.signatureX=Math.max(metrics.signatureX,Math.abs(p.x))
      metrics.signatureY=Math.max(metrics.signatureY,Math.abs(p.y))
    }
    if(aspect===1.6&&!reduced&&rate===60){
      const pos=body.geometry.attributes.position
      c.copy(camera.position);body.worldToLocal(c)
      for(let i=0;i<pos.count;i++){
        q.fromBufferAttribute(pos,i)
        metrics.clearance=Math.min(metrics.clearance,c.distanceTo(q))
        metrics.samples++
      }
    }
    metrics.frames++
  }
  metrics.exposure=Math.min(metrics.exposure,seconds)
}
console.log(metrics)
assert(metrics.clearance>.18,'The view is too close to the swinging bell')
assert(metrics.sealY<.852&&metrics.sealX<.86,'Ninth division clipped')
assert(metrics.signatureX<.938&&metrics.signatureY<.802,'Restored name clipped')
assert(metrics.tabletX<.96,'Outer names clipped')
assert(metrics.exposure>.62,'Restored division cut away too soon')
