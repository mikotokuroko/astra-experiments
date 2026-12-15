// Replay selected manual-flight stress paths with the normal camera and
// all scene passes. Only the starting position and control trace are set.
import assert from 'node:assert/strict'
import {browserSession} from './browser.mjs'
const {page,launch,shot,close,failed,errors}=await browserSession({
  url:process.env.ORREL_URL||'http://127.0.0.1:8749/',width:1080,height:675})
const tests=[
  [4,1,0,52,144,-.33,[4.2,4.84,5.14,8.8,9.03,9.17,9.23,9.37,9.6,9.9,10.2]],
  [0,2,0,29,413,-1.21,[4.4,4.8,5.2,5.55,6,7.97,8.13,8.3,8.5]],
  [15,1,8,168,432,-2.92,[7.7,8.3,8.8,9.2,9.43,9.6,9.9]]
]
try{
  await launch()
  await page.locator('#begin').click()
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>window.orrel.audio.stats().ready)
  let index=0
  for(const [scenario,view,x,y,z,yaw,times] of tests){
    await page.evaluate(({scenario,view,x,y,z,yaw})=>{
      const {game:g,ctx,rig,freeze}=window.orrel
      freeze()
      g._checkpoint('home');g.go('flying');g.time=0;g.flight=g.mount=1;g.elapsed=2
      g.prefs.hud=false
      g.dragon.set(x,Math.max(y,g.ground(x,z)+10),z);g.player.copy(g.dragon)
      g.yaw=yaw;g.pitch=-.16;g.speed=42;g.throttle=45;g.cameraMode=view
      g.lastSafe.copy(g.dragon)
      rig.yaw=yaw;rig.tilt=g.pitch*.65;rig.initial=true
      ctx.selectPreset('high')
      window.cursor=0
    },{scenario,view,x,y,z,yaw})
    for(const at of times){
      const result=await page.evaluate(({at,scenario})=>{
        const {game:g,rig,draw,ctx}=window.orrel
        const side=scenario%2===0?-1:1
        while(window.cursor<=Math.round(at*30)){
          const i=window.cursor++,t=i/30
          const bank=t<2?0:t<4.7?side:t<7?-side:t<10?.6*side:t<12?-1:1
          const input={x:0,z:0,look:0,tilt:0,run:false,bank,throttle:t<4?1:0,climb:t<3?-.81:t<5.4?.21:t<9?-.98:t<11?.66:-.7}
          for(let j=0;j<4;j++)g.step(1/120,input)
          if(i>210&&i<300){g.freeYaw=1.57*Math.sin(t*4.19-7*4.19);g.freePitch=.22}
          draw(1/30,false)
        }
        const p=rig.cowl.getWorldPosition(g.player.clone()).project(ctx.camera)
        const round=p=>p.toArray().map(n=>+n.toFixed(2)).join(',')
        return [round(g.dragon),round(ctx.camera.position),round(p)]
      },{at,scenario})
      const id=String(index++).padStart(2,'0')
      console.log(id,scenario,at,...result)
      await shot('.cache/review/lens/lens-'+id+'.jpg')
    }
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
}finally{await close()}
