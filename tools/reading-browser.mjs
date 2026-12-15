// Measure the displayed image across entry, dismissal and a second press
// in mid-dissolve. Read back the small reference image only during this test.
import assert from 'node:assert/strict'
import {browserSession} from './browser.mjs'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,launch,shot,close,failed,errors}=await browserSession({url,width:1220,height:780})
const out='.cache/qa/reading'+(process.env.ORREL_BROWSER?'-'+process.env.ORREL_BROWSER:'')+'/'
try{
  await launch()
  await page.evaluate(()=>{
    const {game:g,freeze,draw}=window.orrel
    freeze()
    g._checkpoint('home');g.go('walk');g.player.set(-7.57,220,623.73)
    g.walkYaw=g.actorYaw=1.37;g.walkPitch=-.215;g.time=9.6;g.progress.stage=0
    for(let i=0;i<140;i++)g.step(1/120)
    if(g.focus!=='letter')throw Error('Expected the letter, saw '+g.focus)
    const sample=document.createElement('canvas')
    sample.width=240;sample.height=154
    const probe=sample.getContext('2d',{willReadFrequently:true}),view=document.getElementById('world')
    let prev
    window.measure=(snap=false)=>{
      const {ctx}=window.orrel
      g.step(1/120);g.step(1/120);draw(1/60,snap)
      probe.drawImage(view,0,0,sample.width,sample.height)
      const im=probe.getImageData(0,0,sample.width,sample.height).data
      let diff=0,mean=0
      for(let i=0;i<im.length;i++)if(i%4!==3){
        diff+=prev?Math.abs(im[i]-prev[i]):0;mean+=im[i]
      }
      prev=im
      const n=im.length*.75
      return {diff:diff/n,mean:mean/n,mode:g.mode,weight:ctx.passes.finish.uniforms.holdWeight.value,
        gl:ctx.renderer.getContext().getError(),textures:ctx.renderer.info.memory.textures}
    }
    for(let i=0;i<5;i++)window.measure(true)
  })
  const series=async(name,length,save=[])=>{
    const frames=[]
    for(let i=0;i<length;i++){
      const row=await page.evaluate(()=>window.measure())
      frames.push(row)
      if(save.includes(i))await shot(out+name+'-'+i+'.jpg')
    }
    const bad=frames.filter(r=>r.gl!==0||r.mean<10||r.mean>200)
    assert.deepEqual(bad,[])
    const peak=Math.max(...frames.map(r=>r.diff)),first=frames[0].diff,last=frames.at(-1)
    console.log(name,JSON.stringify({first,peak,mode:last.mode,weight:last.weight,textures:last.textures}))
    if(name!=='settle'){
      assert.ok(first<6,'Unexpected cut in '+name+' '+first)
      assert.ok(peak<16,'Blink during '+name+' '+peak)
      assert.ok(frames[0].weight>.91)
      for(let i=1;i<length;i++)assert.ok(frames[i].weight<=frames[i-1].weight)
    }
    if(length>=18)assert.equal(last.weight,0)
    return last
  }
  const press=k=>page.keyboard.press(k)
  await series('settle',4,[3])
  await press('e')
  const open=await series('open',24,[0,4,8,12,20])
  assert.equal(open.mode,'reading')
  await press('e')
  assert.equal((await series('close',21,[1,8,20])).mode,'walk')
  for(let n=0;n<3;n++){
    await press('c');await series('eye',4)
    await press('c');const free=await series('shoulder',19)
    assert.equal(free.textures,open.textures)
  }
  await press('e');await series('interrupt',4)
  await page.setViewportSize({width:938,height:723})
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  await series('settle',3)
  await press('e');assert.equal((await series('resized',20)).mode,'walk')
  await page.evaluate(()=>{window.orrel.game.prefs.reduced=true})
  await press('e');const reduced=await series('short',11)
  assert.equal(reduced.weight,0)
  assert.deepEqual(failed,[])
  assert.deepEqual(errors,[])
}finally{await close()}
