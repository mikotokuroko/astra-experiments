// Cycle C through the four flight cameras during a left/right reversal,
// the steep recovery and the start of assisted landing. The subject should
// stay in view while the lens travels to the new angle.
import assert from 'node:assert/strict'
import {PerspectiveCamera,Quaternion,Vector3} from 'three'
import {CameraRig} from '../src/game/camera.js'
import {createDragon} from '../src/dragon/index.js'
import {setup,step} from '../tests/world.mjs'
const hero=createDragon(),cowl=hero.rider.getObjectByName('Cowl')
const oldPosition=new Vector3(),oldQ=new Quaternion(),point=new Vector3()
const report={frames:0,changes:0,worstMove:0,turn:0,head:0,ground:Infinity}
for(const reduced of [false,true])for(const side of [-1,1]){
  const g=setup({site:side===1?'home':'priory',stage:1,intro:true},{reduced})
  g.enter(true);g.go('perched');g.mount=1;g.player.copy(g.dragon)
  const camera=new PerspectiveCamera(58,reduced?4/3:16/9,.135,9600)
  const rig=new CameraRig(camera,hero)
  const dt=1/30
  const f=Object.assign(Object.create(g),{dt,camera,dragonHead:new Vector3()})
  let n=0
  function frame(){
    if(n>0&&n%43===0&&g.mode!=='settling'){
      g.cameraMode=(g.cameraMode+1)%4
      report.changes++
    }
    hero.root.position.copy(g.dragon)
    hero.root.rotation.set(g.pitch,g.yaw,g.bank,'YXZ')
    hero.rider.position.copy(g.player);hero.rider.rotation.y=g.actorYaw
    hero.update(f)
    hero.head.getWorldPosition(f.dragonHead)
    rig.compute(g,f)
    cowl.getWorldPosition(point).project(camera)
    const edge=Math.max(Math.abs(point.x),Math.abs(point.y))
    assert.ok(point.z>0&&point.z<1,'Rider behind the camera')
    const pos=camera.position
    if(n){
      const turn=oldQ.angleTo(camera.quaternion)
      if(turn>report.turn){report.turn=turn;report.where=[g.site,g.mode,g.cameraMode,n]}
      report.worstMove=Math.max(report.worstMove,pos.distanceTo(oldPosition))
    }
    report.head=Math.max(report.head,edge)
    report.ground=Math.min(report.ground,pos.y-g.ground(pos.x,pos.z))
    report.frames++;n++
    oldPosition.copy(pos);oldQ.copy(camera.quaternion)
  }
  function play(count,input){for(let i=0;i<Math.round(count/dt);i++){step(g,dt,input);frame()}}
  play(.67);g.jumpOrLaunch();play(6.26)
  g.toggleGuideFlight()
  for(let i=0;i<1500;i++){
    if(g.canLand&&Math.abs(g.dragon.z-g.destination.dragonZ)<250)break
    play(dt)
  }
  assert(g.canLand)
  g.callOrLand()
  while(g.mode!=='perched'&&n<2200)play(dt)
  assert.equal(g.mode,'perched')
  g.jumpOrLaunch();play(6.13)
  play(6,{climb:1,bank:.62*side})
  play(3.5,{climb:-1})
  play(1.7,{climb:1,bank:side})
  play(1.8,{climb:1,bank:-side})
}
hero.dispose()
console.log(report)
assert(report.head<.95&&report.ground>0)
assert(report.turn<.49&&report.worstMove<9)
