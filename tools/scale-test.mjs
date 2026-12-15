// Force the same sequence of Automatic transitions at a stationary pose.
// Frame intervals include GPU presentation and any delayed allocation work.
import {browserSession} from './browser.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const width=1440,height=900,pixel=2
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const modes=process.argv.includes('--isolate')?['native','fixed-display','native','fixed-display']:['native','native','native']
const {launch,page,close,errors,failed}=await browserSession({url,width,height,pixel})
try{
  await launch()
  await page.locator('#begin').click()
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>window.orrel.audio.stats().ready)
  const data=await page.evaluate(async modes=>{
    const {ctx,game:g,draw,freeze}=window.orrel
    freeze()
    g._checkpoint('priory')
    g.go('walk');g.time=40
    g.prefs.quality='auto'
    ctx.selectPreset('auto')
    const {renderer}=ctx
    const setCanvas=renderer.setSize.bind(renderer)
    const canvas=renderer.domElement
    let api=0,keep=false,calls=0
    renderer.setSize=(...args)=>{
      const before=performance.now()
      if(!keep)setCanvas(...args)
      api+=performance.now()-before
      calls++
    }
    const r=n=>Math.round(n*10)/10
    async function frame(){
      await new Promise(requestAnimationFrame)
      return performance.now()
    }
    const pose=()=>draw(1/60,false)
    function dimensions(){
      return [canvas.width,canvas.height,...ctx.dimensions.toArray(),ctx.main.width,ctx.main.height]
    }
    const results=[]
    for(const mode of modes){
      keep=false
      ctx.selectPreset('auto')
      for(let j=0;j<42;j++){pose();await frame()}
      keep=mode==='fixed-display'
      const sequence=[['high',.846],['high',.781],['high',.846],['high',1],['high',.781],['balanced',.887],['balanced',.822],['balanced',.757],['balanced',.67],['balanced',1],['high',1]]
      for(const [quality,scale] of sequence){
        const from=ctx.quality,previous=dimensions()
        api=calls=0
        // Automatic evaluates right after submitting the previous frame.
        // A rAF between draw and resize hides a GPU fence on some systems.
        const start=performance.now()
        pose()
        const change=performance.now()
        if(from!==quality)ctx.preset(quality,scale)
        else ctx.size(innerWidth,innerHeight,scale)
        const resize=performance.now()-change
        let prior=start
        const intervals=[],draws=[r(change-start)]
        prior=await frame()
        intervals.push(r(prior-start))
        for(let j=1;j<16;j++){
          const t=performance.now()
          pose()
          draws.push(r(performance.now()-t))
          const now=await frame()
          intervals.push(r(now-prior))
          prior=now
        }
        const shape=dimensions()
        assertView()
        results.push({mode,from,quality,scale,previous,shape,calls,api:r(api),resize:r(resize),draws,intervals,
          peak:Math.max(...intervals.slice(0,6)),steadyPeak:Math.max(...intervals.slice(6))})
      }
    }
    function assertView(){
      const {viewport:v}=ctx.main
      if(![v.x===0,v.y===0,v.z===ctx.dimensions.x,v.w===ctx.dimensions.y,
        ctx.dimensions.x<=ctx.main.width,ctx.dimensions.y<=ctx.main.height].every(Boolean))
        throw Error('HDR viewport and logical scene dimensions disagree')
    }
    renderer.setSize=setCanvas
    return results
  },modes)
  await fs.mkdir('.cache/qa',{recursive:true})
  const suffix=(process.env.ORREL_BROWSER||'chrome')+'-'+new URL(url).port
  await fs.writeFile('.cache/qa/scale-'+suffix+'.json',JSON.stringify(data,null,2))
  for(const mode of new Set(modes)){
    const group=data.filter(x=>x.mode===mode)
    for(const swap of [false,true]){
      const rows=group.filter(x=>swap===(x.from!==x.quality))
      const order=by=>rows.map(by).sort((a,b)=>a-b)
      const values=order(x=>x.peak)
      console.log(mode,swap?'preset':'scale',rows.length,'intervals',
        Math.round(values.reduce((acc,t)=>acc+t,0)/values.length*10)/10,'mean peak',
        values.at(-1),'max',values.filter(v=>v>60).length,'>60ms',
        order(x=>x.api).at(-1),'canvas ms',order(x=>x.resize).at(-1),'resize ms',
        order(x=>Math.max(...x.draws.slice(0,6))).at(-1),'draw ms')
    }
  }
  if(!process.argv.includes('--isolate')){
    assert.ok(data.every(x=>x.calls===0),'Automatic resized the presentation canvas')
    const continuity=await page.evaluate(()=>{
      const {ctx,draw}=window.orrel
      const canvas=ctx.renderer.domElement,gl=ctx.renderer.getContext()
      const capture=()=>{
        const pixels=new Uint8Array(canvas.width*canvas.height*4)
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        return pixels
      }
      ctx.size(innerWidth,innerHeight,.78)
      draw(.02,false)
      const before=capture()
      ctx.transition(0,true,false,false)
      const hold=ctx.passes.finish.uniforms.holdFrame.value
      ctx.size(innerWidth,innerHeight,.715)
      draw(0,false)
      const after=capture()
      let diff=0,max=0,total=0
      for(let i=0;i<before.length;i+=4)for(let k=0;k<3;k++){
        const d=Math.abs(before[i+k]-after[i+k])
        diff+=d;max=Math.max(max,d);total+=before[i+k]
      }
      for(let n=0;n<20;n++)draw(1/60,false)
      return {canvas:[canvas.width,canvas.height],hold:[hold?.image.width,hold?.image.height],scene:ctx.dimensions.toArray(),
        mean:total/(before.length*.75),delta:diff/(before.length*.75),max,end:ctx.passes.finish.uniforms.holdWeight.value,
        error:gl.getError()}
    })
    console.log('Dissolve at reduced resolution',continuity)
    assert.deepEqual(continuity.canvas,continuity.hold)
    assert.ok(continuity.canvas[0]>continuity.scene[0]&&continuity.canvas[1]>continuity.scene[1])
    assert.ok(continuity.mean>10&&continuity.mean<240)
    assert.ok(continuity.delta<=.5)
    assert.equal(continuity.end,0)
    assert.equal(continuity.error,0)
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
}finally{await close()}
