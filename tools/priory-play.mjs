// Inspect the real integrated game without touching a player's browser profile.
// Usage: node tools/priory-play.mjs [view names...], while npm run dev is running.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import {resolve} from 'node:path'
const port=Number(process.env.PRIORY_PORT||5173)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid loopback port')
const out=resolve('.cache/priory')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({viewport:{width:1360,height:790}})
page.on('pageerror',e=>console.log('page error',e.message))
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,1400))})
const views={
  bridge:['priory',0,[0,9,-733],[22,84,228],[0,70,0],61],
  under:['priory',0,[0,9,-733],[14,32,84],[0,50,-68],64],
  priory:['priory',1,[-4,9,-738],[42,52,-663],[0,22,-743],48],
  court:['priory',1,[-4.8,9,-738.5]],
  center:['priory',1,[0,9,-742]],
  terrace:['priory',1,[-3,9,-739.1],[12,13.2,-721.2],[-1,17.6,-751],55],
  door:['priory',1,[0,9,-751]],
  tablet:['priory',1,[5.4,9,-748.1],null,null,55,{walkYaw:-.37}],
  descA:['priory',1,[0,9,-761],null,null,64,{mode:'descent',indoors:.021,elapsed:1.12}],
  descB:['priory',1,[0,-23,-761],null,null,64,{mode:'descent',indoors:.5,elapsed:3.05}],
  descC:['priory',1,[0,-54.5,-761],null,null,64,{mode:'descent',indoors:.992,elapsed:5.3}],
  ascB:['crypt',4,[0,-23,-761],null,null,64,{mode:'ascent',indoors:.5,elapsed:3.05}],
  crypt:['crypt',2,[0,-55,-765]],
  ledger:['crypt',2,[-2.21,-55,-773.96],null,null,55,{walkYaw:.95}],
  candle:['crypt',2,[0,-55,-784]],
  seal:['crypt',2,[0,-55,-795.1],null,null,54,{mode:'puzzle'}],
  through:['crypt',3,[0,-55,-798.5]],
  metal:['crypt',3,[0,-55,-803.1],null,null,54,{walkPitch:.39}],
  branch:['crypt',3,[0,-55,-812.1]],
  name:['crypt',4,[0,-55,-812.1],[0,-50.60,-810.28],[0,-50.24,-814.92],99]
}
for(let i=0;i<=12;i++)views['ring'+i]=['crypt',3,[0,-55,-811.31],null,null,54,{mode:'ritual',elapsed:i*11/12}]
const args=process.argv.slice(2)
try{
  await page.goto('http://127.0.0.1:'+port+'/?inspect=orrel',{waitUntil:'load',timeout:35000})
  await page.waitForFunction(()=>window.orrel,{},{timeout:65000})
  await page.evaluate(()=>{
    const {game,freeze}=window.orrel
    freeze(true)
    game.noSaving=true
    game.time=16.6
    game.go('walk')
  })
  await page.waitForFunction(()=>document.getElementById('loading').hidden)
  for(const [name,cfg] of Object.entries(views)) {
    if(args.length&&!args.includes(name)&&!(args.includes('ritual')&&name.startsWith('ring')))continue
    const info=await page.evaluate(([site,stage,pos,p,at,fov,extra])=>{
      const {game:g,draw,ctx,fix}=window.orrel
      g._checkpoint(site)
      g.go('walk')
      g.progress.stage=stage
      g.player.fromArray(pos)
      g.actorYaw=g.walkYaw=0
      if(extra)Object.assign(g,extra)
      g.focus=g.target()
      fix(p?{p,at,fov}:null)
      draw(1/60,true)
      const r=ctx.renderer.info.render
      return {p:ctx.camera.position.toArray().map(x=>x.toFixed(2)),calls:r.calls,tris:r.triangles,focus:g.focus}
    },cfg)
    await page.screenshot({path:resolve(out,'game-'+name+'.jpg'),quality:91})
    console.log(name,info)
  }
}finally{await browser.close()}
