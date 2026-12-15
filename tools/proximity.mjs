// Pass under Sable's muzzle in both courtyards, with and without a jump.
// Use the posed jaw and head vertices, independently of camera blockers.
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {createDragon} from '../src/dragon/index.js'
import {CameraRig} from '../src/game/camera.js'
import {setup,step} from '../tests/world.mjs'
const hero=createDragon()
const hz=24,dt=1/hz,v=new Vector3(),last=new Vector3()
const jaw=[]
hero.root.traverse(m=>{
  if(m.isMesh&&/Mandible|Mask of Sable/.test(m.name))jaw.push(m)
})
const inspect=process.argv.includes('--inspect')
let samples=0,longest=0
const stats=[]
for(const approach of ['cross','meet'])for(const site of ['home','priory'])for(const jump of [false,true]){
  let closest=10,chest=10,samplesHere=0,hits=0,bump=0,worst
  const direction=site==='home'?1:-1
  const hz1=jump?1.93:1
  for(const [n,z] of [-3.25,-3.75,-4.28,-4.83,-5.21,-5.64,-6.12,-6.59,-7.14,-7.68].entries()){
    const g=setup({site,stage:site==='home'?0:1,intro:true})
    const camera=new PerspectiveCamera(59,1.6,.135,9600),rig=new CameraRig(camera,hero)
    const f=Object.create(g)
    Object.assign(f,{dt,camera,dragonHead:new Vector3(),dragonEye:new Vector3()})
    g._checkpoint(site);g.go('walk');g.firstPerson=true
    const side=n%2===0?-1:1
    g.player.set(direction*side*8.5,g.pad.y,g.dragon.z+direction*z)
    g.walkYaw=g.actorYaw=side*direction*Math.PI/2
    if(approach==='meet'){
      g.player.x=direction*side*(n*.39)
      g.player.z=g.dragon.z-direction*10.5
      g.walkYaw=g.actorYaw=direction>0?Math.PI:0
    }
    g.time=9.4+2.57*n
    const drive={z:1,run:jump}
    const limit=Math.ceil((approach==='meet'?7.4:17)*hz/(3.58*hz1))
    for(let i=-18;i<limit+35;i++){
      if(jump&&(i===12||i===28||i===limit+11))g.jumpOrLaunch()
      step(g,dt,i<0||i>=limit?{}:drive)
      hero.root.position.copy(g.dragon)
      hero.root.rotation.set(g.pitch,g.yaw,g.bank,'YXZ')
      hero.rider.position.copy(g.player);hero.rider.rotation.y=g.actorYaw
      hero.update(f)
      hero.root.updateMatrixWorld(true);hero.head.getWorldPosition(f.dragonHead)
      rig.compute(g,f)
      if(i<0)continue
      longest=Math.max(longest,f.dragonHead.distanceTo(last)*(i>0?1:0))
      last.copy(f.dragonHead)
      if(f.dragonHead.distanceToSquared(g.player)>12.25)continue
      const eye=camera.position,body=g.player
      let a=Infinity,b=Infinity
      for(const m of jaw){
        const attr=m.geometry.attributes.position
        for(let j=0;j<attr.count;j+=6){
          v.fromBufferAttribute(attr,j).applyMatrix4(m.matrixWorld)
          a=Math.min(a,v.distanceToSquared(eye))
          const dx=body.x-v.x,dz=body.z-v.z,dy=Math.max(0,v.y-body.y-1.56,body.y+.61-v.y)
          b=Math.min(b,dx*dx+dz*dz+dy*dy)
          samples++
        }
      }
      if(a<closest*closest){closest=Math.sqrt(a);worst=[z,i,g.localPlayer.toArray().map(t=>t.toFixed(2)).join(', ')]}
      chest=Math.min(chest,Math.sqrt(b))
      if(a<.19**2)hits++
      if(b<.234**2)bump++
      samplesHere++
    }
  }
  stats.push({approach,site,jump,closest:+closest.toFixed(4),chest:+chest.toFixed(4),hits,bump,samplesHere,worst})
}
hero.dispose()
console.table(stats)
console.log('Maximum muzzle step',longest.toFixed(4),'m. Vertex samples',samples)
if(!inspect)assert(longest<.29,'Sable turned too fast')
if(!inspect)for(const result of stats){
  assert.equal(result.hits,0,'First-person camera touched Sable')
  assert.equal(result.bump,0,'Heir crossed the lower jaw')
}
