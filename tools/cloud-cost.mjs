// Profile the exact same route with independent limits for scene pixels,
// ray count and ray depth. No game files need to change between variants.
import {browserSession} from './browser.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,launch,close,errors,failed,shot}=await browserSession({url,width:1440,height:900,pixel:2})
const poses={
  descent:[3,194,470,.014,-.23],
  heavy:[-419,381,116,.02,-.018],
  peak:[-420,713,-55,.3,-.1],
  river:[0,68,218,0,-.04]
}
// High, atmosphere only, main only, combined. Extra geometry and shadows
// are held at High across the experiment. Full-resolution time base is 3 MP.
const trials={
  original:[3000,426,48],mist:[3000,275,44],vapor:[3000,212,40],
  surface:[2380,426,48],both:[2380,275,44],light:[2120,238,41]
}
const compare=process.argv.includes('--compare'),folder='.cache/qa/air'
const results=[]
try{
  await fs.mkdir(folder,{recursive:true})
  await launch()
  await page.locator('#begin').click()
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>window.orrel.game.mode==='walk')
  await page.evaluate(()=>{
    const {ctx,freeze,game:g,draw,rig,stats}=window.orrel
    freeze()
    g.prefs.quality='high'
    ctx.selectPreset('high')
    window.measureAir=async([pose,spec,compare])=>{
      freeze()
      const [scene,field,steps]=spec
      ctx.size(innerWidth,innerHeight,1)
      ctx.size(innerWidth,innerHeight,Math.sqrt((scene*1000)/(ctx.dimensions.x*ctx.dimensions.y)))
      const area=ctx.dimensions.x*ctx.dimensions.y,ratio=Math.sqrt(field*1000/area)
      const w=Math.ceil(ctx.dimensions.x*ratio),h=Math.ceil(ctx.dimensions.y*ratio)
      const {finish,smoothAir,cloudsPass}=ctx.passes
      ctx.clouds.setSize(w,h)
      finish.uniforms.weatherBuffer.value.renderTarget.setSize(w,h)
      for(const pass of [finish,smoothAir])pass.uniforms.airSize.value.set(w,h)
      cloudsPass.uniforms.samples.value=steps
      const [x,y,z,yaw,pitch]=pose
      g._checkpoint('home')
      g.go('flying')
      g.dragon.set(x,y,z);g.player.copy(g.dragon)
      g.yaw=yaw;g.pitch=pitch;g.mount=g.flight=1;g.speed=36;g.flap=.44
      g.beat=.33;g.throttle=36;g.time=26;rig.yaw=yaw;rig.tilt=pitch*.65
      for(let i=0;i<3;i++)draw(.016,true)
      const frame=()=>new Promise(requestAnimationFrame)
      if(compare){await frame();return {w,h}}
      freeze(false)
      const start=await frame()
      let t=start,dt=[]
      while(t-start<910)t=await frame()
      const begin=t,frames=stats.frames
      while(t-begin<2370){
        let next=await frame()
        dt.push(next-t)
        t=next
      }
      freeze()
      dt.sort((a,b)=>a-b)
      return {fps:+(1000*(stats.frames-frames)/(t-begin)).toFixed(2),
        p95:+dt[Math.floor(.95*dt.length)].toFixed(2),peak:+dt.at(-1).toFixed(2),
        size:ctx.dimensions.toArray().join('×'),rays:w*h,steps}
    }
  })
  for(const [i,[name,pose]] of Object.entries(poses).entries()){
    const list=Object.entries(trials)
    if(i%2)list.reverse()
    for(const [id,spec] of list){
      const meta=await page.evaluate(params=>window.measureAir(params),[pose,spec,compare])
      const row={name,id,...meta}
      if(!compare)console.log(name,id,meta.fps,meta.p95,meta.peak)
      results.push(row)
      if(compare)await shot(folder+'/'+name+'-'+id+'.jpg')
    }
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
  if(!compare)await fs.writeFile(folder+'/timings.json',JSON.stringify(results,null,2))
}finally{await close()}
