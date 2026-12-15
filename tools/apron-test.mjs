// Look across the west arch in motion and compare an ordinary sweep with
// a fresh projection at the same pose. The capture clock is deterministic.
// Never use these readback-heavy diagnostic draws to report frame rates.
import {browserSession} from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const folder='.cache/stone/motion'
const {page,launch,close,errors,failed}=await browserSession({url,width:1280,height:800})
try{
  await fs.mkdir(folder,{recursive:true})
  await launch()
  await page.evaluate(()=>{
    const {game:g,ctx,freeze,fix}=window.orrel
    freeze();g._checkpoint('home');g.go('walk');g.time=29.7;g.elapsed=1
    ctx.selectPreset('high')
    const gl=ctx.renderer.getContext(),width=670,height=238
    const region=new Uint8Array(width*height*4)
    let last=null
    window.testTurn=(a,exact=false)=>{
      const {draw}=window.orrel
      const eye=[-8.2+1.55*Math.sin(a*.59),221.52,605.1+.41*Math.cos(a)]
      const yaw=.84+.444*Math.cos(a)
      fix({p:eye,at:[eye[0]+7*Math.sin(yaw),220.48,eye[2]+7*Math.cos(yaw)],fov:59})
      if(!exact)for(let j=0;j<2;j++)g.step(1/120)
      draw(exact?0:1/60,exact)
      gl.readPixels(290,12,width,height,gl.RGBA,gl.UNSIGNED_BYTE,region)
      let sum=0,diff=0,large=0,bright=0
      for(let i=0;i<region.length;i+=4){
        const v=(region[i]+region[i+1]+region[i+2])/3
        sum+=v;bright+=v>122
        if(last){
          const delta=(Math.abs(last[i]-region[i])+Math.abs(last[i+1]-region[i+1])+Math.abs(last[i+2]-region[i+2]))/3
          diff+=delta;large+=delta>32
        }
      }
      last=region.slice()
      return {light:sum/(width*height),delta:diff/(width*height),outliers:large/(width*height),bright}
    }
    window.testTurn(.06,true)
  })
  const sweep=[],exact=[]
  for(let i=0;i<181;i++){
    const a=.06+i*Math.PI/180
    const result=await page.evaluate(({a,i})=>{
      const changed=window.testTurn(a)
      const exact=(i%30===0)?window.testTurn(a,true):null
      const still=(i%30===0)?window.orrel.ctx.renderer.domElement.toDataURL('image/jpeg',.95):null
      return {changed,exact,still}
    },{i,a})
    sweep.push(result.changed)
    if(result.exact){
      exact.push(result.exact)
      await fs.writeFile(folder+'/sweep-'+i+'.jpg',Buffer.from(result.still.split(',')[1],'base64'))
    }
  }
  const peaks=(arr,k)=>Math.max(...arr.map(x=>x[k]))
  const summary={frames:sweep.length,light:[Math.min(...sweep.map(x=>x.light)),peaks(sweep,'light')],turnDelta:peaks(sweep,'delta'),
    newProjectionDelta:peaks(exact,'delta'),newProjectionOutliers:peaks(exact,'outliers')}
  console.log(summary)
  await fs.writeFile(folder+'/turn.json',JSON.stringify({summary,sweep,exact},null,2))
  assert.ok(summary.light[0]>12&&summary.light[1]<158)
  assert.ok(summary.newProjectionDelta<2.5&&summary.newProjectionOutliers<.017)
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
}finally{await close()}
