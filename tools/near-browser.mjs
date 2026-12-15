// Follow the same control sequence as the steep recovery test. The
// inspection clock rolls all the way through, drawing the last segment
// at 30 Hz with the same camera and character updates as the game.
import assert from 'node:assert/strict'
import {browserSession} from './browser.mjs'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const run=process.argv[2]||'view'
const {page,launch,close,errors,failed,shot}=await browserSession({url,width:1280,height:800})
try{
  await launch()
  await page.evaluate(()=>{
    const {game:g,freeze,ctx,draw}=window.orrel
    freeze();ctx.selectPreset('high')
    g.time=0;g.enter(true)
    const empty={x:0,z:0,look:0,tilt:0,run:false,bank:0,throttle:0,climb:0}
    const input=changes=>({...empty,...changes})
    const walk=input({z:1})
    while(g.focus!=='sable'&&g.time<13)g.step(1/120,walk)
    if(g.focus!=='sable')throw Error('Opening approach failed')
    g.interact()
    while(g.mode!=='perched'&&g.time<23)g.step(1/120,empty)
    g.cameraMode=1
    const tasks=[
      [6.46],[.77,{throttle:1,bank:1}],[7,{throttle:1}],[2],
      [18,{climb:1}],[3.61,{bank:-1}],[.87],[8.96,{climb:-1}],[2.61],
      [5.4,{bank:1,climb:1}],[1.4,{climb:1,bank:-1}]
    ]
    const list=tasks.flatMap(([time,keys])=>Array(Math.round(time*30)).fill(input(keys)))
    for(let i=0;i<Math.round(.53*30)*4;i++)g.step(1/120,empty)
    g.jumpOrLaunch()
    let index=0
    window.steer=target=>{
      while(g.mode!=='flying'||g.elapsed<target-.001){
        const controls=list[index++]
        if(!controls)throw Error('End of flight')
        for(let i=0;i<4;i++)g.step(1/120,controls)
        if(g.mode==='flying'&&g.elapsed>=40)draw(1/30,index===1)
      }
      return [g.elapsed,g.pitch,g.bank,g.beat].map(n=>+n.toFixed(3))
    }
  })
  for(const t of [42,43,43.8,44.3,44.57,44.67,44.77,44.88,45,45.12,45.3,45.66,46.1,46.8,47.95,48.52,49.17,49.7,50.2]){
    const pose=await page.evaluate(t=>window.steer(t),t)
    console.log(pose.join(' '))
    await shot('.cache/near/'+run+'/t'+t+'.jpg')
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
}finally{await close()}
