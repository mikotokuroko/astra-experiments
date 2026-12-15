// Report first-use shader variants on the real camera path, including
// reflected and shadow passes. The calculation runs only in this test.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {browserSession} from './browser.mjs'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,launch,close,failed,errors}=await browserSession({url,width:1440,height:900,pixel:2})
try{
  await launch()
  await page.evaluate(()=>{
    const {ctx,game,frame}=window.orrel
    const r=ctx.renderer,source=r.renderBufferDirect
    window.newVariants=[]
    r.renderBufferDirect=function(camera,scene,geometry,material,object,group){
      const before=r.info.programs.length
      source.apply(this,arguments)
      const after=r.info.programs.length
      if(before===after)return
      let p=object,names=[]
      while(p){if(p.name)names.push(p.name);p=p.parent}
      window.newVariants.push({mode:game.mode,time:game.elapsed,position:ctx.camera.position.toArray(),
        drawCamera:camera===ctx.camera?'main':camera===ctx.sun.shadow.camera?'sun':'aux',
        step:frame.time,quality:ctx.quality,before,after,names,material:[material.name,material.type]})
    }
  })
  await page.locator('#begin').click()
  await page.waitForFunction(()=>window.orrel.game.mode==='walk'&&window.orrel.game.elapsed>.24,null,{timeout:38500})
  const result=await page.evaluate(()=>window.newVariants)
  await fs.mkdir('.cache/qa',{recursive:true})
  await fs.writeFile('.cache/qa/opening-'+new URL(url).port+'.json',JSON.stringify(result,null,2))
  for(const a of result)console.log(a.mode,a.time.toFixed(3),a.quality,a.drawCamera,a.after,a.names.join('/'),a.material.join('/'))
  console.log(result.length,'new programs after entry')
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
  if(process.argv.includes('--strict'))assert.equal(result.length,0)
}finally{await close()}
