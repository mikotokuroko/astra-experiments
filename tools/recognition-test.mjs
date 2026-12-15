import {Vector3} from 'three'
import assert from 'node:assert/strict'
import {createDragon} from '../src/dragon/index.js'
import {setup,step} from '../tests/world.mjs'
const hero=createDragon(),skull=hero.root.getObjectByName('Atlas')
const p=new Vector3(),dir=new Vector3(),pos=new Vector3()
const hz=30,dt=1/hz,deg=180/Math.PI
const metric=()=>({samples:0,angle:0,yaw:0,tilt:0,low:10,high:0})
const opening=metric(),moving=metric(),ready=metric()
const track=[]
for(const delay of [0,2.76,9.43,14.11,22.9,36.21]){
  const g=setup()
  step(g,delay);g.enter()
  const f=Object.assign(Object.create(g),{dt,dragonHead:new Vector3()})
  hero.root.position.copy(g.dragon)
  for(let n=-18*hz;n<=5*hz;n++){
    const t=n/hz
    step(g,dt,{z:t>=.73&&g.focus!=='sable'?1:0})
    hero.rider.position.copy(g.player)
    hero.rider.rotation.y=g.actorYaw
    hero.update(f)
    if(n<0)continue
    hero.head.getWorldPosition(f.dragonHead)
    const s=t<.73?opening:g.focus==='sable'&&t>=2.91?ready:moving
    pos.set(0,0,0).applyMatrix4(skull.matrixWorld)
    dir.set(0,0,-1).transformDirection(skull.matrixWorld)
    p.copy(g.player);p.y+=1.58;p.sub(pos).normalize()
    const a=p.angleTo(dir)*deg
    const tilt=(Math.asin(dir.y)-Math.asin(p.y))*deg
    dir.y=p.y=0
    const yaw=p.angleTo(dir)*deg
    const height=f.dragonHead.y-g.pad.y
    s.samples++;s.angle=Math.max(s.angle,a)
    s.yaw=Math.max(s.yaw,yaw);s.tilt=Math.max(s.tilt,Math.abs(tilt))
    s.low=Math.min(s.low,height);s.high=Math.max(s.high,height)
    if(delay===0&&n%12===0)track.push([t,...[a,yaw,tilt,height].map(x=>+x.toFixed(2)),g.focus])
  }
}
console.log({opening,moving,ready})
if(process.argv.includes('--trace'))console.table(track)
hero.dispose()
assert.ok(ready.samples>320)

for(const phase of [opening,moving,ready]){
  assert.ok(phase.angle<5,'The head turns away from the returning heir')
}
assert.ok(ready.high<opening.low-.4,'The acknowledgment should include a visible nod')
