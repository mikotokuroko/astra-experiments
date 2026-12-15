// Slow the display clock, keeping four fixed simulation steps per image.
// The first pass covers the ordinary opening walk. The second starts at
// a Priory checkpoint so the opposite side of the saddle is visible.
import {browserSession} from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,launch,close,errors,failed,shot}=await browserSession({url,width:1280,height:800})
const dest='.cache/saddle/'+(process.argv[2]||'check')
const frames=process.argv.includes('--step')?
  [3.76,4.06,4.23,4.40,4.57,4.67,4.77,4.87,4.97,5.07,5.17,5.27,5.47,5.73,6.23,6.8,8.71,9.84]:
  [0,.43,.9,1.3,1.7,2.01,2.36,2.60,2.82,3,3.28,
    3.52,3.8,4.14,4.49,4.80,5.14,5.42,5.75,6.06,6.43,6.8,7.25,7.68,8.1,8.4,8.78,9.34,10.08]
try{
  await launch()
  await page.evaluate(()=>{
    const {freeze,ctx}=window.orrel
    freeze();ctx.selectPreset('high')
  })
  for(const site of ['home','priory']){
    const data=[]
    await page.evaluate(site=>{
      const {game:g,draw}=window.orrel
      g._checkpoint(site);g.progress.stage=site==='home'?0:1;g.go('walk')
      g.time=site==='home'?18:142.1
      if(site==='priory'){g.player.set(3.2,9,-740.48);g.walkYaw=g.actorYaw=Math.PI}
      g.step(1/120);draw(.1,true);for(let j=0;j<8;j++)draw(.1,false)
      window.saddle={n:0,at:0,mounted:0}
    },site)
    for(const [i,t] of frames.entries()){
      const info=await page.evaluate(t=>{
        const {game:g,frame,hero,draw}=window.orrel
        const s=window.saddle
        const lens=frame.camera
        const head=hero.rider.getObjectByName('Cowl'),p=frame.player.clone()
        const rows=[]
        for(;s.n<Math.round(t*30);s.n++){
          if(s.n===96)g.interact()
          if(g.mode==='perched'&&g.elapsed>.92)g.interact()
          for(let k=0;k<4;k++){
            const walk=s.n>18&&s.n<96&&g.focus!=='sable'
            g.step(1/120,{look:0,tilt:0,x:0,z:walk?1:0,run:false})
          }
          draw(1/30,false)
          head.getWorldPosition(p)
          const pos=p.toArray()
          p.project(lens)
          rows.push([s.n,g.mode,g.elapsed,p.x,p.y,g.mount,g.walk,...pos,...lens.position.toArray(),...lens.quaternion.toArray()])
        }
        return {rows,mode:g.mode,focus:g.focus}
      },t)
      data.push(...info.rows)
      if(site==='home'||i>=9||process.argv.includes('--step'))await shot(dest+'/'+site+'-'+i+'.jpg')
    }
    assert.ok(data.some(r=>r[1]==='perched'))
    assert.ok(data.some(r=>r[1]==='dismounting'))
    assert.equal(data.at(-1)[1],'walk')
    await fs.writeFile(dest+'/'+site+'.json',JSON.stringify(data))
    for(const mode of ['mounting','dismounting']){
      const all=data.filter(r=>r[1]===mode)
      const bad=all.filter(r=>Math.max(Math.abs(r[3]),Math.abs(r[4]))>.89)
      const extreme=all.reduce((e,r)=>Math.max(e,Math.abs(r[3]),Math.abs(r[4])),0)
      console.log(site,mode,'head near edge',bad.length,'/',all.length,'peak',extreme.toFixed(3))
    }
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
}finally{await close()}

