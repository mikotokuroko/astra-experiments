// Public movement on the 120 Hz Journey clock. Sample the moving camera,
// support and ankle positions against the authored opaque Priory geometry.
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Ray} from 'three'
import {setup,input,world} from '../tests/world.mjs'
import {angle,clamp} from '../src/core/math.js'
import {sanitise} from '../src/core/save.js'
import {CameraRig} from '../src/game/camera.js'
import {createDragon} from '../src/dragon/index.js'

const {priory}=world
const v=()=>new Vector3(),xyz=p=>p.toArray().map(n=>+n.toFixed(3))
const step=1/120,hero=createDragon(),records=[],counts={}
const report={frames:0,walk:0,first:0,rays:0,blocked:0,floor:0,noFloor:0,ceiling:0,lowest:100,near:50,heelSpeed:0,stairHeel:0,bodySpeed:0,cameraSpeed:0}
const grid=new Map(),code=(i,j)=>i+1000*j
priory.root.updateMatrixWorld(true)
priory.root.traverse(m=>{
  if(!m.isMesh||m.material.transparent||m.material.name.endsWith('ivy')||m.parent.name.includes('ninth'))return
  const geo=m.geometry,pos=geo.attributes.position,index=geo.index
  const read=(a,j)=>a.fromBufferAttribute(pos,index?index.getX(j):j).applyMatrix4(m.matrixWorld)
  const a=v(),b=v(),c=v()
  for(let i=0;i<(index?.count??pos.count);i+=3){
    read(a,i);read(b,i+1);read(c,i+2)
    const west=Math.max(17,Math.floor(Math.min(a.x,b.x,c.x)))
    const east=Math.min(35,Math.floor(Math.max(a.x,b.x,c.x)))
    const north=Math.max(-752,Math.floor(Math.min(a.z,b.z,c.z)))
    const south=Math.min(-724,Math.floor(Math.max(a.z,b.z,c.z)))
    const lo=Math.min(a.y,b.y,c.y),hi=Math.max(a.y,b.y,c.y)
    if(east<west||south<north||hi< -1||lo>17)continue
    const tri={a:a.clone(),b:b.clone(),c:c.clone(),label:m.material.name,lo,hi}
    for(let x=west;x<=east;x++)for(let z=north;z<=south;z++){
      const key=code(x,z)
      if(!grid.has(key))grid.set(key,[])
      grid.get(key).push(tri)
    }
  }
})
const ray=new Ray(),p=v(),q=v(),dest=v()
let id=0
function closest(a,b,min=.02){
  ray.origin.copy(a);ray.direction.subVectors(b,a)
  const d=ray.direction.length(),n=Math.ceil(d*9)
  const low=Math.min(a.y,b.y),high=Math.max(a.y,b.y)
  let label='',point,hit=d,last=-1
  ray.direction.normalize()
  id++
  for(let k=0;k<=n;k++){
    p.lerpVectors(a,b,k/n)
    const key=code(Math.floor(p.x),Math.floor(p.z))
    if(key===last)continue
    last=key
    const batch=grid.get(key)
    if(!batch)continue
    for(const t of batch){
      if(t.seen===id||t.hi<low||t.lo>high)continue
      t.seen=id
      if(!ray.intersectTriangle(t.a,t.b,t.c,false,q))continue
      const dist=q.distanceTo(a)
      if(dist>min&&dist<hit){
        hit=dist;label=t.label;point=q.clone()
      }
    }
  }
  return label?{distance:hit,label,at:xyz(point)}:null
}
function issue(reason,hit,g,camera){
  const label=reason+' '+(hit?.label||'')
  counts[label]=(counts[label]||0)+1
  if(counts[label]<4)records.push({reason,label:hit?.label||'-',x:xyz(g.player).join(' '),camera:xyz(camera.position).join(' '),hit:hit?.at.join(' ')})
}
const hz=60,dt=1/hz
for(const run of [false,true])for(const first of [false,true]){
  const g=setup({site:'priory',stage:1,intro:true})
  const camera=new PerspectiveCamera(55,1.6,.135,9600),rig=new CameraRig(camera,hero)
  const f=Object.create(g)
  const last=v(),prev=v(),foot0=[v(),v()]
  let wasChecking=false,counter=0
  Object.assign(f,{dt,camera,dragonHead:v(),dragonEye:v()})
  g.enter()
  g.firstPerson=first
  function tick(command={}) {
    g.step(step,{...input,...command})
    if(++counter%(120/hz))return
    const checking=g.mode==='walk'&&g.player.x>=20.2
    f.heightAt=checking&&g.player.x>22?priory.heightAt:null
    hero.root.position.copy(g.dragon)
    hero.root.rotation.set(g.pitch,g.yaw,g.bank,'YXZ')
    hero.rider.position.copy(g.player);hero.rider.rotation.y=g.actorYaw
    hero.update(f);hero.head.getWorldPosition(f.dragonHead)
    rig.compute(g,f)
    report.frames++
    if(checking){
      report.walk++
      if(first)report.first++
      report.lowest=Math.min(report.lowest,g.player.y)
      if(wasChecking){
        report.cameraSpeed=Math.max(report.cameraSpeed,camera.position.distanceTo(last)/dt)
        report.bodySpeed=Math.max(report.bodySpeed,g.player.distanceTo(prev)/dt)
      }
      for(let i=0;i<hero.heirFeet.length;i++){
        hero.heirFeet[i].getWorldPosition(dest)
        if(wasChecking&&Math.abs(dest.y-foot0[i].y)/dt>report.heelSpeed){
          report.heelSpeed=Math.abs(dest.y-foot0[i].y)/dt
          report.heel=[i,run,first,xyz(foot0[i]),xyz(dest),xyz(g.player),g.gait,g.walk,g.actorYaw]
        }
        if(wasChecking&&g.player.y<8.96&&g.player.y>0)report.stairHeel=Math.max(report.stairHeel,Math.abs(dest.y-foot0[i].y)/dt)
        foot0[i].copy(dest)
      }
      const a=g.player.clone(),b=g.player.clone()
      a.y+=.204;b.y-=.25
      const contact=closest(a,b)
      report.floor++
      if(!contact||Math.abs(contact.distance-.204)>.136){report.noFloor++;issue('tread',contact,g,camera)}
      a.y+=1.715
      const overhead=closest(b.set(g.player.x,g.player.y+.235,g.player.z),a)
      if(overhead){report.ceiling++;issue('clearance',overhead,g,camera)}
      if(!first){
        for(const h of [1.151,1.589]){
          dest.copy(g.player);dest.y+=h
          report.rays++
          report.near=Math.min(report.near,camera.position.distanceTo(dest))
          const hit=closest(camera.position,dest,.134)
          if(hit){report.blocked++;issue('blocked '+h,hit,g,camera)}
        }
      }
    }
    wasChecking=checking
    last.copy(camera.position);prev.copy(g.player)
  }
  function to(x,z){
    const dx=x-g.player.x,dz=z-740-g.player.z
    const yaw=Math.atan2(-dx,-dz)
    let n=0
    while(Math.abs(angle(yaw-g.walkYaw))>.0001){
      tick({look:clamp(angle(yaw-g.walkYaw)/(2.03*step),-1,1)})
      assert.ok(++n<800)
    }
    const ahead=()=>Math.hypot(x-g.player.x,z-740-g.player.z)
    for(let i=0;ahead()>.036;i++){
      assert(i<1680,'Route blocked at '+xyz(g.player)+' near '+[x,z])
      tick({z:1,run})
    }
  }
  for(const stop of [[-4.8,-3.7],[10,-3.7],[10,-1.57],[26.12,-1.57],[26.12,8.79],[30.09,8.79],[30.09,-2.172],[29.29,-4.08]])to(...stop)
  assert.equal(g.focus,'votive')
  g.interact();assert.equal(g.mode,'reading')
  for(let i=0;i<62;i++)tick()
  g.interact()
  const saved=sanitise({progress:g.progress}).progress
  assert.ok(saved.read.includes('votive')&&saved.visited.includes('chapel'))
  assert.equal(saved.stage,1)
  for(const stop of [[30.24,-1.03],[30.24,8.753],[26.13,8.753],[26.13,-1.457],[10,-1.457]])to(...stop)
  assert.equal(g.player.y,9)
}
// Sweep the help bearings from edge and interior locations on the
// actual navigation rectangles, without assigning a direction in game.
const guide=setup({site:'priory',stage:1,intro:true})
guide.enter()
const stuck=[]
report.guided=0
for(const [x0,x1,z0,z1] of priory.bounds.filter(b=>b[1]>22.62)){
  const nx=Math.ceil((x1-x0)/.213),nz=Math.ceil((z1-z0)/.213)
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz
    if(!guide.fits(x,z)||x<22.64)continue
    const p=guide.player
    p.set(x,priory.heightAt(x,z),z)
    report.guided++
    for(let i=0;guide.onStair;i++){
      if(i>740){stuck.push([[x,z],xyz(p),guide.waypoint]);break}
      const [u,,v]=guide.waypoint
      const dist=Math.hypot(u-p.x,v-p.z)
      p.x+=.049*(u-p.x)/dist
      p.z+=.049*(v-p.z)/dist
      p.y=priory.heightAt(p.x,p.z)
      if(!guide.fits(p.x,p.z)){stuck.push([[x,z],xyz(p),guide.waypoint]);break}
    }
  }
}
if(stuck.length)console.log('Unreachable',stuck.length,stuck.slice(0,3))
assert.equal(stuck.length,0)
hero.dispose()
console.log(report,counts)
if(records.length)console.table(records.slice(0,18))
assert.equal(report.blocked+report.noFloor+report.ceiling,0)
assert.ok(report.near>.611)
assert.ok(report.heelSpeed<7.3)
assert.ok(Math.abs(report.lowest+.12)<.00001)

