// Bake local procedural paintings with Canvas 2D. No external requests.
import {chromium} from 'playwright'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const dir=dirname(fileURLToPath(import.meta.url))
const project=resolve(dir,'../..')
const names=['alder','isolde','unsigned','vesper']
const args=process.argv.slice(2)
const write=args.includes('--write')
const folder=resolve(project,write?'public/assets/textures/portrait':'.cache/portrait')
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const errors=[]
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url())
    if(url.origin!=='http://127.0.0.1')return route.abort()
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'})
    if(!/^\/[a-z]+\.js$/.test(url.pathname))return route.abort()
    return route.fulfill({contentType:'text/javascript',body:await readFile(resolve(dir,url.pathname.slice(1)))})
  })
  await page.goto('http://127.0.0.1/')
  for(const name of args.some(a=>names.includes(a))?args.filter(a=>names.includes(a)):names){
    const variant=names.indexOf(name)
    const raster=await page.evaluate(async ({variant,write,raw})=>{
      const {portrait}=await import('/studio.js')
      const t=performance.now()
      const art=portrait(variant,raw)
      const out=document.createElement('canvas')
      const w=write?(variant<2?500:960):900
      out.width=w;out.height=w*1.3
      const c=out.getContext('2d')
      c.imageSmoothingEnabled=true
      c.imageSmoothingQuality='high'
      c.drawImage(art,0,0,out.width,out.height)
      const result=out.toDataURL(write?'image/webp':'image/png',.95)
      return {pixels:result.split(',')[1],ms:Math.round(performance.now()-t)}
    },{variant,write,raw:args.includes('--raw')})
    const bytes=Buffer.from(raster.pixels,'base64')
    assert.ok(bytes.length>1500)
    await writeFile(resolve(folder,name+(write?'.webp':'.png')),bytes)
    console.log(name,bytes.length+' bytes',raster.ms+' ms')
  }
  assert.deepEqual(errors,[])
} finally {await browser.close()}
