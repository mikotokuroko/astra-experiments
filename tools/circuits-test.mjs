// Fly six legs in one browser profile with the normal clock. Exercise the
// return journey before opening the crypt. Never change a position or save.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {browserSession} from './browser.mjs'

const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,launch,close,failed,errors}=await browserSession({url,engine:'chrome',width:1280,height:800})
const key=k=>page.keyboard.press(k)
const expectMode=async(mode,elapsed=0)=>page.waitForFunction(([m,t])=>{
  const g=window.orrel.game
  return g.mode===m&&g.elapsed>=t
},[mode,elapsed],{timeout:45000})
const mib=bytes=>+(bytes/1048576).toFixed(2)
const results=[]
async function sample(session,leg){
  await session.send('HeapProfiler.collectGarbage')
  const heap=await session.send('Runtime.getHeapUsage')
  const dom=await session.send('Memory.getDOMCounters')
  const world=await page.evaluate(()=>{
    const {game:g,ctx,stats,audio}=window.orrel
    return {site:g.site,mode:g.mode,story:g.story,time:+g.time.toFixed(2),
      frames:stats.frames,quality:ctx.quality,programs:ctx.renderer.info.programs.length,
      ...ctx.renderer.info.memory,voices:audio.stats().voices,sound:audio.stats().state}
  })
  const data={leg,...world,heapMiB:mib(heap.usedSize),buffersMiB:mib(heap.backingStorageSize),
    nodes:dom.nodes,listeners:dom.jsEventListeners}
  console.log('Arrival',leg,world.site,world.frames,'frames',data.heapMiB,'MiB JS',data.buffersMiB,'MiB backing')
  assert.equal(world.site,leg%2?'priory':'home')
  assert.equal(world.mode,'walk')
  assert.equal(world.quality,'balanced')
  assert.equal(world.story,1)
  assert.equal(world.sound,'running')
  results.push(data)
}
try{
  await launch()
  await page.locator('.cog').click()
  await page.locator('[data-setting="quality"]').selectOption('balanced')
  await page.locator('[data-command="back"]').click()
  await page.locator('#begin').click()
  await key('Space')
  await expectMode('walk',.8)
  const session=await page.context().newCDPSession(page)
  await page.keyboard.down('w')
  try{await page.waitForFunction(()=>window.orrel.game.focus==='sable',null,{timeout:9000})}
  finally{await page.keyboard.up('w')}
  for(let leg=1;leg<=6;leg++){
    const destination=leg%2?'priory':'home'
    await key('e')
    await expectMode('perched',1.18)
    await key('Space')
    await expectMode('flying',.7)
    await key('g')
    for(const t of [3,7,11,15]){
      await expectMode('flying',t)
      await key('c')
    }
    await key('Escape')
    assert.ok(await page.evaluate(()=>window.orrel.game.paused))
    await key('Escape')
    assert.equal(await page.evaluate(()=>window.orrel.game.paused),false)
    await page.waitForFunction(id=>{
      const g=window.orrel.game
      return g.canLand?.id===id&&!g.guided
    },destination,{timeout:43000})
    await key('f')
    await expectMode('landing',.2)
    await expectMode('perched',1.27)
    await key('e')
    await expectMode('walk',1.26)
    await key('f')
    await page.waitForFunction(()=>window.orrel.game.focus==='sable'&&!!window.orrel.game.prompt,null,{timeout:5000})
    await sample(session,leg)
  }
  await mkdir('.cache/qa',{recursive:true})
  await writeFile('.cache/qa/circuits.json',JSON.stringify(results,null,2))
  for(const offset of [0,1]){
    const first=results[offset],last=results[offset+4]
    assert.ok(last.frames>first.frames&&last.time>first.time)
    for(const [name,margin]of Object.entries({programs:2,textures:2,geometries:6,heapMiB:10,buffersMiB:8,listeners:20,nodes:60})){
      assert.ok(last[name]<=first[name]+margin,name+' grew unexpectedly between visits to '+first.site)
    }
  }
  await page.reload({waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.documentElement.dataset.ready==='true',{},{timeout:70000})
  await page.locator('#begin').click()
  await expectMode('walk',.68)
  const story=await page.evaluate(()=>{
    const g=window.orrel.game
    return [g.site,g.story,g.progress.visited.includes('priory'),g.prefs.quality]
  })
  assert.deepEqual(story,['home',1,true,'balanced'])
  assert.deepEqual(failed,[])
  assert.deepEqual(errors,[])
  console.log('Three round trips, six dismounts, six pauses and checkpoint reload passed.')
}catch(error){
  console.error(await page.evaluate(()=>{
    const g=window.orrel?.game
    return g&&[g.mode,g.site,g.elapsed,g.story,g.focus,g.guideTime,g.guided,g.canLand?.id,g.dragon.toArray()]
  }).catch(()=>null))
  throw error
}finally{await close()}
