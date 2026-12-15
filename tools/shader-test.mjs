// Track shader variants across both lift directions and opening the gate.
// A synchronous GPU readback flushes each probe pose. These times include
// diagnostic overhead and must not be reported as gameplay frame rates.
import {browserSession} from './browser.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,launch,close,errors,failed}=await browserSession({url,width:1120,height:700,pixel:1})
const out='.cache/qa/shaft'
try{
  await fs.mkdir(out,{recursive:true})
  await launch()
  await page.evaluate(()=>{
    const {game:g,ctx,draw,freeze,world}=window.orrel
    freeze()
    const r=ctx.renderer,gl=r.getContext()
    const sync=new Uint8Array(4)
    const source=r.renderBufferDirect
    let additions
    r.renderBufferDirect=function(camera,scene,geometry,material,object,group){
      const count=r.info.programs.length
      source.apply(this,arguments)
      if(count<r.info.programs.length)additions.push([object.parent?.name,object.name,material.name,material.type])
    }
    g._checkpoint('priory')
    g.walkYaw=0
    g.go('walk')
    g.player.set(0,9,-760)
    g.time=34;g.elapsed=2
    g.progress.stage=1
    window.probe=(name,t)=>{
      if(g.mode!==name){
        if(name==='descent'){
          g.startPos.copy(g.player);g.go(name)
        }else if(name==='ascent'){
          g._checkpoint('crypt');g.progress.stage=4
          g.startPos.set(0,-55,-761.5);g.go(name)
        }else if(name==='opening'){
          g._checkpoint('crypt')
          g.progress.stage=3;g.player.set(0,-55,-794.8);g.go(name)
        }else if(name==='walk'&&g.mode==='opening'){
          g.go('walk')
        }
      }
      g.elapsed=t
      if(name!=='walk')g.step(1/120)
      const lights=[]
      const start=performance.now()
      additions=[]
      draw(.017,true)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sync)
      const ms=performance.now()-start
      ctx.scene.traverseVisible(o=>{if(o.isPointLight)lights.push(o.name)})
      return {name,t,ms:+ms.toFixed(2),ratio:+g.indoors.toFixed(3),gate:g.gateOpen,
        chamber:world.crypt.root.visible,count:r.info.programs.length,lights:lights.length,additions}
    }
  })
  const results=[]
  for(const [name,times] of [
    ['walk',[1]],['descent',[0,1.34,1.6167,1.648,1.829,2.25,2.97,3.45,3.81,3.839,3.862,3.9,3.995,4.18,4.8,5.28,5.875]],
    ['opening',[.1,2.2,3.13,3.26,3.341,3.395]],['walk',[.02,.66]],
    ['ascent',[.07,.99,2.04,2.96,3.3,4.12,4.82,5.285,5.6]]
  ]){
    for(const t of times){
      const row=await page.evaluate(([m,t])=>window.probe(m,t),[name,t])
      if(row.additions.length||row.ms>120)console.log(name,t,row.ratio,row.ms,row.count,row.lights,row.additions.length,row.additions[0])
      results.push(row)
    }
  }
  await fs.writeFile(out+'/variants-'+new URL(url).port+'.json',JSON.stringify(results,null,2))
  assert.deepEqual(failed,[]);assert.deepEqual(errors,[])
  if(process.argv.includes('--strict')){
    assert.equal(results.slice(1).filter(r=>r.additions.length>0).length,0)
    assert.ok(new Set(results.map(r=>r.lights)).size===2)
    const descent=results.filter(r=>r.name==='descent')
    assert.ok(!descent[0].chamber&&descent.at(-1).chamber)
  }
}finally{await close()}
