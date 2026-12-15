// Real clock traversal. Log first-use stalls alongside the live material
// count and position so a browser trace can be reproduced from a checkpoint.
import {browserSession} from './browser.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'

const quality=process.argv[2]||'auto',short=process.argv.includes('--short')
const story=process.argv.includes('--story')
const size=story?{width:1440,height:900,pixel:2}:{width:1600,height:900,pixel:1}
const {page,launch,close,errors,failed}=await browserSession({url:process.env.ORREL_URL||'http://127.0.0.1:8749/',...size})
const key=k=>page.keyboard.press(k)
const mode=async(m,t)=>await page.waitForFunction(([mode,time])=>window.orrel.game.mode===mode&&window.orrel.game.elapsed>=time,[m,t],{timeout:45000})
async function crossCourt(target,direction='w'){
  await page.keyboard.down(direction)
  await page.keyboard.down('Shift')
  try{
    await page.waitForFunction(f=>window.orrel.game.focus===f,target,{timeout:16500})
  }finally{
    await page.keyboard.up('Shift')
    await page.keyboard.up(direction)
  }
}
async function finishStory(){
  console.log('Approaching the Priory lift')
  await crossCourt('lift')
  await key('e')
  await mode('descent',.4)
  await mode('walk',.89)
  await crossCourt('seal')
  await key('e')
  await mode('puzzle',1.08)
  await key('e')
  await mode('puzzle',1.96)
  await key('e')
  await mode('puzzle',3.1)
  assert.equal(await page.evaluate(()=>window.orrel.game.failures),1)
  for(const [i,k] of ['Left','Left','Down','Right','Right','Down','Left','Left','Left','Left'].entries()){
    await key('Arrow'+k)
    await mode('puzzle',3.44+i*.34)
  }
  assert.deepEqual(await page.evaluate(()=>window.orrel.game.rings),[0,0,0])
  await key('e')
  await mode('opening',.4)
  await mode('walk',.56)
  await crossCourt('tree')
  await key('e')
  await mode('ritual',1.42)
  console.log('Restoring the register')
  await mode('walk',.85)
  await crossCourt('lift','s')
  await key('e')
  await mode('ascent',.4)
  await mode('reunion',.83)
  await mode('walk',1.21)
  await crossCourt('sable')
  await key('e')
  await mode('perched',1.23)
  console.log('Flying home')
  await key('Space')
  await mode('flying',.63)
  await key('g')
  await page.waitForFunction(()=>window.orrel.game.canLand?.id==='home'&&!window.orrel.game.guided,null,{timeout:47000})
  await key('f')
  await mode('ending',.83)
  await mode('perched',1.72)
  assert.equal(await page.evaluate(()=>window.orrel.game.story),6)
  await key('Space')
  await mode('flying',2.82)
  console.log('Back in free flight')
}
try{
  await page.addInitScript(()=>{
    const notes=window.slowTasks=[]
    const measure=(owner,name)=>{
      const method=owner?.[name]
      if(typeof method!=='function')return
      owner[name]=new Proxy(method,{
        apply(target,self,args){
          const t=performance.now(),result=Reflect.apply(target,self,args),dt=performance.now()-t
          if(dt>8)notes.push({name,t:Math.round(t),ms:Math.round(dt)})
          return result
        },
        construct(target,args,newTarget){
          const t=performance.now(),result=Reflect.construct(target,args,newTarget)
          notes.push({name,t:Math.round(t),ms:Math.round(performance.now()-t)})
          return result
        }
      })
    }
    for(const x of ['decodeAudioData','resume','createGain','createPanner','createConvolver','createDynamicsCompressor','createBufferSource','createBiquadFilter','createMediaStreamDestination'])measure(window.AudioContext?.prototype,x)
    measure(window,'AudioContext')
    for(const x of ['texImage3D','texImage2D','texStorage3D','texStorage2D','createTexture','deleteTexture','deleteRenderbuffer','renderbufferStorage','compileShader','linkProgram','getProgramParameter','getUniformLocation','framebufferTexture2D','readPixels'])measure(window.WebGL2RenderingContext?.prototype,x)
  })
  await launch()
  await page.locator('.cog').click()
  await page.locator('[data-setting="quality"]').selectOption(quality)
  await page.locator('[data-command="back"]').click()
  await page.evaluate(()=>{
    const {stats,game:g,ctx}=window.orrel
    const start=performance.now(),times=[],blocks=[]
    if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')){
      const observer=new PerformanceObserver(list=>{
        for(const e of list.getEntries())blocks.push({t:Math.round(e.startTime-start),duration:e.duration,scripts:e.scripts.map(s=>[s.invoker,s.sourceFunctionName,s.duration,s.sourceURL?.split('/').at(-1),s.sourceCharPosition])})
      })
      observer.observe({type:'long-animation-frame'})
    }
    let prev=start,frame=stats.frames
    function poll(){
      const t=performance.now(),info=ctx.renderer.info
      times.push({ms:+(t-prev).toFixed(1),t:Math.round(t-start),sim:+g.elapsed.toFixed(3),mode:g.mode,site:g.site,stage:g.story,quality:ctx.quality,w:ctx.dimensions.x,h:ctx.dimensions.y,
        p:(g.mounted?g.dragon:g.player).toArray().map(x=>+x.toFixed(2)),focus:g.focus,
        programs:info.programs.length,maps:info.memory.textures,geometry:info.memory.geometries,draws:info.render.calls,frames:stats.frames-frame})
      prev=t;frame=stats.frames
      requestAnimationFrame(poll)
    }
    requestAnimationFrame(poll)
    window.frameLog={times,blocks,notes:window.slowTasks,start}
  })
  await page.locator('#begin').click()
  await mode('walk',.74)
  await page.keyboard.down('w')
  try{await page.waitForFunction(()=>window.orrel.game.focus==='sable',null,{timeout:9000})}finally{await page.keyboard.up('w')}
  await mode('walk',3.23)
  await key('e')
  await mode('perched',1.15)
  await key('Space')
  await mode('flying',.61)
  if(!short){
    await key('g')
    await page.waitForFunction(()=>window.orrel.game.canLand?.id==='priory'&&window.orrel.game.dragon.z<-445,null,{timeout:39000})
    await key('f')
    await mode('perched',1.22)
    await key('e')
    await mode('walk',1.29)
  }
  if(story)await finishStory()
  const info=await page.evaluate(()=>window.frameLog)
  await fs.mkdir('.cache/qa',{recursive:true})
  const engine=process.env.ORREL_BROWSER==='webkit'?'-webkit':''
  const pass=story?'-story':short?'-short':''
  await fs.writeFile('.cache/qa/pace-'+quality+pass+engine+'.json',JSON.stringify(info))
  for(const name of new Set(info.times.map(f=>f.mode))){
    const frames=info.times.filter(f=>f.mode===name&&f.t>150)
    if(!frames.length)continue
    const period=frames.reduce((a,f)=>a+f.ms,0)
    const sorted=frames.sort((a,b)=>a.ms-b.ms)
    console.log(name,'fps',+(frames.length*1000/period).toFixed(2),'p95',sorted[Math.floor(frames.length*.95)].ms,'max',sorted.at(-1).ms)
  }
  console.log('Slow tasks',info.notes.filter(x=>x.t>info.start).slice(0,20).map(x=>[x.name,Math.round(x.t-info.start),x.ms]))
  console.log('Long animation frames',JSON.stringify(info.blocks.filter(b=>b.duration>80).slice(0,8)))
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
}catch(e){
  console.error(await page.evaluate(()=>{
    const g=window.orrel?.game
    return g&&{mode:g.mode,site:g.site,time:g.time,focus:g.focus,p:g.player.toArray(),angles:[g.walkYaw,g.yaw],stage:g.story}
  }).catch(()=>null))
  throw e
}finally{await close()}

