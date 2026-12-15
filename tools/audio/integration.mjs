// Real, isolated local browser session. The only audio monitored is the game
// mix handed to MediaRecorder. No system output, microphone or camera access.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const port = Number(process.argv[2] ?? 5189)
assert.ok(Number.isInteger(port) && port>0 && port<65536)
const url = 'http://127.0.0.1:'+port+'/?inspect=orrel'
const browser = await chromium.launch({
  headless:true,channel:'chrome',args:['--mute-audio'],
})
const page = await browser.newPage({viewport:{width:960,height:600}})
const errors = [], resources = []
page.on('pageerror', e => errors.push(e.message))
page.on('console', msg=>{if(msg.type()==='error') errors.push(msg.text().slice(0,480))})
page.on('response', r=>{ if(r.url().includes('orrel.wav')) resources.push([r.status(),r.url()]) })
page.setDefaultTimeout(45000)

async function measure() {
  return page.evaluate(async()=>{
    const {analyser,buffer} = window.meter
    let sum=0,peak=0
    for(let i=0;i<8;i++) {
      await new Promise(resolve=>setTimeout(resolve,35))
      analyser.getFloatTimeDomainData(buffer)
      for(const value of buffer) {
        sum+=value*value
        peak=Math.max(peak,Math.abs(value))
      }
    }
    const db = x => +(20*Math.log10(Math.max(1e-9,x))).toFixed(2)
    const {audio,frame,game} = window.orrel
    return {
      mode:game.mode, paused:game.paused, time:+frame.time.toFixed(2),
      rms:db(Math.sqrt(sum/(8*buffer.length))), peak:db(peak),
      ...audio.stats(),
    }
  })
}

try {
  console.log('Local build', url,'Chrome',browser.version())
  await page.goto(url, {waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.documentElement.dataset.ready==='true')
  assert.ok((await page.evaluate(()=>window.orrel?.audio.stats().state))==='idle')
  await page.locator('#begin').click()
  await page.waitForFunction(()=>window.orrel?.audio.stats().ready===true)
  const track = await page.evaluate(async()=>{
    const {audio} = window.orrel
    const stream = audio.stream()
    const ctx = new AudioContext()
    await ctx.resume()
    const source = ctx.createMediaStreamSource(stream), analyser=ctx.createAnalyser()
    const silent = ctx.createGain()
    silent.gain.value=0
    analyser.fftSize=2048
    source.connect(analyser)
    analyser.connect(silent)
    silent.connect(ctx.destination)
    const chunks=[]
    const rec = new MediaRecorder(stream,{mimeType:'audio/webm;codecs=opus'})
    rec.ondataavailable = e=> chunks.push(e.data)
    rec.start(160)
    window.meter={ctx,source,analyser,buffer:new Float32Array(2048),rec,chunks}
    return stream.getAudioTracks().map(t=>[t.kind,t.readyState,t.getSettings().channelCount])
  })
  console.log('Recording tap',track)
  assert.equal(track.length,1)
  assert.equal(track[0][1],'live')
  const initial=await measure()
  console.log('Opening',initial)
  assert.ok(initial.peak>-60 && initial.peak<0)
  await page.keyboard.press('m')
  await page.waitForFunction(()=>window.orrel.game.prefs.muted)
  await page.waitForTimeout(300)
  const quiet=await measure()
  console.log('Muted',quiet)
  assert.ok(quiet.rms<-82)
  await page.keyboard.press('m')
  await page.waitForFunction(()=>!window.orrel.game.prefs.muted)
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>window.orrel.game.paused && window.orrel.audio.stats().state==='suspended')
  await page.locator('#menu [data-command=options]').click()
  await page.locator('#menu [data-setting=music]').evaluate(el=>{
    el.value='.47'
    el.dispatchEvent(new Event('input',{bubbles:true}))
  })
  assert.equal(await page.evaluate(()=>window.orrel.game.prefs.music),.47)
  await page.keyboard.press('Escape')
  await page.locator('#menu [data-command=resume]').click()
  await page.waitForFunction(()=>window.orrel.audio.stats().state==='running')
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>window.orrel.game.mode==='walk')
  await page.keyboard.press('f')
  await page.keyboard.down('w')
  await page.waitForTimeout(600)
  await page.keyboard.up('w')
  const restored=await measure()
  console.log('Resumed on foot',restored)
  assert.ok(restored.peak>-60 && restored.peak<0)
  const clipBytes=await page.evaluate(async()=>{
    const {rec,chunks,ctx}=window.meter
    const stop = new Promise(resolve=>{rec.onstop=()=>resolve()})
    rec.stop()
    await stop
    await ctx.close()
    return chunks.reduce((n,c)=>n+c.size,0)
  })
  assert.ok(clipBytes>5000)
  console.log('Encoded game audio',clipBytes,'bytes')
  await page.reload({waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.documentElement.dataset.ready==='true')
  assert.equal(await page.evaluate(()=>window.orrel.game.prefs.music),.47)
  console.log('Persisted music selection, resources',resources)
  assert.ok(resources.length && resources.every(([code])=>code===200 || code===304))
  assert.deepEqual(errors,[])
  console.log('Integrated audio passed')
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
