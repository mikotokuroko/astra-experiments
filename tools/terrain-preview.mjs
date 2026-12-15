import { chromium } from 'playwright'
import { readFileSync,mkdirSync } from 'node:fs'
import { extname } from 'node:path'
const out=argsWorld()?'tools/terrain/qa/world/':'tools/terrain/qa/'
function argsWorld(){ return process.argv.includes('--world') }
mkdirSync(out,{recursive:true})
const args=process.argv.slice(2)
const quality=args.includes('--balanced')?'balanced':'high'
const shots=args.filter(x=>!x.startsWith('-'))
const views=[
  ['reunion',[-4.92,14.81,-744],[219,128,-282],30],
  ['eastFalls',[74,13,-643],[335,71,-308],27],
  ['eastFallsNear',[213,78,-495],[325,75,-347],46],
  ['gate',[49,222,508],[0,194,584],58],
  ['gateWest',[-61,179,490],[0,182,590],57],
  ['gateHead',[4,210,471],[0,173,583],59],
  ['bank',[-79,3.2,119],[-96,2.1,98],63],
  ['reed',[47,5,-71],[84,3,-72],62],
  ['bankHigh',[-74,19,157],[-101,14,79],71],
  ['bracken',[-338,7,-518],[-362,5,-492],66],
  ['lip',[-92,146,388],[-181,94,344],60],
  ['plunge',[-89,6,333],[-129,10,347],72],
  ['lakegate',[6,6,-617],[0,13,-741],63],
  ['title',[166,293,365],[98,274,648],42],
  ['bridge',[30,21,132],[0,53,-5],64],
  ['flight',[96,116,317],[-134,83,-99],66],
  ['approach',[4,32,-574],[0,19,-744],62],
  ['chase',[1,226,626],[0,223,607],54],
  ['walking',[-7.3,222.2,626.4],[-2.9,221.1,616],59],
  ['takeoff',[0,232,486],[0,226,454],63],
  ['terrace',[-3,227,606],[0,73,42],62],
  ['downvalley',[-136,342,524],[88,123,-623],60],
  ['river',[22,32,178],[0,67,-125],72],
  ['castle',[291,252,334],[0,177,607],58],
  ['priory',[-302,192,-369],[32,8,-730],58],
  ['lake',[-72,9,-608],[134,94,-801],64],
  ['north',[-365,532,-219],[-321,339,-1310],60],
  ['east',[253,314,48],[858,133,348],57],
  ['forest',[-278,165,500],[-320,147,421],70],
  ['falls',[-59,30,275],[-157,46,341],69],
  ['ravine',[-77,53,91],[-151,55,460],70],
  ['isle',[-95,39,-388],[-199,21,-520],63]
]
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport:{width:args.includes('--hd')?1920:1280,height:args.includes('--hd')?1080:720}})
  const errors=[]
  page.on('console',e=>{
    if(e.type()==='error')errors.push(e.text())
    if(e.type()!=='debug')console.log(e.type(),e.text().slice(0,3500))
  })
  page.on('pageerror',e=>{errors.push(e.stack);console.log(e.stack)})
  await page.route('**/*',async r=>{
    let {pathname:p,hostname}=new URL(r.request().url())
    if(hostname!=='terrain.test'){if(r.request().url().startsWith('blob:')||r.request().url().startsWith('data:'))return r.continue();return r.abort()}
    if(p==='/')return r.fulfill({contentType:'text/html',body:`<html><head><style>*{margin:0}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
</head><body><script type="module" src="/tools/terrain/preview.js"></script></body></html>`})
    if(!/^\/(assets|src|node_modules\/three|tools\/terrain)\//.test(p)||p.includes('..'))return r.abort()
    const file=(p.startsWith('/assets')?'public':'.')+p
    try{
      const body=readFileSync(file)
      if(p.endsWith('.glsl'))return r.fulfill({body:'export default '+JSON.stringify(body.toString()),contentType:'application/javascript'})
      return r.fulfill({body,contentType:({'.js':'application/javascript','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.glb':'model/gltf-binary'})[extname(p)]??'application/octet-stream'})
    }catch(e){console.log(e.message);return r.fulfill({status:404,body:'missing local file'})}
  })
  await page.goto('http://terrain.test/?quality='+quality+'&world='+(argsWorld()?1:0))
  await page.waitForFunction(()=>window.ready===true||window.failed,{timeout:15000})
  const failure=await page.evaluate(()=>window.failed)
  if(failure)throw Error(failure)
  for(const view of views){
    if(shots.length&& !shots.includes(view[0]))continue
    const metrics=await page.evaluate(([view,bench])=>window.shoot(view,bench),[view,args.includes('--bench')])
    console.log(view[0],metrics)
    if(errors.length)throw Error(errors[0].slice(0,2500))
    await page.screenshot({path:out+view[0]+'.jpg',type:'jpeg',quality:93})
  }
} finally {await browser.close()}
