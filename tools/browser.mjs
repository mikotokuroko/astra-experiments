import {chromium,webkit} from 'playwright'
import fs from 'node:fs/promises'
import path from 'node:path'
export async function browserSession({url='http://127.0.0.1:5189/',width=1440,height=900,pixel=1,video,diagnostic=true,headed=false,engine=process.env.ORREL_BROWSER||'chrome'}={}){
  const browser=engine==='webkit'?await webkit.launch({headless:!headed}):await chromium.launch({
    channel:'chrome',headless:!headed,
    args:['--use-angle=metal','--mute-audio',...(headed?[]:['--disable-background-timer-throttling','--disable-renderer-backgrounding'])]
  })
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:pixel,recordVideo:video})
  const page=await context.newPage(),errors=[],failed=[]
  page.on('pageerror',err=>{console.error('SCRIPT',err.stack);errors.push(err.stack)})
  page.on('console',msg=>{if(/error|warning/.test(msg.type())){console.log(msg.type(),msg.text().slice(0,2200));if(msg.type()==='error')errors.push(msg.text())}})
  page.on('response',response=>{if(response.status()>399){console.error('FAILED',response.status(),response.url());failed.push(response.url())}})
  const close=async()=>{await context.close();await browser.close()}
  async function launch(){
    await page.goto(url+(diagnostic?'?inspect=orrel':''),{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.documentElement.dataset.ready==='true'||!document.getElementById('retry')?.hidden,null,{timeout:95000})
    if(!await page.getAttribute('html','data-ready'))throw new Error(await page.locator('#status').innerText())
    await page.waitForFunction(()=>document.getElementById('loading').hidden)
  }
  async function shot(file){
    await fs.mkdir(path.dirname(file),{recursive:true})
    await page.screenshot({path:file,quality:file.endsWith('jpg')?94:undefined,timeout:30000})
  }
  return {browser,page,context,errors,failed,launch,shot,close}
}
export async function state(page){
  return await page.evaluate(()=>{
    const {game:g,frame:f,ctx,stats,hero}=window.orrel
    return {mode:g.mode,site:g.site,stage:g.story,paused:g.paused,player:g.player.toArray(),dragon:g.dragon.toArray(),camera:ctx.camera.position.toArray(),target:f.dragonHead.toArray(),focus:g.focus,
      graphics:[ctx.quality,ctx.dimensions.toArray(),ctx.renderer.info.render.calls,ctx.renderer.info.render.triangles],ready:stats.load,frames:stats.frames,errors:stats.problems}
  })
}
