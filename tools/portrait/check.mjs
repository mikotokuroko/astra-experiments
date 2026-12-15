// Private art review in the actual game renderer. Stage a visit in a fresh
// browser context, restore the name, then reset to check both texture swaps.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {browserSession} from '../browser.mjs'

const root=fileURLToPath(new URL('../..',import.meta.url))
const output=resolve(root,'.cache/portrait')
const server=await createServer({root,logLevel:'error',
  server:{host:'127.0.0.1',port:5192,strictPort:true,hmr:false,watch:null}})
let session
try{
  await server.listen()
  session=await browserSession({url:'http://127.0.0.1:5192/',width:1600,height:1000})
  const {page,errors,failed,launch,shot}=session
  const assets=[]
  page.on('response',r=>{
    if(r.url().includes('/assets/textures/portrait/'))assets.push(r.url().split('/').at(-1))
  })
  await launch()
  assert.deepEqual(assets.sort(),['alder.webp','isolde.webp','unsigned.webp','vesper.webp'])
  await page.evaluate(()=>{
    const app=window.orrel,g=app.game
    app.freeze()
    g._checkpoint('home')
    g.go('walk')
    g.player.set(-4.693,220,672.42)
    if(!g.fits(g.player.x,g.player.z))throw Error('The gallery inspection point is blocked')
    g.walkYaw=Math.PI-.055
    g.walkPitch=.465
    g.actorYaw=g.walkYaw
    g.firstPerson=true
    g.time=7.2
    g.focus=g.target()
    app.draw()
  })
  // Compare the shipped, decoded pixels too. A file name check alone would
  // miss an old bake, a swapped image or a cropped-out ninth division.
  const changes=await page.evaluate(()=>{
    let versions
    window.orrel.world.home.root.traverse(o=>{
      for(const m of [o.material].flat()){
        if(m?.name==='Rookglass / unsigned')versions=m.userData.versions
      }
    })
    const scans=versions.map(t=>{
      const c=document.createElement('canvas')
      c.width=600;c.height=780
      const g=c.getContext('2d',{willReadFrequently:true})
      g.drawImage(t.image,0,0,600,780)
      return g
    })
    function mean(x,y,w,h) {
      const values=scans.map(g=>{
        const rgba=g.getImageData(x,y,w,h).data
        let sum=0
        for(let i=0;i<rgba.length;i+=4)sum+=rgba[i]*.3+rgba[i+1]*.59+rgba[i+2]*.11
        return sum/(w*h)
      })
      return Math.round((values[1]-values[0])*100)/100
    }
    return {ring:mean(363,537,9,9),crest:mean(73,69,18,16),face:mean(264,154,107,130),
      name:mean(214,676,172,32),sleeve:mean(115,432,68,82)}
  })
  console.log('Mean luminance change',changes)
  for(const part of ['ring','crest','face','name'])assert.ok(changes[part]>2,part)
  assert.ok(Math.abs(changes.sleeve)<1,'unchanged velvet')
  for(const [view,restored] of [['before',false],['after',true],['reset',false]]){
    const details=await page.evaluate(restored=>{
      const app=window.orrel,g=app.game
      g.progress.stage=restored?6:0
      app.draw()
      const maps={}
      app.world.home.root.traverse(o=>{
        for(const m of [o.material].flat()){
          if(!m?.map?.name.startsWith('portrait/'))continue
          const tex=m.map
          maps[m.name.split(' / ').at(-1)]=[tex.name,tex.image.naturalWidth,tex.image.naturalHeight,m.emissiveMap===tex]
        }
      })
      return {maps,focus:g.focus,restored:g.restored,missing:app.stats.problems}
    },restored)
    assert.equal(details.focus,'portrait')
    assert.equal(details.restored,restored)
    assert.deepEqual(details.missing,[])
    assert.deepEqual(details.maps,{
      portraitA:['portrait/alder',500,650,false],portraitB:['portrait/isolde',500,650,false],
      unsigned:[restored?'portrait/vesper':'portrait/unsigned',960,1248,true]
    })
    console.log(view,details.maps.unsigned)
    if(view==='reset')continue
    await shot(resolve(output,view+'.png'))
    const inspected=await page.evaluate(()=>{
      const app=window.orrel,g=app.game
      g.interactCooldown=0
      g.interact()
      app.draw()
      return [g.mode,g.page,document.getElementById('book').innerText]
    })
    assert.deepEqual(inspected.slice(0,2),['reading','portrait'])
    assert.match(inspected[2],restored?/Vesper Orrel/i:/An unsigned portrait/i)
    console.log(inspected[2])
    await page.locator('#book').evaluate(node=>Promise.all(node.getAnimations().map(a=>a.finished)))
    await shot(resolve(output,view+'-reading.png'))
    await page.evaluate(()=>{
      const app=window.orrel,g=app.game
      g.close();g.focus=g.target();app.draw()
    })
  }
  // Authored review cameras, separate from the normal interaction shots above.
  await page.addStyleTag({content:'#experience > :not(canvas){display:none!important}'})
  const cameras=[
    ['damaged',[-4.85,221.87,671.12],[-4.79,222.61,674.16],54,false],
    ['signed',[-4.85,221.87,671.12],[-4.79,222.61,674.16],54,true],
    ['ring-before',[-4.8,222.1,672.56],[-5.02,222.07,674.16],34,false],
    ['ring',[-4.8,222.1,672.56],[-5.02,222.07,674.16],34,true],
    ['face',[-4.8,223.08,672.67],[-4.81,223.15,674.16],40,true],
    ['east',[5.8,222.34,656.89],[10.2,225.25,657.04],40,true],
    ['west',[-5.8,222.34,656.89],[-10.2,225.25,657.04],40,true],
    ['hall',[0,222.3,651.1],[0,223.62,666],61,true]
  ]
  for(const [name,p,at,fov,restored] of cameras){
    await page.evaluate(({p,at,fov,restored})=>{
      const app=window.orrel
      app.game.progress.stage=restored?6:0
      app.fix({p,at,fov});app.draw()
    },{p,at,fov,restored})
    await shot(resolve(output,name+'.png'))
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
  console.log('Gallery textures, inspection, restoration and rollback verified.')
}finally{
  await session?.close()
  await server.close()
}
