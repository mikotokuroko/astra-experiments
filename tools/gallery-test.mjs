// Test the offline album from a file URL, independently of the game server.
import {browserSession} from './browser.mjs'
import {fileURLToPath} from 'node:url'
import {readdir,stat} from 'node:fs/promises'
import assert from 'node:assert/strict'

const url=new URL('../documentation/screenshots/index.html',import.meta.url)
const {page,close,errors,failed,shot}=await browserSession({width:1440,height:900})
const remote=[]
page.on('request',r=>{if(!r.url().startsWith('file:'))remote.push(r.url())})
try{
  await page.goto(url.href)
  await page.evaluate(async()=>{
    for(const i of document.querySelectorAll('.grid img')){
      i.loading='eager'
      await i.decode()
    }
  })
  const pictures=await page.locator('.grid img').evaluateAll(items=>items.map(i=>[i.getAttribute('src'),i.naturalWidth,i.naturalHeight]))
  assert.deepEqual(pictures.map(p=>p[0]).sort(),(await readdir(new URL('.',url))).filter(f=>f.endsWith('.jpg')).sort())
  assert.ok(pictures.every(([,w,h])=>w===1680&&h===1050))
  assert.ok((await stat(new URL(await page.locator('header a').getAttribute('href'),url))).size>1e6)
  const viewer=page.locator('dialog')
  const next=page.locator('#next')
  const active=async()=>viewer.locator('img').getAttribute('src')
  await shot('.cache/qa/album.jpg')
  await page.locator('#frames button').first().click()
  assert.equal(await active(),'01-title.jpg')
  await page.keyboard.press('ArrowRight')
  assert.equal(await active(),'01b-storm.jpg')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await active(),'01-title.jpg')
  await page.keyboard.press('Escape')
  assert.ok(!await viewer.isVisible())
  await page.locator('#frames button').last().click()
  assert.ok(await next.isDisabled())
  await page.keyboard.press('ArrowRight')
  assert.equal(await active(),'28-controls.jpg')
  await page.locator('#close').click()
  assert.ok(!await page.locator('#spoilers').isVisible())
  await page.locator('summary').click()
  await page.locator('#spoilers button').first().click()
  await page.keyboard.press('ArrowLeft')
  assert.equal(await active(),'28-controls.jpg')
  await next.click()
  assert.equal(await active(),'46-letter.jpg')
  await page.locator('#full').evaluate(i=>i.decode())
  await shot('.cache/qa/album-viewer.jpg')
  for(const [width,height] of [[390,844],[900,562],[1180,720],[1810,1120]]){
    await page.setViewportSize({width,height})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const box=await viewer.boundingBox()
    assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width+.25&&box.y+box.height<=height+.25)
  }
  await page.keyboard.press('Escape')
  assert.deepEqual(remote,[])
  assert.deepEqual(failed,[])
  assert.deepEqual(errors,[])
  console.log(fileURLToPath(url),pictures.length,'frames decoded, all files indexed once, hidden chapter and key controls pass, no remote requests')
}finally{await close()}

