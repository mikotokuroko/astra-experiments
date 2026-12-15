// Hold one local resource until the frontispiece has been inspected, then
// exercise the browser's loss of its own WebGL context and the retry path.
import assert from 'node:assert/strict'
import {browserSession} from './browser.mjs'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,shot,close,failed,errors}=await browserSession({url,diagnostic:false})
const out='.cache/qa/loading/'
let release
const valve=new Promise(r=>{release=r})
const ready=async()=>page.waitForFunction(()=>document.documentElement.dataset.ready&&document.getElementById('loading').hidden,null,{timeout:90000})
try{
  await page.route('**/billow.rg',async route=>{await valve;await route.continue()},{times:1})
  await page.goto(url,{waitUntil:'domcontentloaded'})
  const natural=await page.evaluate(async()=>{
    await document.fonts.ready
    const el=document.querySelector('.binding')
    const img=new Image()
    img.src=getComputedStyle(el).backgroundImage.slice(5,-2)
    await img.decode()
    return [img.naturalWidth,img.naturalHeight]
  })
  assert.deepEqual(natural,[2560,1440])
  for(const [width,height] of [[1728,1117],[1280,960],[2560,1080],[840,1100],[1440,900]]){
    await page.setViewportSize({width,height})
    // Chromium may still be compositing the previous toolbar-sized surface.
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    const fits=await page.evaluate(()=>{
      const b=document.getElementById('status').getBoundingClientRect()
      return b.x>0&&b.right<innerWidth&&b.y>0&&b.bottom<innerHeight
    })
    assert(fits)
    await shot(out+'binding-'+width+'.jpg')
  }
  release()
  await ready()
  assert.equal(await page.locator('.loading-rule').getAttribute('aria-valuenow'),'100')
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
  console.log('✓ Finished the five frontispiece layouts and reached the live castle')
  await page.locator('#begin').click()
  await page.locator('#skipper').waitFor({state:'visible'})
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>document.getElementById('hints').innerText.includes('Sable'))
  const supported=await page.evaluate(()=>{
    const loss=document.getElementById('world').getContext('webgl2').getExtension('WEBGL_lose_context')
    if(!loss)return false
    loss.loseContext()
    return true
  })
  assert(supported,'Browser has no WebGL loss extension')
  const retry=page.locator('#retry')
  await retry.waitFor({state:'visible',timeout:3500})
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('loading')).opacity==='1')
  await shot(out+'context.jpg')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'retry')
  assert.equal(await page.locator('#status').textContent(),'The browser lost its graphics connection. Try again to reopen the valley.')
  assert.ok(errors.length===1&&errors[0].includes('Graphics context lost'),JSON.stringify(errors))
  errors.length=0
  await Promise.all([page.waitForEvent('domcontentloaded'),retry.click()])
  await ready()
  assert.equal(await page.locator('#begin').textContent(),'Continue')
  await page.locator('#begin').click()
  await page.waitForFunction(()=>document.getElementById('hints').innerText.includes('Sable'))
  await shot(out+'resumed.jpg')
  assert.deepEqual(failed,[])
  assert.deepEqual(errors,[])
  console.log('✓ Recovered from simulated WebGL loss and continued on the terrace')
}finally{
  release()
  await close()
}
