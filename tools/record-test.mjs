// Play the local movie in a standalone browser tab. Check reported
// dimensions, seeking in both directions and playback with no network.
import {browserSession} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'

const file=process.argv[2]||'documentation/The Ninth Bell.mp4'
const url=pathToFileURL(file)
const {page,close,failed,errors}=await browserSession({width:1160,height:710})
const remote=[]
// WebKit's standalone player builds its native controls from local
// blob:null resources. A URL resolved to a network host is unexpected.
page.on('request',r=>{if(!/^(?:file:|blob:null\/)/.test(r.url()))remote.push(r.url())})
try{
  await page.goto(url.href,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>{
    const v=document.querySelector('video')
    if(v)v.muted=true
    return v?.readyState>=1||!!v?.error
  },null,{timeout:16000})
  const report=await page.evaluate(async()=>{
    const video=document.querySelector('video')
    video.pause()
    if(video.error)throw Error('Movie error '+video.error.code+' '+video.error.message)
    const result={duration:video.duration,width:video.videoWidth,height:video.videoHeight,seeks:[]}
    for(const target of [.55,.95,.16,.86,.28]){
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('Could not seek to '+target)),9000)
        video.addEventListener('seeked',()=>{clearTimeout(timer);resolve()},{once:true})
        video.currentTime=video.duration*target
      })
      result.seeks.push([target,video.currentTime,video.readyState])
    }
    return result
  })
  console.log(report)
  assert.equal(report.width/report.height,16/9)
  assert.ok(Number.isFinite(report.duration)&&report.duration>60)
  for(const [f,seconds,ready] of report.seeks){
    assert.ok(Math.abs(f*report.duration-seconds)<.2)
    assert.ok(ready>=2)
  }
  await page.evaluate(()=>document.querySelector('video').play())
  await page.waitForFunction(t=>document.querySelector('video').currentTime>t+.3,report.seeks.at(-1)[1],{timeout:9000})
  await page.evaluate(()=>document.querySelector('video').pause())
  assert.deepEqual(remote,[])
  assert.deepEqual(failed,[])
  // Standalone WebKit media documents hand off loading to AVFoundation.
  // Require the actual player to report no decode or resource error.
  const notice='Failed to load resource: Plug-in handled load'
  assert.deepEqual(errors.filter(msg=>process.env.ORREL_BROWSER!=='webkit'||msg!==notice),[])
  assert.equal(await page.evaluate(()=>document.querySelector('video').error?.code||0),0)
  // Keep checks for unrelated input movies separate from release evidence.
  if(!process.argv[2]){
    const engine=process.env.ORREL_BROWSER==='webkit'?'webkit':'chrome'
    await fs.mkdir('.cache/qa/recording',{recursive:true})
    await fs.writeFile('.cache/qa/recording/player-'+engine+'.json',JSON.stringify({...report,
      played:true,remote,failed,decodeError:0},null,2))
  }
  console.log('Local playback, timing and seeking passed.')
}finally{
  await close()
}
