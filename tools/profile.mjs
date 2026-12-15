import {browserSession} from './browser.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'

const [quality='auto',w='1440',h='900',dpr='2',sec='4',...regions]=process.argv.slice(2)
const width=+w,height=+h,pixel=+dpr
const views=regions.length?regions:['title','terrace','perched','flight','mist','clouds','peak','lake','priory','crypt','seal','ritual','terrace']
const {page,launch,errors,failed,close}=await browserSession({url:process.env.ORREL_URL||'http://127.0.0.1:8749/',width,height,pixel})
try{
  await launch()
  const report=await page.evaluate(({width,height,pixel,quality,sec})=>{
    const {ctx,stats,game}=window.orrel
    const gl=ctx.renderer.getContext()
    const meta={browser:navigator.userAgent,version:gl.getParameter(gl.VERSION),width,height,pixel,quality,sec:+sec,
      loadMs:Math.round(stats.load),phases:stats.phases,samples:[]}
    game.prefs.quality=quality
    ctx.selectPreset(quality)
    return meta
  },{width,height,pixel,quality,sec})
  console.log(report)
  for(const region of views){
    if(region!=='title'&&await page.evaluate(()=>window.orrel.game.mode==='title')){
      await page.locator('#begin').click()
      await page.keyboard.press('Space')
      await page.waitForFunction(()=>window.orrel.audio.stats().ready)
    }
    const result=await page.evaluate(async({region,duration})=>{
      const {ctx,game:g,hero,rig,stats,draw,freeze,world}=window.orrel
      freeze()
      if(region!=='title'){
        g._checkpoint(['crypt','seal','ritual'].includes(region)?'crypt':region==='priory'?'priory':'home')
        g.go('walk')
        g.time=26
      }
      const fly=(x,y,z,yaw=0,pitch=0)=>{
        g.go('flying');g.dragon.set(x,y,z);g.player.copy(g.dragon)
        g.yaw=yaw;g.pitch=pitch;g.mount=g.flight=1;g.speed=36;g.flap=.44;g.beat=.33;g.throttle=36;rig.yaw=yaw;rig.tilt=pitch*.65
      }
      if(region==='perched'){
        g.go('perched');g.mount=1;g.player.copy(g.dragon);rig.yaw=0;rig.tilt=0
      }
      if(region==='hall'){g.player.set(0,220,649);g.walkYaw=g.actorYaw=Math.PI}
      if(region==='bridge')fly(1,45,83)
      if(region==='approach')fly(-42,55,-377,-.1)
      if(region==='flight')fly(3,194,470,.014,-.23)
      if(region==='mist')fly(0,68,218)
      if(region==='clouds')fly(-419,381,116,.02,-.018)
      if(region==='peak')fly(-420,713,-55,.3,-.1)
      if(region==='lake')fly(26,12,-128)
      if(region==='crypt')g.player.z=-768
      if(region==='ritual'){
        g.progress.stage=3;g.player.z=-811;g.go('ritual');g.elapsed=.82
      }
      if(region==='seal'){g.player.z=-794.92;g.go('puzzle')}
      const cap=()=>({tris:ctx.renderer.info.render.triangles,draws:ctx.renderer.info.render.calls,
        maps:ctx.renderer.info.memory.textures,geometry:ctx.renderer.info.memory.geometries,
        programs:ctx.renderer.info.programs.length,heap:performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null})
      const before=performance.now()
      draw(.016,true);freeze(false)
      const frame=()=>new Promise(requestAnimationFrame)
      const warm=[]
      let previous=await frame()
      do{
        const now=await frame()
        warm.push(now-previous)
        previous=now
      }while(previous-before<1100)
      const samples=[],counts=[],start=previous,f1=stats.frames
      do{
        const now=await frame()
        samples.push(now-previous)
        counts.push(cap())
        previous=now
      }while(previous-start<duration)
      const elapsed=previous-start,frames=stats.frames-f1
      samples.sort((a,b)=>a-b)
      const percentile=p=>+samples[Math.floor((samples.length-1)*p)].toFixed(2)
      const average=k=>Math.floor(counts.reduce((a,c)=>a+c[k],0)/counts.length)
      return {region,quality:ctx.quality,render:ctx.dimensions.toArray().join('×'),scale:+ctx.resolution.toFixed(3),
        fps:+(1000*frames/elapsed).toFixed(1),frames,seconds:+(elapsed/1000).toFixed(2),
        median:percentile(.5),p95:percentile(.95),p99:percentile(.99),maximum:percentile(1),
        stalls:samples.filter(t=>t>60).length,warmMax:Math.round(Math.max(...warm)),...cap(),tris:average('tris'),draws:average('draws')}
    },{region,duration:+sec*1000})
    report.samples.push(result)
    console.log(region,result.quality,result.render,'fps',result.fps,'p95',result.p95,'max',result.maximum,'warm',result.warmMax,'calls',result.draws,'tri',result.tris,'maps',result.maps,'heap',result.heap)
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
  await fs.mkdir('.cache/qa',{recursive:true})
  await fs.writeFile('.cache/qa/profile-'+quality+'-'+width+'-'+pixel+'.json',JSON.stringify(report,null,2))
}finally{await close()}
