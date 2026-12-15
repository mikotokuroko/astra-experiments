// Repeat the cold start in a fresh profile. Observe state and hardware clock
// changes on the game's own context without requesting an input device.
import assert from 'node:assert/strict'
import {browserSession} from '../browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const engine=process.env.ORREL_BROWSER||'chrome'
const runs=Number(process.argv[2]||4)
const results=[]
for(let run=0;run<runs;run++){
  const {page,launch,close,failed,errors}=await browserSession({
    url:process.env.ORREL_URL||'http://127.0.0.1:8749/',width:1120,height:700,engine
  })
  try{
    await page.addInitScript(()=>{
      const Context=window.AudioContext||window.webkitAudioContext
      const audio=window.outputLog={events:[],ctx:null,click:0}
      const observe=origin=>audio.events.push({
        origin,at:Math.round(performance.now()),state:audio.ctx.state,output:audio.ctx.currentTime,
      })
      function listen(){
        audio.click=performance.now()
        if(audio.ctx)observe('enter')
      }
      window.addEventListener('click',e=>{if(e.target.closest('#begin'))listen()},true)
      window.AudioContext=class extends Context{
        constructor(...args){
          super(...args)
          audio.ctx=this
          observe('created')
          this.addEventListener('statechange',()=>observe('state'))
        }
      }
    })
    await launch()
    const title=await page.evaluate(()=>window.outputLog.ctx.state)
    assert.equal(title,'suspended','The title should not run an audio device')
    await page.locator('#begin').click()
    const waitForOutput=()=>page.waitForFunction(()=>{
      const stats=window.orrel.audio.stats(),timer=window.outputLog.ctx
      return stats.ready&&stats.state==='running'&&timer.currentTime>.13&&stats.voices>0
    },null,{timeout:6500})
    await waitForOutput()
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>window.orrel.game.paused&&window.orrel.audio.stats().state==='suspended',null,{timeout:5000})
    const pauseTime=await page.evaluate(()=>window.outputLog.ctx.currentTime)
    await page.locator('#menu [data-command=resume]').click()
    await waitForOutput()
    await page.waitForFunction(s=>window.outputLog.ctx.currentTime>s+.24,pauseTime,{timeout:5000})
    assert.deepEqual(errors,[])
    assert.deepEqual(failed,[])
  }finally{
    const trace=await page.evaluate(()=>{
      const {events,click}=window.outputLog
      return events.map(e=>[Math.round(e.at-click),e.origin,e.state,+e.output.toFixed(3)])
    })
    console.log(engine,run+1,JSON.stringify(trace))
    results.push(trace)
    await close()
    await mkdir('.cache/qa',{recursive:true})
    await writeFile('.cache/qa/device-'+engine+'.json',JSON.stringify(results,null,2))
  }
}

