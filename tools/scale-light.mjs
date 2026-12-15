// Compare the same lit surfaces with and without the fine growth lines.
// Freeze motion and move only the eye. Readbacks measure image change, never fps.
import {browserSession} from './browser.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const folder='.cache/sable/light'
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const {page,launch,close,errors,failed,shot}=await browserSession({url,width:1280,height:800})
try{
  await fs.mkdir(folder,{recursive:true})
  await page.routeWebSocket('**/*',()=>{})
  await launch()
  await page.evaluate(()=>{
    const {game:g,hero,ctx,draw,fix,freeze}=window.orrel
    freeze()
    g._checkpoint('home')
    g.go('walk');g.elapsed=1;g.time=7.47;g.progress.stage=0;g.step(1/120)
    ctx.selectPreset('high')
    for(let i=0;i<37;i++)draw(.075,true)
    const atlas=hero.root.getObjectByName('Atlas'),pairs=[],smooth=new Map()
    hero.root.traverse(m=>{
      if(!m.material||!m.material.name?.match(/raised armour|fluted keratin/))return
      const native=m.material
      if(!smooth.has(native)){
        const variant=native.clone()
        variant.customProgramCacheKey=()=>native.customProgramCacheKey()+' control'
        variant.onBeforeCompile=(shader,r)=>{
          native.onBeforeCompile(shader,r)
          const normal='#include <normal_fragment_maps>'
          const start=shader.fragmentShader.indexOf(normal)+normal.length
          const end=shader.fragmentShader.indexOf('#include <clearcoat_normal_fragment_begin>')
          if(end<=start+350)throw new Error('Missing detail section')
          shader.fragmentShader=shader.fragmentShader.slice(0,start)+'\n'+shader.fragmentShader.slice(end)
        }
        smooth.set(native,variant)
      }
      pairs.push([m,native,smooth.get(native)])
    })
    if(smooth.size!==2)throw new Error('Missing horn or plate material')
    const locate=a=>atlas.localToWorld(g.player.clone().fromArray(a)).toArray()
    const gl=ctx.renderer.getContext(),w=698,h=408,n=w*h
    const data=new Uint8Array(n*4),luma=()=>new Uint8Array(n)
    let prior=[luma(),luma()],next=[luma(),luma()]
    // Wide close-up from the cheek to the shoulder, then pull back.
    window.pull=u=>{
      const q=Math.max(0,(u-.35)/.65)
      const d=1.55+q*q*11.3
      const a=.187+.41*Math.sin(u*4.56)
      fix({p:locate([-d*Math.cos(a),.45+.53*Math.sin(u*2.92),.2+d*Math.sin(a)]),
        at:locate([-.36,.14,-.09+1.27*Math.sin(u*3.35)]),fov:47})
      for(const v of [0,1]){
        for(const pair of pairs)pair[0].material=pair[2-v]
        draw(0,true)
        gl.readPixels(291,196,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
        for(let j=0;j<n;j++){
          next[v][j]=(data[4*j]*54+data[4*j+1]*183+data[4*j+2]*19)>>8
        }
      }
      let intensity=0,a0=0,a1=0,step=0,strong=0,lit=0,reversal=0
      for(let j=0;j<n;j++){
        const d0=next[0][j]-prior[0][j],d1=next[1][j]-prior[1][j]
        const change=Math.abs(d1-d0)
        const val=next[1][j]-next[0][j]
        intensity+=Math.abs(val)
        lit+=Math.abs(val)>=2
        a0+=Math.abs(d0);a1+=Math.abs(d1)
        step+=change;strong+=change>=32
        reversal+=Math.abs(d1)>=24&&Math.abs(d0)<5
      }
      const tmp=prior;prior=next;next=tmp
      return {u,d,intensity:intensity/n,lit:lit/n,control:a0/n,active:a1/n,step:step/n,strong:strong/n,reversal:reversal/n}
    }
    window.pull(0);window.pull(0)
  })
  const samples=[]
  for(let i=0;i<=180;i++){
    const sample=await page.evaluate(u=>window.pull(u),i/180)
    samples.push(sample)
    if(i%30===0)await shot(folder+'/angle-'+i+'.jpg')
  }
  const report={}
  for(const [label,set] of [['cheek',samples.slice(1,55)],['neck',samples.slice(55,126)],['wide',samples.slice(126)]]){
    const mean=key=>set.reduce((a,v)=>a+v[key],0)/set.length
    const peak=key=>Math.max(...set.map(v=>v[key]))
    report[label]={frames:set.length,intensity:mean('intensity'),lit:mean('lit'),control:mean('control'),
      active:mean('active'),step:mean('step'),peakStrong:peak('strong'),peakReversal:peak('reversal')}
  }
  console.log(JSON.stringify(report,null,2))
  await fs.writeFile(folder+'/metrics.json',JSON.stringify({report,samples},null,2))
  assert.equal(errors.length+failed.length,0)
  assert.ok(report.cheek.lit>0)
  assert.ok(report.wide.intensity<report.cheek.intensity)
  assert.ok(report.wide.peakStrong<.002)
  assert.ok(report.cheek.peakReversal<.01)
}finally{await close()}
