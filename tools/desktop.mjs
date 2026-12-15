// Stock production entry point. This run leaves the internal state and game
// clock alone. Only a fresh browser profile and the visible controls are used.
import {browserSession} from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,context,launch,shot,errors,failed,close}=await browserSession({
  url,width:1440,height:900,pixel:1.5,diagnostic:false
})
const report={browser:'',checks:[],errors,failed}
const log=check=>{report.checks.push(check);console.log('✓',check)}
const save='house.orrel.v1'
const dir='.cache/qa/desktop/'
const key=k=>page.keyboard.press(k)
const choose=k=>page.locator('[data-command="'+k+'"]:visible').first().click({timeout:4200})
const screen=()=>page.locator('#menu').isVisible()
const wait=async(selector,txt,timeout=15500)=>page.waitForFunction(
  ([s,t])=>document.querySelector(s)?.innerText?.includes(t),[selector,txt],{timeout})
const waitForGame=()=>page.waitForFunction(()=>document.documentElement.dataset.ready&&document.getElementById('loading').hidden,null,{timeout:95000})
async function loadGame(){
  await launch()
  assert.equal(await page.evaluate(()=>'orrel' in window),false)
  report.browser=await page.evaluate(()=>navigator.userAgent)
  assert.equal(await page.locator('#begin').textContent(),'Enter')
  log('Loaded the standard game without diagnostic switches or pre-existing progress')
  const sizes=[[1024,720],[1728,1117],[2560,1080],[1180,820],[840,1100],[1440,900]]
  report.sizes=[]
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    const size=await page.evaluate(()=>{
      const el=id=>document.querySelector(id)
      const canvas=el('#world')
      const b=el('#begin').getBoundingClientRect(),h=el('h1').getBoundingClientRect(),mark=el('#arrival .heraldry').getBoundingClientRect()
      return {w:innerWidth,h:innerHeight,buffer:[canvas.width,canvas.height],fits:b.bottom<innerHeight&&b.y>0&&mark.top>0&&h.x>0&&h.right<innerWidth}
    })
    assert.equal(size.fits,true,JSON.stringify(size))
    assert.ok(Math.abs(size.buffer[0]/size.buffer[1]-width/height)<.01)
    report.sizes.push(size)
    await shot(dir+'title-'+width+'.jpg')
  }
  log('Canvas and title controls fit at all six viewport sizes')
  await choose('options')
  await page.locator('[data-setting="steering"]').selectOption('locked')
  await page.locator('[data-setting="quality"]').selectOption('balanced')
  await choose('back')
  await choose('enter')
  await wait('#skipper','Skip')
  await page.waitForFunction(()=>document.pointerLockElement||document.querySelector('#caption').innerText.length>0,null,{timeout:7000})
  await key('Space')
  await wait('#hints','Call Sable')
  report.locked=await page.evaluate(()=>document.pointerLockElement===document.querySelector('#world'))
  if(report.locked){
    await page.evaluate(()=>document.exitPointerLock())
    await page.locator('#menu').waitFor({state:'visible',timeout:3000})
    await wait('#menu','Resume')
    log('Captured pointer on entry and showed the pause menu when the browser released it')
  }else{
    await key('Escape');log('Browser declined capture, reached pause using keyboard fallback')
  }
  await choose('options')
  await page.locator('[data-setting="steering"]').selectOption('drag')
  await choose('back');await choose('resume')
  await page.keyboard.down('w')
  try{await wait('#verb','Mount Sable',5500)}finally{await page.keyboard.up('w')}
  await key('e')
  await wait('#verb','Take off')
  await shot(dir+'saddle.jpg')
  log('Walked from the terrace to the saddle in real time')
  let other=await context.newPage()
  await other.bringToFront()
  report.afterSwitch=await page.evaluate(()=>({hidden:document.hidden,focused:document.hasFocus(),paused:!document.querySelector('#menu').hidden}))
  await page.bringToFront()
  await other.close()
  if(report.afterSwitch.paused)log('Switching tabs interrupted play and opened pause')
  else{
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    log('The headless context kept its first tab visible, tested the blur handler using an explicit event')
  }
  assert.ok(await screen())
  await choose('resume')
  await key('Space')
  await wait('#hints','Follow river',12500)
  await key('g')
  await wait('#caption','Following the river')
  await shot(dir+'flight.jpg')
  await key('Escape');assert.ok(await screen())
  await choose('credits');await wait('#menu','Poly Haven')
  await choose('back');await choose('resume')
  log('Completed takeoff in real time and checked guide, pause, credits and resume')
  await page.reload()
  await waitForGame()
  assert.equal(await page.locator('#begin').textContent(),'Continue')
  await key('Enter')
  await wait('#hints','Call Sable')
  await key('Escape');await choose('options')
  assert.equal(await page.locator('[data-setting="quality"]').inputValue(),'balanced')
  assert.equal(await page.locator('[data-setting="steering"]').inputValue(),'drag')
  log('Reload during flight restored the terrace and user settings')
  await page.evaluate(k=>localStorage.setItem(k,'{damaged'),save)
  await page.reload();await waitForGame()
  assert.equal(await page.locator('#begin').textContent(),'Enter')
  await key('Enter');await wait('#skipper','Skip');await key('Space');await wait('#hints','Call Sable')
  const result=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).progress.intro,save)
  assert.equal(result,true)
  log('A damaged save started a new game and was repaired on entry')
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage disabled for this test','SecurityError')}}))
  await page.reload();await waitForGame()
  await key('Enter');await wait('#skipper','Skip');await key('Space');await wait('#hints','Call Sable')
  await key('Escape')
  await wait('#menu','disabled local saves')
  await choose('resume')
  log('With local storage disabled, the game remained playable and reported the limitation')
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
  await fs.writeFile(dir+'report.json',JSON.stringify(report,null,2))
} 
try{await loadGame()}catch(e){
  console.error('Desktop test failure',e)
  await shot(dir+'error.jpg').catch(()=>{})
  process.exitCode=1
}finally{await close()}
