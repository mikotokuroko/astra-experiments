import test from 'node:test'
import assert from 'node:assert/strict'
import {setup} from './world.mjs'
import {TICK,BOARD_TIME} from '../src/core/layout.js'

test('A rider can reach the step around either shoulder or hip on both courts',()=>{
  let paths=0,footfalls=0,invalid=0,example,peak=0,fastest
  for(const site of ['home','priory']){
    const g=setup()
    g._checkpoint(site)
    const {y,dragonZ:z}=g.pad
    for(let i=-11;i<=11;i++)for(let j=-13;j<=13;j++){
      const x=i*.436,dz=j*.428
      g.go('walk');g.mount=0;g.crouch=0
      g.player.set(x,y,z+dz)
      if(!g.fits(x,z+dz)||g.target()!=='sable')continue
      g.beginMount()
      paths++
      let px=x,pz=z+dz,blocked=false
      for(let k=0;k<Math.round((BOARD_TIME*.54+g.boarding.extra)/TICK);k++){
        g.step(TICK)
        const {x:tx,z:tz}=g.player
        const speed=Math.hypot(tx-px,tz-pz)/TICK
        if(peak<speed){peak=speed;fastest=[site,x,dz,tx,tz-z]}
        if(!g.fits(tx,tz)){
          blocked=true
          example??=[site,x,dz,tx,tz-z]
        }
        if(g.walk>.2)footfalls++
        px=tx;pz=tz
      }
      assert.ok(g.player.distanceTo(g.endPos)<1e-5)
      assert.equal(g.walk,0)
      if(blocked)invalid++
    }
  }
  const report={paths,footfalls,invalid,example,peak,fastest}
  console.log('Saddle approaches',JSON.stringify(report))
  assert.ok(paths>650)
  assert.equal(invalid,0)
  assert.ok(peak<6.91)
})

