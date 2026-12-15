import test from 'node:test'
import assert from 'node:assert/strict'
import {randomSource,within,angle} from '../src/core/math.js'
import {PRIORY,WORLD_RADIUS,TICK} from '../src/core/layout.js'
import {setup,input,step,until} from './world.mjs'

function airborne(site,x,y,z,heading){
  const g=setup({site,intro:true,stage:6})
  g.enter()
  g.go('flying')
  g.mount=g.flight=1
  g.dragon.set(x,y,z)
  g.lastSafe.copy(g.dragon)
  g.speed=36
  g.yaw=heading??g.pad.yaw
  return g
}

test('Steep dives, forced climb, altitude ceiling and skimming the reservoir',()=>{
  const g=airborne('home',0,907,380)
  step(g,5,{throttle:1,climb:-1})
  assert.ok(g.speed>51&&g.speed<65)
  assert.ok(g.pitch<-.84&&g.pitch>-1.08)
  const fast=g.speed
  step(g,3.12,{throttle:-1})
  assert.ok(g.speed<fast-9)
  step(g,3,{climb:1,throttle:1})
  assert.ok(g.pitch>.62&&g.pitch<.82)
  const shore=airborne('home',0,83,-110)
  step(shore,8.6,{throttle:1,climb:-1})
  assert.ok(shore.dragon.y>=3.59&&shore.dragon.y<12)
  assert.ok(shore.progress.visited.includes('lake'))
  const high=airborne('home',0,921,210)
  step(high,14,{throttle:1,climb:1})
  assert.ok(high.dragon.y<1010.01&&high.dragon.y>921)
  assert.ok(high.progress.visited.includes('peaks'))
})

test('Banks ease over time, recover toward level and override the guide',()=>{
  const g=airborne('home',0,513,280)
  g.toggleGuideFlight()
  step(g,.05,{bank:1})
  assert.ok(!g.guided&&g.bank>0&&g.bank<.3)
  step(g,1.7,{bank:1})
  assert.ok(g.bank>.87&&g.bank<1.04&&g.yaw>.6)
  step(g,2.4,{bank:-1})
  assert.ok(g.bank<-.87&&g.bank>-1.04&&g.yawRate<0)
  step(g,2.3)
  assert.ok(Math.abs(g.bank)<.025)
  const before=g.speed
  g.glide=true
  step(g,7)
  assert.ok(g.speed<before&&g.pitch<-.03&&g.flap<.01)
})

test('Late passes leave room for the lake steps and both cloister arches',()=>{
  for(const [x,y,dz,yaw,bank] of [[0,4.3,28,0,0],[-22,12.9,28,.294,-.39],[22,12.9,28,-.294,.39],[0,6.8,34,0,.8]]){
    const g=airborne('home',x,y,PRIORY.dragonZ+dz,yaw)
    g.bank=bank
    assert.equal(g.canLand,null)
    g.callOrLand()
    assert.equal(g.mode,'flying')
    g.toggleGuideFlight()
    until(g,c=>c.canLand?.id==='priory'&&!c.guided,90)
    g.callOrLand()
    assert.equal(g.mode,'landing')
    until(g,c=>c.mode==='settling',16)
    assert.equal(g.site,'priory')
  }
  for(const [x,y,dz] of [[0,13,28],[0,4.3,47],[-7,12.9,28],[7,12.9,28]]){
    const g=airborne('home',x,y,PRIORY.dragonZ+dz,Math.atan2(x,dz))
    assert.equal(g.canLand?.id,'priory')
  }
})

test('River guide recovers after overshoots, high passes and missed approaches',()=>{
  const starts=[[0,222,-415],[0,224,-580],[0,221,-729],[0,270,-1200],[0,950,650],[0,950,-870],[-320,626,-320],
    [-1287,505,-280],[401,350,-660],[121,94,-601],[0,70,510],[160,315,705],[1047,630,80]]
  for(const site of ['home','priory'])for(const position of starts){
    const g=airborne(site,...position)
    if(g.ground(position[0],position[2])>position[1]-3)continue
    g.toggleGuideFlight()
    until(g,c=>c.canLand?.id===g.destId&&!c.guided,90)
    assert.equal(g.canLand.id,g.destId)
    g.callOrLand();step(g,.3);g.escape()
    assert.equal(g.mode,'flying')
    assert.equal(g.guided,false)
    assert.ok(g.vy>0)
  }
})

test('The valley turns the player inward and restores finite flight after invalid coordinates',()=>{
  const g=airborne('home',0,505,-WORLD_RADIUS+118)
  step(g,8,{throttle:1})
  assert.ok(Math.hypot(g.dragon.x,g.dragon.z)<WORLD_RADIUS)
  assert.ok(Math.abs(g.yaw)>1.5)
  const safe=g.lastSafe.clone()
  g.dragon.x=NaN
  g.step(TICK,input)
  assert.ok(Number.isFinite(g.dragon.lengthSq()))
  assert.ok(safe.distanceTo(g.dragon)<.01)
})

test('Assisted landings clear the ground and the occupied wall volumes across seeded entry conditions',t=>{
  const random=randomSource(0x21681)
  for(const site of ['home','priory']){
    const g=airborne(site,0,340,-510)
    const s=g.destination,prev=g.dragon.clone()
    let count=0,fastest=0,peakYaw=0,lowest=Number.POSITIVE_INFINITY
    for(let k=0;k<4000;k++){
      g.go('flying')
      const x=(random()*2-1)*140,dy=(random()*2-1)*170,z=28+random()*278
      g.dragon.set(x,s.y+dy,s.dragonZ+s.dir*z)
      g.pitch=random()*1.66-.96;g.speed=13+random()*50
      g.yaw=Math.atan2(x,g.dragon.z-s.dragonZ)+(random()*2-1)*1.53
      if(g.ground(g.dragon.x,g.dragon.z)>g.dragon.y-3.5||g.canLand!==s)continue
      if(g.air.some(b=>within(g.dragon.x,g.dragon.z,b,4)&&g.dragon.y>b[4]-7.8&&g.dragon.y<b[5]+3.55))continue
      count++
      g.callOrLand()
      // This test samples a scripted approach at 30 Hz. Journey.test also
      // exercises real-time transitions at the simulation rate of 120 Hz.
      const dt=1/30
      while(g.mode==='landing'){
        const heading=g.yaw
        prev.copy(g.dragon)
        g.step(dt,input)
        const p=g.dragon
        fastest=Math.max(fastest,prev.distanceTo(p)/dt)
        peakYaw=Math.max(peakYaw,Math.abs(angle(g.yaw-heading))/dt)
        if(Math.abs(p.z-s.dragonZ)>21)lowest=Math.min(lowest,p.y-g.ground(p.x,p.z))
        assert.ok(!g.air.some(b=>within(p.x,p.z,b,3.45)&&p.y>b[4]-7.8&&p.y<b[5]-.01))
      }
      assert.equal(g.mode,'settling')
    }
    assert.ok(count>850)
    assert.ok(lowest>=3.48&&fastest<65&&peakYaw<3)
    t.diagnostic(s.name+' · '+count+' approaches, '+lowest.toFixed(2)+' m minimum clearance outside apron, '+fastest.toFixed(2)+' m/s maximum')
  }
})

test('A bank outside the bridge pier never pins Sable against the roadway',()=>{
  for(const side of [-1,1]){
    const g=airborne('home',0,52,144,-.33*side)
    g.pitch=-.16;g.speed=42;g.throttle=45;g.elapsed=2
    let stationary=0,peak=0
    for(let i=0;i<30*10;i++){
      const t=i/30,x=g.dragon.x,z=g.dragon.z
      const bank=t<2?0:t<4.7?-side:t<7?side:-.6*side
      step(g,1/30,{bank,throttle:t<4?1:0,climb:t<3?-.81:t<5.4?.21:t<9?-.98:.66})
      stationary=g.dragon.x===x&&g.dragon.z===z?stationary+1:0
      peak=Math.max(peak,stationary)
      const p=g.dragon
      assert.ok(!g.air.some(b=>within(p.x,p.z,b,3.9)&&p.y+7.7>b[4]&&p.y-3.5<b[5]))
    }
    assert.ok(peak<30,'A recovery turn lasted longer than one second')
    assert.ok(Math.abs(g.dragon.x)>100,'Flight did not escape the pier')
  }
})

test('A cancelled approach can leave the outer collision margin in the direction of open water',()=>{
  const g=airborne('home',62.06,66.7,17.4,Math.PI*.5)
  step(g,.39,{climb:-.2})
  assert.ok(g.dragon.x<53)
  assert.ok(g.dragon.y<72)
})
