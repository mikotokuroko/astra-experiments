// Sample guided flight through the live game at twelve frames per simulated
// second. The camera and dragon coordinates come entirely from the game.
// Run against the local build using ORREL_URL or the default launcher URL.
import assert from 'node:assert/strict'
import {browserSession} from './browser.mjs'
const {page,launch,shot,close,errors,failed}=await browserSession({url:process.env.ORREL_URL||'http://127.0.0.1:8749/',width:920,height:560})
async function tick(seconds,until=''){
  return await page.evaluate(({seconds,until})=>{
    const {game:g,ui,draw,ctx,world}=window.orrel
    const keys=ui.sample()
    let i=0
    while(i<Math.round(seconds*120)){
      if(until!==''&&(until===g.mode||until===g.focus))break
      g.step(1/120,keys);i++
    }
    draw(Math.max(.008,Math.min(.1,seconds)),seconds>.2)
    const terrain=world.terrain
    const s=terrain.surface(g.dragon.x,g.dragon.z)
    const p=ctx.camera.position
    return {p:p.toArray().map(Math.round),d:g.dragon.toArray().map(Math.round),mode:g.mode,focus:g.focus,quality:ctx.quality,clear:g.dragon.y-s,camera:p.y-terrain.surface(p.x,p.z),land:g.canLand?.id}
  },{seconds,until})
}
try {
  await launch()
  await page.evaluate(()=>window.orrel.freeze())
  await page.locator('#begin').click()
  assert.equal((await tick(28,'walk')).mode,'walk')
  await page.keyboard.down('w')
  assert.equal((await tick(5,'sable')).focus,'sable')
  await page.keyboard.up('w')
  await page.keyboard.press('e')
  assert.equal((await tick(4,'perched')).mode,'perched')
  await page.keyboard.press('Space')
  assert.equal((await tick(7,'flying')).mode,'flying')
  await page.keyboard.press('g')
  let i=0,under=false,overLake=false,minClear=1e5,minCam=1e5,arrived=false
  for(;i<450;i++){
    const state=await tick(1/12)
    // A short consecutive sequence supplements the two-second views.
    if(i%24===0||i>=76&&i<=80){
      console.log(i,state.p,state.d,state.quality)
      await shot('tools/terrain/qa/motion/'+i+'.jpg')
    }
    assert.equal(state.mode,'flying')
    const [x,y,z]=state.d
    if(Math.abs(x)<50&&Math.abs(z)<3&&y<82)under=true
    if(z<-137&&y<75)overLake=true
    minClear=Math.min(minClear,state.clear)
    minCam=Math.min(minCam,state.camera)
    if(state.land==='priory'){
      await shot('tools/terrain/qa/motion/landing.jpg')
      arrived=true;break
    }
  }
  console.log({samples:i+1,under,overLake,minClear,minCam,arrived,errors,failed})
  assert.ok(under&&overLake&&minClear>3&&minCam>0&&arrived)
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
} finally {await close()}
