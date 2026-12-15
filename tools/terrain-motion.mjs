// Render two views separated by 0.2 mm across each terrain index swap.
// Keep the simulation time, exposure and lens fixed. Also compare two
// ordinary poses six centimetres apart to measure the camera baseline.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {browserSession} from './browser.mjs'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {launch,page,close,errors,failed}=await browserSession({url,width:1280,height:800})
try{
  await launch()
  const tests=await page.evaluate(()=>{
    const {world,ctx,game:g,draw,fix,freeze}=window.orrel
    freeze()
    g._checkpoint('home');g.go('walk')
    g.time=7.41;g.prefs.hud=false;g.prefs.quality='high'
    ctx.selectPreset('high')
    const gl=ctx.renderer.getContext()
    const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
    const read=()=>{
      const buffer=new Uint8Array(width*height*4)
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
      return buffer
    }
    function compare(a,b){
      let bright=0,peak=0,total=0,valid=0
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
        if(a[i]+a[i+1]+a[i+2]>36)valid++
        total+=d;peak=Math.max(peak,d);if(d>16)bright++
      }
      if(valid<width*height/4)throw Error('Unexpectedly dark frame')
      return {mean:+(total/(width*height)).toFixed(4),bright,peak}
    }
    let tests=[]
    for(const [id,x,y,to] of [
      ['3/5',-202,152,[-217,106,548]],
      ['4/3',281,179,[330,87,-312]],
      ['3/4',-73,131,[-153,83,344]]
    ]){
      const g=world.terrain.root.getObjectByName('Orrel range · 3 m · '+id).geometry
      const box=g.boundingBox,alt=Math.max(box.min.y,Math.min(box.max.y,y))
      for(const dist of [224,498,968,1708]){
        const snap=d=>{
          fix({p:[x,alt,box.min.z-d],at:to,fov:dist<300?52:dist<650?37:28})
          draw(0,true);draw(0,true)
          return read()
        }
        const pre=snap(dist-.0601),before=snap(dist-.0001)
        const n=g.index.count
        const after=snap(dist+.0001)
        if(g.index.count===n)throw Error('No swap at '+id+' / '+dist)
        tests.push({id,dist,baseline:compare(pre,before),swap:compare(before,after),before:n/3,after:g.index.count/3})
      }
    }
    return tests
  })
  mkdirSync('.cache/qa',{recursive:true})
  writeFileSync('.cache/qa/hills-'+new URL(url).port+'.json',JSON.stringify(tests,null,2))
  for(const t of tests)console.log(t.id,t.dist,'ordinary',t.baseline.bright,'swap',t.swap.bright,'mean Δ',t.swap.mean)
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
  assert.ok(tests.every(t=>t.swap.bright<1280*800*.01))
}finally{await close()}
