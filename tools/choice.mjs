import assert from 'node:assert/strict'
import {browserSession} from './browser.mjs'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,launch,close,errors,failed,shot}=await browserSession({url,width:1280,height:800})
const folder='.cache/choice'
try{
  await launch()
  await page.evaluate(()=>{
    const {ctx,freeze}=window.orrel
    freeze();ctx.selectPreset('high')
  })
  for(const option of ['normal','first','reduced']){
    const overview=option==='normal'
    await page.evaluate(opt=>{
      const {game:g,draw}=window.orrel
      g._checkpoint('priory');g.progress.stage=4;g.prefs.reduced=opt==='reduced'
      g.firstPerson=opt==='first';g.time=174.45;g.go('walk');g.beginReunion()
      for(let i=0;i<120*(opt==='normal'?8:11);i++)g.step(1/120)
      draw(.09,true)
    },option)
    const moments=overview?[9,9.9,10.65,11.1,11.52,11.93,12.33,12.76,13.22,13.71,13.90,14.06,14.49,15.6,17]:[11.42,12.75,13.81,13.95,14.08,14.61,16]
    let prior=overview?8:11,peak=0,closest=Infinity
    for(const t of moments){
      const frame=await page.evaluate(({t,prior})=>{
        const {game:g,frame,draw}=window.orrel
        let cut=0,min=Infinity
        const state=frame.camera.position.clone()
        for(let j=Math.round(prior*30);j<Math.round(t*30);j++){
          for(let k=0;k<4;k++)g.step(1/120)
          draw(1/30,false)
          if(j>=360&&!g.firstPerson)cut=Math.max(cut,state.distanceTo(frame.camera.position))
          state.copy(frame.camera.position)
          min=Math.min(min,state.distanceTo(frame.dragonHead))
        }
        return {cut,min,mode:g.mode,stage:g.story,world:frame.camera.position.toArray()}
      },{prior,t})
      peak=Math.max(peak,frame.cut);closest=Math.min(closest,frame.min)
      if(t>14)assert.equal(frame.mode,'walk')
      if(overview||t>13.7)await shot(folder+'/'+option+'-'+t+'.jpg')
      prior=t
    }
    console.log(option,'nearest muzzle marker',closest.toFixed(3),'m, peak camera step after touchdown',peak.toFixed(3),'m')
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
}finally{await close()}
