// Bring the restored hall into view from the air and report first-use
// allocations during the landing. No browser wall-clock speed claim here.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {browserSession} from './browser.mjs'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,launch,close,failed,errors}=await browserSession({url,width:1440,height:900,pixel:2})
try{
  await launch()
  await page.locator('#begin').click()
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>window.orrel.audio.stats().ready)
  const data=await page.evaluate(async()=>{
    const {ctx,game:g,rig,draw,freeze}=window.orrel
    freeze()
    const r=ctx.renderer,method=r.renderBufferDirect,newObjects=[],seen=new Set()
    r.renderBufferDirect=function(camera,scene,geometry,material,object,group){
      const tex=r.info.memory.textures,programs=r.info.programs.length
      method.apply(this,arguments)
      if(material.map?.name)seen.add(material.map.name)
      const uploads=r.info.memory.textures-tex,shaders=r.info.programs.length-programs
      if(uploads||shaders)newObjects.push({time:+g.elapsed.toFixed(3),z:+g.dragon.z.toFixed(2),mode:g.mode,
        material:material.name,description:object.name,texture:material.map?.name,uploads,shaders})
    }
    g._checkpoint('priory');g.progress.stage=5;g.time=173;g.cameraMode=0
    g.go('flying');g.dragon.set(0,233,386);g.player.copy(g.dragon)
    g.yaw=Math.PI;g.pitch=-.14;g.bank=0;g.mount=1;g.flight=1;g.speed=38
    g.flap=.49;g.beat=.148;rig.yaw=g.yaw;rig.tilt=g.pitch*.64
    draw(.033,true)
    g.callOrLand()
    if(g.mode!=='landing')throw Error('Approach failed')
    const profile=[]
    while(['landing','settling'].includes(g.mode)&&profile.length<247){
      for(let i=0;i<8;i++)g.step(1/120)
      await new Promise(requestAnimationFrame)
      const start=performance.now()
      draw(1/15,false)
      profile.push({time:+g.elapsed.toFixed(3),mode:g.mode,z:+g.dragon.z.toFixed(2),elapsed:+(performance.now()-start).toFixed(2),
        maps:r.info.memory.textures,programs:r.info.programs.length})
    }
    r.renderBufferDirect=method
    return {newObjects,profile,gallery:[...seen].filter(v=>/portrait|records/.test(v)),end:g.mode}
  })
  await fs.mkdir('.cache/qa',{recursive:true})
  await fs.writeFile('.cache/qa/homecoming-'+new URL(url).port+'.json',JSON.stringify(data,null,2))
  console.log(data.newObjects,data.gallery,data.end,data.profile.length,'poses')
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
  assert.equal(data.end,'ending')
  assert.ok(data.gallery.includes('portrait/vesper')&&data.gallery.includes('records/restored'))
  if(process.argv.includes('--strict'))assert.deepEqual(data.newObjects.filter(x=>x.mode==='landing'),[])
}finally{await close()}
