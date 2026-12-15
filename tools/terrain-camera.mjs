// Dive, level out and reverse close to the ravine or a lake headland.
// Include the same rock scans, crown allowances and shelf raster as WebGL.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {buildEscarpments} from '../src/world/terrain/stone.js'
import {resolveForest} from '../src/world/terrain/canopy.js'
import {readBands} from '../src/world/terrain/walls.js'
import {CameraRig} from '../src/game/camera.js'
import {createDragon} from '../src/dragon/index.js'
import {setup,step,world} from '../tests/world.mjs'

const trace=process.argv.includes('--trace')
const rate=process.argv.includes('--slow')?15:process.argv.includes('--dense')?60:30
const data=world.terrain
data.scans=(await new GLTFLoader().parseAsync(readFileSync('public/assets/models/scans/crags.glb').buffer,'')).scene
data.bands=readBands(readFileSync('public/assets/textures/terrain/ledges.bin').buffer)
const escarpments=buildEscarpments({materials:{rock:{},moss:{}}},data,new T.Group())
const survey=resolveForest(data,escarpments.surface,escarpments.anchor)
data.surface=survey.surface
const wings=process.argv.includes('--wings')
const hero=wings||process.argv.includes('--hero')?createDragon():{root:new T.Group()}
const web=hero.root.children.filter(m=>m.name.startsWith('Hand and arm membrane'))
if(wings)assert.equal(web.length,2)
let tested=0,buried=0,brushed=0,buriedFrames=0
const dt=1/rate,cam=new T.PerspectiveCamera(58,1.6,.135,9600)
const p=new T.Vector3(),a=new T.Vector3(),last=new T.Vector3(),rotation=new T.Quaternion()
const scenarios=[
  [0,29,413,-1.21],[0,62,415,1.32],[0,36,243,-.79],[0,51,282,.94],
  [0,52,144,-.33],[0,12,141,.25],[0,31,-102,-1.09],[0,19,-149,.78],
  [-97,54,-239,1.34],[113,12,-293,-1.56],[-231,35,-653,1.96],
  [103,47,-487,-.25],[-112,32,-424,.2],[2,31,-941,-1.49],
  [120,159,384,-2.04],[8,168,432,-2.92]
]
let frames=0,stoneHits=0,hillHits=0,solidHits=0,lineHits=0,canopyHits=0
const worst={}
const round=p=>p.toArray().map(v=>+v.toFixed(2))
for(let j=0;j<scenarios.length;j++)for(let view=0;view<4;view++){
  if(trace&&(j!==0||view!==2)||wings&&view!==0)continue
  const [x,y,z,yaw]=scenarios[j],g=setup({intro:true,site:'home',stage:1})
  g.enter(true);g.go('flying');g.flight=g.mount=1;g.elapsed=2
  g.dragon.set(x,Math.max(y,g.ground(x,z)+10),z);g.player.copy(g.dragon)
  g.yaw=yaw;g.pitch=-.16;g.speed=42;g.throttle=45;g.cameraMode=view
  g.lastSafe.copy(g.dragon)
  cam.aspect=j%3===0?1.31:1.6
  const rig=new CameraRig(cam,hero)
  rig.yaw=g.yaw;rig.tilt=g.pitch*.65
  const f=Object.assign(Object.create(g),{dt,camera:cam,dragonHead:new T.Vector3()})
  let station=0
  const trial=(name,v,t)=>{
    if(v>=(worst[name]?.v??Infinity))return
    worst[name]={v:+v.toFixed(4),j,view,t:+t.toFixed(3),d:round(g.dragon),c:round(cam.position)}
  }
  for(let i=0;i<rate*16;i++){
    const t=i*dt,side=j%2===0?-1:1
    const bank=t<2?0:t<4.7?side:t<7?-side:t<10?.6*side:t<12?-1:1
    const wasX=g.dragon.x,wasZ=g.dragon.z
    step(g,dt,{bank,throttle:t<4?1:0,climb:t<3?-.81:t<5.4?.21:t<9?-.98:t<11?.66:-.7})
    station=wasX===g.dragon.x&&wasZ===g.dragon.z?station+dt:0
    trial('negativeStation',-station,t)
    if(i>rate*7&&i<rate*10){g.freeYaw=1.57*Math.sin(t*4.19-7*4.19);g.freePitch=.22}
    hero.root.position.copy(g.dragon)
    hero.root.rotation.set(g.pitch,g.yaw,g.bank,'YXZ')
    if(hero.update){
      hero.rider.position.copy(g.player);hero.rider.rotation.y=g.actorYaw
      hero.update(f);hero.head.getWorldPosition(f.dragonHead)
    }
    if(wings){
      const start=buried
      hero.root.updateMatrixWorld(true)
      for(const m of web){
        const pos=m.geometry.attributes.position
        for(let k=0;k<pos.count;k++){
          p.fromBufferAttribute(pos,k).applyMatrix4(m.matrixWorld)
          const h=p.y-escarpments.surface(p.x,p.z)
          trial('webRock',h,t)
          if(h<0)buried++
          const leaf=p.y-g.ground(p.x,p.z)
          trial('webCanopy',leaf,t)
          if(leaf<0)brushed++
          tested++
        }
      }
      if(buried>start)buriedFrames++
    }
    rig.compute(g,f)
    const c=cam.position
    const raw=c.y-data.height(c.x,c.z),hard=c.y-escarpments.surface(c.x,c.z),soft=c.y-g.ground(c.x,c.z)
    frames++
    trial('relief',raw,t);trial('hard',hard,t);trial('canopy',soft,t)
    if(i){
      trial('negativeTravel',-last.distanceTo(c),t)
      trial('negativeTurn',-cam.quaternion.angleTo(rotation),t)
    }
    rotation.copy(cam.quaternion)
    p.copy(g.dragon);p.y+=3.1
    trial('saddle',p.distanceTo(c),t)
    if(rig.cowl)rig.cowl.getWorldPosition(p)
    p.project(cam)
    trial('viewMargin',Math.min(1-Math.abs(p.x),1-Math.abs(p.y)),t)
    if(raw<.2)hillHits++
    if(hard<.2)stoneHits++
    if(soft<.2)canopyHits++
    if(g.air.some(b=>c.x>b[0]&&c.x<b[1]&&c.z>b[2]&&c.z<b[3]&&c.y>b[4]&&c.y<b[5])){
      solidHits++;trial('wall',0,t)
    }
    a.copy(g.dragon);a.y+=3.1
    let nearest=Infinity
    for(let n=1;n<16;n++){
      p.lerpVectors(a,c,n/16)
      nearest=Math.min(nearest,p.y-escarpments.surface(p.x,p.z))
    }
    trial('sightline',nearest,t)
    if(nearest<.14)lineHits++
    if(trace&&t>3.98&&t<7.51&&i%Math.max(1,Math.floor(rate/15))===0)
      console.log(t.toFixed(2),round(g.dragon).join(' '),g.yaw.toFixed(2),g.speed.toFixed(1),round(c).join(' '),
        c.distanceTo(last).toFixed(1),a.distanceTo(c).toFixed(1),nearest.toFixed(1))
    last.copy(c)
  }
}
hero.dispose?.()
if(wings)console.log({tested,buried,brushed,buriedFrames})
console.log({rate,frames,hillHits,stoneHits,canopyHits,solidHits,lineHits})
for(const [k,v] of Object.entries(worst))console.log(k,JSON.stringify(v))
if(process.argv.includes('--strict')){
  if(wings){assert.equal(buriedFrames,0);assert.equal(brushed,0)}
  assert.ok(worst.viewMargin.v>.02,'Rider left the frame')
  assert.ok(worst.negativeStation.v>-1.3,'Contact trapped Sable against a wall')
  assert.equal(canopyHits,0)
  assert.equal(stoneHits,0)
  assert.equal(solidHits,0)
  assert.equal(hillHits,0)
  assert.equal(lineHits,0)
}
