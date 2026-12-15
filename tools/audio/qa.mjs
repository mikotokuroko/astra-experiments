// Local Web Audio acceptance test. No server, outside requests or speaker output.
// Run from the project root with node tools/audio/qa.mjs [--chrome] [--listen].
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const option = name => process.argv.includes('--'+name)
const root = fileURLToPath(new URL('../../', import.meta.url))
const browser = await chromium.launch({ headless:true, args:['--mute-audio'], ...(option('chrome') ? {channel:'chrome'} : {}) })
const page = await browser.newPage()
const errors = []
let failBank = false
page.on('pageerror', e => errors.push(e.message))
page.on('console', m => { if (m.type()==='error' && !failBank) errors.push(m.text()) })
try {
  await page.route('**/*', async route => {
    const u = new URL(route.request().url())
    const path = u.pathname
    if (u.origin !== 'http://127.0.0.1') return route.abort()
    if (path === '/') return route.fulfill({contentType:'text/html', body:'<button>Listen</button><link rel="icon" href="data:,">'})
    if (/^\/src\/audio\/\w+\.js$/.test(path)) return route.fulfill({
      contentType:'text/javascript', body:await readFile(root+path),
    })
    if (path === '/assets/audio/orrel.wav') return route.fulfill({
      contentType:'audio/wav', body:failBank ? Buffer.alloc(8) : await readFile(root+'/public'+path),
    })
    errors.push('Unexpected request to '+path)
    return route.abort()
  })
  await page.goto('http://127.0.0.1/')
  console.log('Browser',browser.version())
  await page.evaluate(async () => {
    const api = await import('/src/audio/index.js')
    window.audio = api.createAudio()
    window.audio.settings({master:.91, music:.65, muted:false})
    window.audio.preload()
    window.audio.update({
      time:0, dt:.016, flight:0, site:'home', player:{x:1,y:220,z:620}, dragon:{x:0,y:220,z:613},
      camera:{position:{x:1,y:222,z:623}},
    })
    document.querySelector('button').onclick = () => {
      window.ready = window.audio.start()
      window.audio.event('thunder')
      window.audio.event('bell')
    }
  })
  await page.getByRole('button').click()
  assert.equal(await page.evaluate(()=>window.ready),true)
  await page.waitForFunction(()=>window.audio.stats().state==='running')
  const loaded = await page.evaluate(()=>window.audio.stats())
  assert.ok(loaded.ready && loaded.voices > 14)
  console.log('Gesture and queued events',loaded)
  await page.evaluate(()=>{
    for(let i=0; i<9; i++) {
      window.audio.pause(true)
      window.audio.settings({muted:i%2===0,master:i%3===0 ? .1 : 1})
      window.audio.pause(false)
    }
    window.audio.pause(true)
  })
  await page.waitForFunction(()=>window.audio.stats().state==='suspended')
  await page.evaluate(()=>{window.audio.pause(false);window.audio.settings({muted:false})})
  await page.waitForFunction(()=>window.audio.stats().state==='running')
  assert.equal(await page.evaluate(async()=>{
    const a = window.audio
    a.dispose()
    a.dispose()
    return !await a.start() && a.stats().state==='closed'
  }),true)
  const restricted = await page.evaluate(async()=>{
    const {createAudio} = await import('/src/audio/index.js')
    const Original = window.AudioContext
    const outcomes = []
    try {
      for (const forbid of ['construct','decode']) {
        let permitted = false
        window.AudioContext = class extends Original {
          constructor(opts) {
            if (!permitted && forbid==='construct') throw new Error('This browser defers the device')
            super(opts)
          }
          decodeAudioData(wave) {
            if (!permitted && forbid==='decode') throw new Error('This browser defers decode')
            return super.decodeAudioData(wave)
          }
        }
        const a = createAudio()
        try {
          await a.preload()
          await Promise.resolve()
          const before = a.stats()
          permitted = true
          const success = await a.start()
          outcomes.push([before.state,before.ready,success,a.stats().ready])
        } finally { a.dispose() }
      }
    } finally { window.AudioContext = Original }
    return outcomes
  })
  assert.deepEqual(restricted,Array.from({length:2},()=>['idle',false,true,true]))
  console.log('Recovered when the device or bank decode had to wait for entry')
  failBank = true
  assert.equal(await page.evaluate(async()=>{
    const {createAudio} = await import('/src/audio/index.js')
    const a = createAudio()
    try {
      const ok = await a.start()
      a.event('turn')
      a.settings({muted:true})
      return ok
    } finally { a.dispose() }
  }),false)
  failBank = false
  console.log('Pause, resume, disposal and corrupt audio fallback passed')

  const report = await page.evaluate(async (listen)=>{
    const {audioScene} = await import('/src/audio/index.js')
    const {createMixer} = await import('/src/audio/mixer.js')
    const {createScore} = await import('/src/audio/score.js')
    const {clips} = await import('/src/audio/clips.js')
    const raw = await (await fetch('/assets/audio/orrel.wav')).arrayBuffer()
    const sr = 48000, seconds = 100, fps = 24
    const ctx = new OfflineAudioContext(2, sr*seconds, sr)
    const bank = await ctx.decodeAudioData(raw)
    if (bank.duration < Math.max(...Object.values(clips).map(([a,b])=>a+b))) throw Error('short bank')
    const scene = audioScene(ctx, bank, {master:.72,music:.76,effects:.85})
    const events = [
      [0,'thunder'], [1.5,'bell',[35,350,673]], [5.2,'page'], [7.3,'mount'], [9.2,'takeoff'],
      [24.6,'land'], [25.6,'dismount'], [26.5,'call'], [28.1,'lift'], [34.8,'select'], [35.1,'turn'],
      [35.4,'turn'], [35.7,'turn'], [35.93,'wrong'], [37,'seal'], [38,'release',[0,-53,-783]],
      [49.1,'lift'], [52.7,'return'], [62.2,'mount'], [63.9,'takeoff'], [74.7,'land'],
      [76,'ending',[35,350,673]], [91,'chime'], [94,'pulse'],
    ]
    const linear = (x,start,end) => Math.min(1,Math.max(0,(x-start)/(end-start)))
    const pos = (x,y,z) => ({x,y,z})
    let reduction = 0
    function tick(i) {
      const t = i/fps
      const outward = linear(t,9.2,24.6), home = linear(t,63.9,74.7)
      const direction = outward-home
      const flying = (t>=9.2 && t<24.6) || (t>=63.9 && t<74.7)
      const yaw = flying ? (t>=63.9 ? Math.PI : 0) : .85*Math.sin(.36*t)
      const inside = linear(t,28.2,30.7)-linear(t,49.1,51.7)
      const mounted = (t>=7.3&&t<25.6) || (t>=62.2&&t<76)
      const flight = flying ? 1 : 0
      const dragon = pos(0,9 + 211*(1-direction)**3,613-1346*direction)
      const head = pos(0,dragon.y+3.8,dragon.z-5.4*Math.cos(yaw))
      const player = mounted ? dragon : pos(-5,dragon.y-64*inside,dragon.z+6-49*inside)
      const mode = t>=38 && t<49 ? 'ritual' : t>=52.7 && t<64.7 ? 'reunion' :
        t>=76 && t<90 ? 'ending' : t>34&&t<38 ? 'puzzle' : flying ? 'flying' : 'walk'
      const camera = {position:pos(0,player.y+(flying?8:3.4),player.z+(flying?20:5)*Math.cos(yaw)),
        quaternion:{x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}}
      scene.update({
        time:t,dt:1/fps,walk:!mounted && (t<7||t>25.6&&t<34||t>49&&t<52.7||t>91) ? 1:0,
        run:t>4 && t<7, jump:t>5.3 && t<5.81 ? .5 : 0, gait:t*1.83, mounted, flight, player, dragon, dragonHead:head, camera, indoors:inside, weather:.6,
        site:inside>.5?'crypt':direction>.5?'priory':'home', mode,
        beat:(t*.89)%1, flap:t>15&&t<18?0:.77, bank:.74*Math.sin(t*.91), speed:flying?47:1.5,
        rings:[Math.floor(t*4)%9,1,4], phase:linear(t,38,49), restored:t>=49, clearance:dragon.y,
      })
      while(events.length && events[0][0]<=t) {
        const [,name,p] = events.shift()
        scene.event(name,p)
      }
      if (i===96*fps) scene.settings({muted:true})
      if (i===98*fps) scene.settings({muted:false})
      reduction = Math.min(reduction,scene.stats().reduction)
    }
    tick(0)
    let stop = ctx.suspend(1/fps)
    const output = ctx.startRendering()
    for (let i=1;i<seconds*fps;i++) {
      await stop
      tick(i)
      if (i+1<seconds*fps) stop=ctx.suspend((i+1)/fps)
      await ctx.resume()
    }
    const data = await output
    const stats = scene.stats()
    scene.dispose()
    const dB = a => +(20*Math.log10(Math.max(1e-9,a))).toFixed(2)
    function measure(l,r,from,to) {
      let pk=0, l2=0, r2=0, side=0, jump=0
      const a = Math.round(from*sr), b=Math.round(to*sr)
      for(let i=a;i<b;i++) {
        const x=l[i], y=r[i]
        if (!Number.isFinite(x+y)) throw Error('nonfinite sample '+i)
        pk = Math.max(pk,Math.abs(x),Math.abs(y))
        l2+=x*x
        r2+=y*y
        side+=(x-y)*(x-y)
        if(i>0) jump=Math.max(jump,Math.abs(x-l[i-1]),Math.abs(y-r[i-1]))
      }
      return {peak:dB(pk), rms:dB(Math.sqrt((l2+r2)/2/(b-a))), width:dB(Math.sqrt(side/2/(b-a))),
        balance:dB(Math.sqrt((l2+1e-12)/(r2+1e-12))),jump:dB(jump)}
    }
    const left=data.getChannelData(0), right=data.getChannelData(1)
    const windows = {}
    for (const [name,a,b] of [
      ['whole',0,seconds],['opening',0,7],['takeoff',7,12],['flight',13,23],['arrival',23,29],['crypt',31,34],
      ['mechanism',35,38],['release',38,49],['return',52,62],['flight home',64,74.7],['ending',76,90],
      ['after',91,95],['mute',96.5,97.9],['resume',98.1,100],
    ]) windows[name]=measure(left,right,a,b)
    if (listen) {
      // In-memory preview for manual inspection, outside the game bundle.
      const pairs = [[0,12],[14,19],[24,31],[34.5,49],[52.6,58],[75.8,90]]
      const pcm = new Int16Array(Math.round(pairs.reduce((n,[a,b])=>n+(b-a),0)*sr/2))
      let j=0
      for(const [a,b] of pairs) {
        for(let i=Math.round(a*sr);i<Math.round(b*sr);i+=2) {
          const scale=linear(i-a*sr,0,480)*linear(b*sr-i,0,480)
          pcm[j++]=Math.round(scale*(left[i]+right[i]+left[i+1]+right[i+1])*8191)
        }
      }
      const arr = new Uint8Array(pcm.buffer)
      window.preview = []
      for(let i=0;i<arr.length;i+=24576) window.preview.push(btoa(String.fromCharCode(...arr.subarray(i,i+24576))))
    }
    const bells = []
    createScore({now:()=>0,bedLevel(){},voice(id,{at}){if(id==='bell')bells.push(at)}}).event('ending')
    const panCtx = new OfflineAudioContext(2,sr*2,sr)
    const dry = createMixer(panCtx,bank)
    dry.settings({master:1,effects:1})
    dry.update({camera:{position:pos(0,0,0)}})
    dry.voice('step0',{pos:[-5,0,-1],at:.2,gain:.3,wet:0})
    dry.voice('step0',{pos:[5,0,-1],at:1.2,gain:.3,wet:0})
    const pan = await panCtx.startRendering()
    dry.dispose()
    const l = pan.getChannelData(0), r = pan.getChannelData(1)
    const panning = [measure(l,r,0,1).balance, measure(l,r,1,2).balance]
    // Independent faders at 44.1 kHz. Render only the intended bus, then
    // overdrive an offline-only overlap test to verify the output ceiling.
    const alt = 44100
    const busCtx=new OfflineAudioContext(2,alt*5,alt)
    const submix=createMixer(busCtx,bank)
    submix.settings({master:1,music:0,effects:1})
    for (const at of [.23,1.94]) {
      submix.voice('latch',{at,gain:.46,wet:0,bus:'music'})
      submix.voice('latch',{at:at+.64,gain:.46,wet:0,bus:'fx'})
    }
    for(let n=0;n<24;n++) submix.voice('talons',{at:3.4,gain:.8,wet:0,bus:'music',rate:1+n*.002})
    const switchAt = busCtx.suspend(1.62)
    const rendered = busCtx.startRendering()
    await switchAt
    submix.settings({master:1,music:1,effects:0})
    await busCtx.resume()
    const busData=await rendered
    function peakRange(data,from,to) {
      let peak=0
      for(let side=0;side<2;side++) {
        const segment=data.getChannelData(side)
        for(let i=Math.round(from*alt);i<Math.round(to*alt);i++) peak=Math.max(peak,Math.abs(segment[i]))
      }
      return dB(peak)
    }
    const faders=[peakRange(busData,0,.69),peakRange(busData,.79,1.49),
      peakRange(busData,1.88,2.53),peakRange(busData,2.58,3.25)]
    submix.dispose()
    const skipCtx = new OfflineAudioContext(2,alt*9,alt)
    const isolated=createMixer(skipCtx,bank)
    isolated.settings({master:1,effects:1,music:0})
    const score = createScore(isolated)
    score.event('ending')
    score.update({mode:'ending'})
    const change=skipCtx.suspend(.71)
    const tail=skipCtx.startRendering()
    await change
    score.update({mode:'walk'})
    await skipCtx.resume()
    const skipTail=peakRange(await tail,5.2,8.99)
    isolated.dispose()
    return {windows,stats,peakReduction:reduction,seconds,bankDuration:bank.duration,
      faders,skipTail,stress:peakRange(busData,3.36,4.94),
      voicesReleased:scene.stats().voices===0,bells,panning}
  },option('listen'))
  console.table(report.windows)
  console.log('Voices',report.stats,'Lowest reduction',report.peakReduction.toFixed(2),'dB')
  console.log('Bell onsets',report.bells,'Stereo bias in dB',report.panning)
  if (option('listen')) {
    const payload=Buffer.from((await page.evaluate(()=>window.preview)).join(''),'base64')
    const header=Buffer.alloc(44)
    header.write('RIFF');header.writeUInt32LE(payload.length+36,4);header.write('WAVEfmt ',8)
    header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22)
    header.writeUInt32LE(24000,24);header.writeUInt32LE(48000,28);header.writeUInt16LE(2,32)
    header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(payload.length,40)
    await writeFile(root+'tools/audio/listen.wav',Buffer.concat([header,payload]))
  }
  console.log('Bus peaks',report.faders,'Stress peak',report.stress,'Skipped ending tail',report.skipTail)
  assert.ok(report.faders[0]<-80 && report.faders[1]>-35 && report.faders[2]>-35 && report.faders[3]<-80)
  assert.ok(report.stress<-.8 && report.stress>-8)
  assert.ok(report.skipTail<-80)
  assert.equal(report.bells.length,9)
  assert.ok(report.panning[0]>6 && report.panning[1]<-6)
  assert.ok(report.windows.whole.peak < -.8)
  assert.ok(report.windows.mute.rms < -82)
  for (const [name, levels] of Object.entries(report.windows)) {
    if (name!=='mute') assert.ok(levels.rms > -55, 'silence in '+name)
  }
  assert.ok(report.voicesReleased)
  assert.ok(report.stats.peakVoices < 89)
  assert.deepEqual(errors,[])
  console.log('Audio acceptance passed')
} finally {
  await browser.close()
}
