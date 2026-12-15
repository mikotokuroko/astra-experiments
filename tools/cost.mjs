// Group actual draw calls (including shadows and the auxiliary mirror)
// by the public world roots. Kept separate from frame-time measurements.
import {browserSession} from './browser.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const {page,launch,errors,failed,close}=await browserSession({url:process.env.ORREL_URL||'http://127.0.0.1:8749/',width:1600,height:900})
try{
  await launch()
  const report=await page.evaluate(()=>{
    const {ctx,game:g,world,hero,rig,draw,freeze}=window.orrel
    freeze()
    const roots=new Map([...Object.entries(world).map(([k,v])=>[v.root,k]),[hero.root,'Sable'],[hero.rider,'heir'],[ctx.scene,'other']])
    const renderer=ctx.renderer,original=renderer.renderBufferDirect,stats=renderer.info.render
    const data={}
    let frame
    renderer.renderBufferDirect=function(camera,scene,geometry,material,o,group){
      const before=stats.triangles,calls=stats.calls
      original.apply(this,arguments)
      let m=o,child=o
      while(m&&!roots.has(m)){child=m;m=m.parent}
      const root=roots.get(m)||'auxiliary'
      const pass=camera===ctx.sun.shadow.camera?'shadow':camera===ctx.camera?'main':'post'
      const id=pass+' '+root
      const item=frame[id]??={count:0,tri:0,groups:{}}
      const increase=stats.triangles-before
      item.tri+=increase;item.count+=stats.calls-calls
      const part=child.name||o.name||material.name||o.type
      item.groups[part]=(item.groups[part]||0)+increase
    }
    const sample=(name,setup)=>{
      g._checkpoint(name==='priory'?'priory':'home')
      g.go('walk');g.elapsed=1;g.time=8;rig.yaw=g.yaw;rig.tilt=0
      setup?.()
      const list=data[name]=[]
      for(let i=0;i<4;i++){
        frame={};draw(1/60,true)
        list.push(frame)
      }
    }
    sample('walk')
    sample('perched',()=>{g.go('perched');g.mount=1;g.player.copy(g.dragon)})
    sample('flight',()=>{g.go('flying');g.flight=g.mount=1;g.speed=36;g.dragon.set(0,83,210);g.player.copy(g.dragon)})
    sample('priory')
    renderer.renderBufferDirect=original
    return data
  })
  await fs.mkdir('.cache/qa',{recursive:true})
  await fs.writeFile('.cache/qa/cost.json',JSON.stringify(report,null,2))
  for(const [name,frames] of Object.entries(report)){
    const entries=Object.entries(frames.at(-1))
    console.log(name,entries.reduce((a,[,v])=>a+v.tri,0))
    for(const [k,v] of entries.sort((a,b)=>b[1].tri-a[1].tri).slice(0,8)){
      console.log(k,v.count+' draws',v.tri+' tris',Object.entries(v.groups).sort((a,b)=>b[1]-a[1]).slice(0,2))
    }
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
}finally{await close()}

