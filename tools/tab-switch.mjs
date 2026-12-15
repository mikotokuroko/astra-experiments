// Use only Chrome for Testing with a new, disposable profile. Playwright's
// regular launch override pins focus on every tab, even in headed mode.
// The documented noDefaults option leaves native visibility intact.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtempDisposableSync} from 'node:fs'
import {once} from 'node:events'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createInterface} from 'node:readline'
const profile=mkdtempDisposableSync(join(tmpdir(),'ninth-bell-qa-'))
const chrome=spawn(chromium.executablePath(),[
  '--user-data-dir='+profile.path,'--remote-debugging-port=0','--remote-debugging-address=127.0.0.1',
  '--disable-background-networking','--no-first-run','--no-default-browser-check','--mute-audio',
  // Keep Chromium from treating the entire window as a background tab
  // when another window overlaps it. Switching actual tabs remains native.
  '--disable-backgrounding-occluded-windows',
  ...(process.argv.includes('--headless')?['--headless=new']:[]),
  '--use-angle=metal','--window-size=1120,704','about:blank'
],{stdio:['ignore','ignore','pipe']})
const closed=once(chrome,'exit')
const timeout=setTimeout(()=>chrome.kill(),135000)
let browser,page
try{
  let endpoint
  const output=createInterface(chrome.stderr)
  for await(const line of output){
    const match=line.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/\S+)/)
    if(match){endpoint=match[1];break}
  }
  assert.ok(endpoint)
  browser=await chromium.connectOverCDP(endpoint,{noDefaults:true,isLocal:true})
  const context=browser.contexts()[0],errors=[],failed=[]
  page=context.pages()[0]||await context.newPage()
  page.on('pageerror',e=>{errors.push(String(e));console.error('Page',e)})
  page.on('console',msg=>{if(msg.type()==='error')console.error('Browser',msg.text().slice(0,440))})
  page.on('response',response=>{if(response.status()>399)failed.push(response.url())})
  await page.bringToFront()
  await page.goto((process.env.ORREL_URL||'http://127.0.0.1:8749/')+'?inspect=orrel')
  if(process.argv.includes('--loading')){
    const cover=await context.newPage()
    await cover.bringToFront()
    await page.waitForFunction(()=>document.hidden,null,{polling:50,timeout:8000})
    console.log('Background while loading',await page.locator('#progress').evaluate(el=>el.style.transform))
    await page.bringToFront()
    await cover.close()
    await page.waitForFunction(()=>!document.hidden,null,{polling:50,timeout:8000})
  }
  console.log('Initial state',await page.evaluate(()=>[document.visibilityState,document.hasFocus(),document.title]))
  await page.waitForFunction(()=>window.orrel&&document.getElementById('loading').hidden||!document.getElementById('retry')?.hidden,null,{timeout:95000,polling:80})
  assert.ok(await page.evaluate(()=>!!window.orrel))
  await page.evaluate(()=>{
    window.visibilityLog=[]
    for(const [target,event] of [[window,'blur'],[document,'visibilitychange'],[window,'focus']]){
      target.addEventListener(event,()=>window.visibilityLog.push([event,document.visibilityState,document.hasFocus(),window.orrel.game.paused]))
    }
  })
  await page.locator('#begin').click()
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>window.orrel.game.mode==='walk'&&window.orrel.audio.stats().state==='running'&&window.orrel.audio.stats().ready)
  const p=await page.evaluate(()=>({
    webm:MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus'),
    h264:MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42002A,mp4a.40.2'),
    mp4:MediaRecorder.isTypeSupported('video/mp4'),
    tracks:window.orrel.audio.stream()?.getAudioTracks().length
  }))
  console.log('Recording support',p)
  await page.keyboard.down('w')
  const other=await context.newPage()
  await other.bringToFront()
  console.log('Tab states',await page.evaluate(()=>[document.visibilityState,document.hasFocus()]),await other.evaluate(()=>[document.visibilityState,document.hasFocus()]))
  await page.waitForFunction(()=>window.orrel.game.paused&&document.hidden,null,{polling:200,timeout:10000})
  const info=()=>page.evaluate(()=>({time:window.orrel.game.time,player:window.orrel.game.player.toArray(),paused:window.orrel.game.paused,menu:!document.getElementById('menu').hidden,hidden:document.hidden}))
  const paused=await info()
  assert.ok(paused.paused&&paused.menu&&paused.hidden)
  await other.evaluate(()=>new Promise(resolve=>{let n=17;requestAnimationFrame(function frame(){if(--n)requestAnimationFrame(frame);else resolve()})}))
  await page.bringToFront()
  await other.close()
  await page.keyboard.up('w')
  const returned=await info()
  assert.ok(!returned.hidden&&returned.paused&&returned.menu)
  assert.equal(paused.time,returned.time)
  assert.deepEqual(paused.player,returned.player)
  console.log('Actual browser events',await page.evaluate(()=>window.visibilityLog))
  await page.locator('[data-command="resume"]').click()
  await page.waitForFunction(t=>window.orrel.game.time>t+.3,paused.time)
  const continued=await info()
  assert.ok(!continued.menu&&!continued.paused)
  assert.deepEqual(continued.player,paused.player)
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
  console.log('Verified tab switch, frozen game, visible menu on return, cleared keys and recovery')
}catch(err){
  console.error(err)
  if(page)console.log(await page.evaluate(()=>[window.visibilityLog,document.visibilityState,document.hasFocus(),document.title,document.querySelector('#status')?.innerText,document.querySelector('#progress')?.style?.transform]).catch(()=>null))
  process.exitCode=1
}finally{
  if(browser)await browser.close().catch(()=>{})
  if(chrome.exitCode===null)chrome.kill()
  await closed
  clearTimeout(timeout)
  profile.remove()
}
