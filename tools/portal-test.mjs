// Compare two renders of each frozen WebGL view. Expose every furnishing
// in the second pass, including its shadow. All other scene data stays put.
import assert from 'node:assert/strict'
import {browserSession} from './browser.mjs'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,launch,close,errors,failed}=await browserSession({url,width:1024,height:640})
try{
  await launch()
  const result=await page.evaluate(()=>{
    const {world,ctx,game:g,freeze,draw,fix,frame}=window.orrel
    freeze()
    g._checkpoint('home');g.go('walk');g.elapsed=1;g.time=7.41;g.step(1/120)
    const hall=world.home.root.children.find(o=>o.name.startsWith('Carved walnut'))
    const gl=ctx.renderer.getContext(),n=gl.drawingBufferWidth*gl.drawingBufferHeight
    const a=new Uint8Array(n*4),b=new Uint8Array(n*4)
    const read=data=>gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data)
    const item=m=>({data:m.instanceMatrix.array.slice(),count:m.count,visible:m.visible})
    function reset(list){
      for(let i=0;i<list.length;i++){
        const m=hall.children[i],src=list[i]
        m.instanceMatrix.array.set(src.data)
        m.instanceMatrix.needsUpdate=true
        m.count=src.count;m.visible=src.visible
      }
    }
    fix({p:[0,222,651],at:[0,223,659]});draw()
    const full=hall.children.map(item)
    const poses=[null,{p:[0,222,649],at:[0,222,663]}]
    for(const x of [-18.5,-9.5,0,9.5,18.5])for(const z of [606,620,632,640]){
      for(const y of [221.69,229.5])poses.push({p:[x,y,z],at:[x*.31,223.6,651],fov:55})
    }
    for(const x of [-19,-15,-9,-3,3,9,15,19]){
      for(const side of [-1,1])poses.push({p:[x,221.7,619.27],at:[x+side*9.75,222,636.77],fov:73})
    }
    const report={count:0,active:0,total:n,peak:0,sum:0,maxDelta:0,affected:[],first:null}
    for(const pose of poses){
      fix(pose)
      draw(1/60,true)
      report.count++
      if(!hall.visible)continue
      const actual=hall.children.map(item)
      const tris=list=>list.reduce((t,m,i)=>t+(m.visible?m.count*hall.children[i].geometry.index.count/3:0),0)
      const culled=tris(full)-tris(actual)
      if(!pose)report.first=[tris(actual),tris(full)]
      if(!culled)continue
      report.active++
      read(a)
      reset(full)
      ctx.renderer.shadowMap.needsUpdate=true
      ctx.render(frame)
      read(b)
      reset(actual)
      let changed=0,maxDelta=0
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
        if(d>2)changed++
        maxDelta=Math.max(maxDelta,d)
      }
      report.peak=Math.max(report.peak,changed);report.sum+=changed
      report.maxDelta=Math.max(report.maxDelta,maxDelta)
      if(changed>0&&report.affected.length<7)report.affected.push([pose?.p,changed,maxDelta,culled])
    }
    return report
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
  assert.ok(result.active>8)
  assert.equal(result.peak,0)
}finally{await close()}

