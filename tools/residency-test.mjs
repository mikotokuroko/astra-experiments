// Stress repeated scenery changes and render-target reallocations using
// an isolated browser and the actual renderer. This is a residency test,
// so it uses staged cameras and explicit GC and gives no FPS estimate.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {browserSession} from './browser.mjs'

const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,launch,close,errors,failed}=await browserSession({url,engine:'chrome',width:960,height:600,pixel:1.25})
const passes=Number(process.argv[2])||36
assert(passes>=6&&passes<=64)
try{
  await page.addInitScript(()=>{
    // No strong references to WebGL objects. Counts reflect explicit
    // creation and disposal. They are not a measurement of VRAM bytes.
    const gl=WebGL2RenderingContext.prototype
    const counts=window.resourceCounts={}
    for(const type of ['Texture','Buffer','Framebuffer','Renderbuffer','Program','Shader','VertexArray']){
      const handles=new WeakSet()
      counts[type]=0
      for(const op of ['create','delete']){
        const key=op+type,base=gl[key]
        gl[key]=function(...args){
          const result=base.apply(this,args)
          if(op==='create'&&result){
            handles.add(result)
            counts[type]++
          }else if(op==='delete'&&handles.delete(args[0])){
            counts[type]--
          }
          return result
        }
      }
    }
  })
  await launch()
  await page.locator('#begin').click()
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>window.orrel.game.mode==='walk'&&window.orrel.audio.stats().ready)
  await page.evaluate(()=>window.orrel.freeze())
  const session=await page.context().newCDPSession(page)
  const results=[]
  for(let i=0;i<passes;i++){
    const r=await page.evaluate(async loop=>{
      const {game:g,ctx,draw,stats,audio}=window.orrel
      const before=stats.frames
      // Repeat a complete 12-slot animation cycle before comparing object
      // counts. A different pose can expose a new mesh / shader pairing.
      const time=12+.1*(loop%12)
      const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      function present(site,mode,pose){
        g._checkpoint(site)
        g.go(mode)
        if(pose)pose(g)
        g.time=time
        draw(.03,true)
      }
      for(const preset of ['balanced','high','auto']){
        g.prefs.quality=preset
        ctx.selectPreset(preset)
        ctx.size(800,490,preset==='balanced'?.87:1)
        present('home','walk')
        present('home','walk',q=>{q.player.set(0,220,649);q.walkYaw=q.actorYaw=Math.PI})
        present('home','perched',q=>{q.mount=1;q.player.copy(q.dragon)})
        for(const [x,y,z] of [[0,194,470],[0,56,115],[26,14,-128],[-419,381,116],[-420,713,-55],[-42,55,-377]]){
          present('home','flying',q=>{
            q.dragon.set(x,y,z);q.player.copy(q.dragon);q.mount=q.flight=1
            q.speed=39;q.beat=.24;q.flap=.45;q.bank=.17;q.yaw=0
          })
        }
        await next()
        ctx.size(innerWidth,innerHeight,1)
        present('priory','walk')
        present('priory','walk',q=>q.player.set(30.11,-.12,-743.44))
        present('crypt','walk')
        present('crypt','puzzle',q=>{q.progress.stage=2;q.player.z=-794.56;q.ringDepth=1})
        present('crypt','ritual',q=>{q.progress.stage=3;q.player.z=-811;q.elapsed=1.82})
        present('home','walk')
        await next()
      }
      const info=ctx.renderer.info
      const count=selector=>document.querySelectorAll(selector).length
      let objects=0
      ctx.scene.traverse(()=>objects++)
      return {loop,draws:stats.frames-before,objects,dom:count('*'),programs:info.programs.length,
        ...info.memory,...window.resourceCounts,voices:audio.stats().voices}
    },i)
    await session.send('HeapProfiler.collectGarbage')
    const heap=await session.send('Runtime.getHeapUsage')
    const dom=await session.send('Memory.getDOMCounters')
    const mib=n=>+(n/1048576).toFixed(2)
    results.push({...r,heapMiB:mib(heap.usedSize),buffersMiB:mib(heap.backingStorageSize),nodes:dom.nodes,listeners:dom.jsEventListeners})
  }
  console.table(results.map(({loop,Texture,Buffer,Program,VertexArray,heapMiB,buffersMiB,nodes,listeners})=>
    ({loop,Texture,Buffer,Program,VertexArray,heapMiB,buffersMiB,nodes,listeners})))
  await fs.mkdir('.cache/qa',{recursive:true})
  await fs.writeFile('.cache/qa/residency.json',JSON.stringify(results,null,2))
  const first=results[Math.min(11,passes-2)],last=results.at(-1)
  for(const k of ['draws','objects','dom','Texture','Buffer','Framebuffer','Renderbuffer','Program','Shader','VertexArray','textures','geometries','programs']){
    for(const row of results.slice(first.loop))assert.equal(row[k],first[k],k+' count changed at '+row.loop)
  }
  assert.ok(last.heapMiB<first.heapMiB+6&&last.buffersMiB<first.buffersMiB+6)
  // Short-lived voices add ended listeners. Also count document and node
  // totals, which should remain stationary as the camera moves.
  assert.ok(last.listeners<=first.listeners+10&&last.nodes<=first.nodes+60)
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
  console.log('Stable resources across',passes,'cycles and',results.reduce((n,r)=>n+r.draws,0),'staged draws')
}finally{await close()}
