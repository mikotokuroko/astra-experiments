// Actual membrane projection while the automatic launch and landing turn
// play out at ordinary cadence. No image-based deformation or proxy wings.
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Vector3,Quaternion} from 'three'
import {createDragon} from '../src/dragon/index.js'
import {riderSightline} from './rider-sightline.mjs'
import {CameraRig} from '../src/game/camera.js'
import {setup,step,until} from '../tests/world.mjs'
const snap=process.argv.includes('--snap'),reduced=process.argv.includes('--reduced')
const hero=createDragon(),hz=process.argv.includes('--slow')?15:30,dt=1/hz
const wings=hero.root.children.filter(m=>m.name.startsWith('Hand and arm membrane'))
const v=new Vector3(),world=new Vector3(),mvp=new Matrix4(),previous=new Quaternion()
const measures=new Map()
const rider=riderSightline(hero)
let blocked=0
function run(site,aspect,at,camMode=0){
  const g=setup({site,stage:site==='home'?0:1,intro:true})
  g.prefs.reduced=reduced
  const camera=new PerspectiveCamera(55,aspect,.135,9600)
  const rig=new CameraRig(camera)
  const f=Object.create(g)
  Object.assign(f,{dt,camera,snap,dragonHead:new Vector3()})
  g.enter(true);g.go('perched');g.mount=1;g.player.copy(g.dragon);g.cameraMode=camMode
  function frame(){
    hero.root.position.copy(g.dragon);hero.root.rotation.set(g.pitch,g.yaw,g.bank,'YXZ')
    hero.rider.position.copy(g.player);hero.rider.rotation.set(0,g.actorYaw,0);hero.update(f)
    hero.head.getWorldPosition(f.dragonHead);hero.root.updateMatrixWorld(true);rig.compute(g,f)
    const mode=g.mode,u=g.transition
    const speed=previous.angleTo(camera.quaternion)*hz
    previous.copy(camera.quaternion)
    if(!['takeoff','landing','settling'].includes(mode))return
    for(const [a,b,c,d,e,h] of g.air){
      const p=camera.position
      if(p.x>a&&p.x<b&&p.z>c&&p.z<d&&p.y>e&&p.y<h){
        if(++blocked<3)console.log('Camera obstructed',site,g.mode,u.toFixed(2),p.toArray(),[a,b,c,d,e,h])
        break
      }
    }
    const gate=mode==='landing'?Math.floor(u*10)*.1:0
    const id=mode+' '+gate.toFixed(1)
    if(!measures.has(id))measures.set(id,{frames:0,out:0,x:0,y:0,low:0,edge:0,worst:null,rate:0})
    const sample=measures.get(id)
    sample.frames++;sample.rate=Math.max(sample.rate,speed)
    let edge=0
    if(camMode===1)edge=rider.sample(camera,g)
    else for(const w of wings){
      mvp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(w.matrixWorld)
      const attr=w.geometry.attributes.position
      for(let j=0;j<attr.count;j+=3){
        v.fromBufferAttribute(attr,j).applyMatrix4(mvp)
        edge=Math.max(edge,Math.abs(v.x),Math.abs(v.y))
        sample.x=Math.max(sample.x,Math.abs(v.x));sample.y=Math.max(sample.y,v.y);sample.low=Math.min(sample.low,v.y)
      }
    }
    if(process.argv.includes('--trace')&&mode==='landing'&&u>.64&&Math.floor(hz*g.elapsed)%12===0)console.log(site,[u,g.yaw,g.dragon.x,g.dragon.y-g.approach.site.y,g.dragon.z-g.approach.site.dragonZ,camera.position.x,camera.position.y-g.approach.site.y,camera.position.z-g.approach.site.dragonZ,camera.fov,rig.origin.distanceTo(camera.position),edge].map(x=>+x.toFixed(2)).join(' '))
    if(edge>sample.edge){sample.edge=edge;sample.worst=[site,aspect,at,+u.toFixed(3)]}
    if(edge>1)sample.out++
  }
  function iterate(end,limit){
    for(let i=0;i<limit*hz&&!end();i++){step(g,dt);frame()}
    assert.ok(end())
  }
  iterate(()=>g.elapsed>.91,1)
  g.jumpOrLaunch()
  iterate(()=>g.mode==='flying'&&g.elapsed>.45,7)
  g.toggleGuideFlight()
  // Skip only the distant stretch. Draw the final hundred metres so the
  // chase damper enters the landing from the actual moving flight camera.
  const incoming=()=>Math.abs(g.dragon.z-g.destination.dragonZ)
  until(g,()=>incoming()<at+104,55)
  iterate(()=>!!g.canLand&&incoming()<=at,6)
  g.callOrLand();assert.equal(g.mode,'landing')
  iterate(()=>g.mode==='perched',25)
}
const short=process.argv.includes('--short')
const view=process.argv.includes('--profile')?3:process.argv.includes('--distant')?2:process.argv.includes('--near')?1:0
for(const site of ['home','priory'])for(const aspect of short?[1.6]:[1.6,16/9,4/3])for(const distance of short||snap||reduced?[302]:[304,275,201,161]){
  run(site,aspect,distance,view)
}
let out=0,frames=0
for(const [name,m] of measures){
  console.log(name,m.out+'/'+m.frames,'x',m.x.toFixed(2),'vertical',m.low.toFixed(2),m.y.toFixed(2),'rad/s',m.rate.toFixed(2),m.worst.join(' '))
  out+=m.out;frames+=m.frames
}
console.log({out,frames,blocked});hero.dispose()
if(view===1){
  console.log(rider.report)
  assert.equal(rider.report.blocked,0,'A membrane blocked the view of the rider')
  assert(rider.report.nearest>.31,'A membrane passed too close to the camera')
}
assert.equal(out,0,view===1?'The rider left the near frame':'A wing left the chase frame')
assert.equal(blocked,0,'The camera crossed a solid flight obstacle')

