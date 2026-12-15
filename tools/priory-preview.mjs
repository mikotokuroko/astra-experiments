// Optional art review rig. Routes are fulfilled exclusively from the local project.
// node tools/priory-preview.mjs bridge|priory|crypt [view names ...]
import { chromium } from 'playwright'
import {readFile,mkdir} from 'node:fs/promises'
import {extname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('..',import.meta.url)),out=resolve(root,'.cache/priory')
const where=process.argv[2]||'bridge',names=process.argv.slice(3)
const views={
  bridge:{
    standard:[[72,104.1,28.84],[76,103.1,15.41],52],
    restored:[[72,104.1,28.84],[76,103.1,15.41],52,{restored:true}],
    approach:[[83,137,274],[3,71,0],52],
    flight:[[-23,49,99],[7,73,-4],68],
    river:[[66,13,-152],[-35,69,23],56],
    roadway:[[4,117.3,2],[76,119,3],55],
    soffit:[[-49,39,18],[16,88,-13],64]
  },
  priory:{
    isle:[[64,65,-634],[-2,21,-746],46],
    low:[[-24,17,-662],[1,22,-744],51],
    landing:[[-9,11.5,-728],[0,16,-752],58],
    eastern:[[24,10.5,-729],[18,14.62,-748],61],
    western:[[-19.6,10.8,-738.1],[-16,14.22,-722],64],
    cloister:[[19,11.4,-719],[17.8,12.8,-746],58],
    facade:[[0,12,-739],[0,23,-754],63],
    shrine:[[4,11.1,-748],[8,12,-754],55],
    tablet:[[6.55,10.61,-748.78],[6.988,9.611,-751.33],41],
    grave:[[-18.58,10.83,-737.31],[-19.42,10.21,-741.154],48],
    rose:[[2.35,26.56,-731.43],[0,28.64,-754],53],
    south:[[7.03,4.27,-681.44],[1.74,12.45,-723.96],58],
    cage:[[.25,11.1,-753],[.12,10.63,-761],56],
    shaft:[[1.1,-21,-759.1],[0,-21.53,-763],59,{indoors:.5}]
  },
  crypt:{
    arrival:[[0,-52.7,-759],[0,-52.5,-779],58],
    nave:[[.34,-52.74,-767],[0,-52.99,-788],58],
    records:[[-1.48,-52.79,-772.4],[-4,-53.95,-775],59],
    iron:[[2,-52.9,-785],[.9,-52.85,-796],58],
    gate:[[0,-53.07,-792.6],[0,-53.14,-798],55],
    opening:[[.11,-52.81,-794.05],[0,-52.39,-807],56,{gateOpen:1}],
    bell:[[-5.7,-52.9,-800],[0,-49.34,-808],59,{gateOpen:1}],
    striking:[[2.51,-53.28,-804.96],[0,-50.364,-807.839],70,{gateOpen:1,phase:.684}],
    words:[[1.98,-53.55,-805.63],[0,-50.67,-807.49],72,{gateOpen:1,phase:.61}],
    tree:[[0,-53,-807.35],[0,-50,-814.9],69,{gateOpen:1}],
    inscription:[[.7,-53.15,-811.54],[0,-53.1,-815],55,{gateOpen:1,phase:.78}],
    ritual:[[.21,-52.76,-807.61],[0,-50.31,-814.9],69,{gateOpen:1,phase:.74}],
    release:[[5,-52.37,-802.3],[.12,-50.25,-810],61,{gateOpen:1,restored:true,phase:1}]
  }
}
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  const page=await browser.newPage({viewport:{width:1280,height:760}})
  const errors=[]
  page.on('console',e=>{
    console.log(e.type(),e.text())
    if(e.type()==='error')errors.push(e.text())
  })
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url())
    if(['blob:','data:'].includes(u.protocol))return route.continue()
    if(u.hostname!=='orrel.invalid')return route.abort()
    if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0;overflow:hidden}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})
    const f=resolve(root,u.pathname.startsWith('/assets/')?'public'+u.pathname:'.'+u.pathname)
    if(!f.startsWith(root))return route.abort()
    try{
      const types={'.js':'application/javascript','.glb':'model/gltf-binary','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'}
      return route.fulfill({contentType:types[extname(f)],body:await readFile(f)})
    }catch{console.error('Missing',f);return route.fulfill({status:404,body:'Not found'})}
  })
  await page.goto('http://orrel.invalid/')
  await page.evaluate(async where=>{
    const T=await import('three')
    const {createMaterials}=await import('/src/rendering/materials.js')
    const loading=new T.LoadingManager()
    const ready=new Promise(resolve=>loading.onLoad=resolve)
    loading.itemStart("review")
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.045,2700)
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(innerWidth,innerHeight)
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.03
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    document.body.appendChild(renderer.domElement)
    const dark=where==='crypt'
    const hemi=new T.HemisphereLight(0xc5d9ff,0x948375,dark?.46:1.5)
    scene.add(hemi)
    const sun=new T.DirectionalLight(0xffe0bc,dark?0:3.1)
    const R=where==='bridge'?215:57
    sun.target.position.set(0,where==='bridge'?75:9,where==='bridge'?0:-740)
    sun.position.set(-.55,.48,-.68).multiplyScalar(R*2).add(sun.target.position)
    sun.castShadow=!dark
    sun.shadow.mapSize.set(2048,2048)
    Object.assign(sun.shadow.camera,{left:-R,right:R,top:R,bottom:-R,near:.05,far:R*4})
    sun.shadow.normalBias=.035
    sun.shadow.bias=-.00015
    scene.add(sun.target,sun)
    scene.background=new T.Color(dark?0x101321:0xbcc6d5)
    scene.fog=new T.FogExp2(dark?0x10131c:0xa6b6c6,dark?.022:.00125)
    const sea=new T.Mesh(new T.PlaneGeometry(4200,4200),new T.MeshStandardMaterial({color:0x374f58}))
    sea.rotation.x=-Math.PI/2
    sea.receiveShadow=true
    sea.visible=!dark
    scene.add(sea)
    const ctx={scene,camera,renderer,loading,quality:'high',materials:createMaterials(loading)}
    const api=await import('/src/world/priory/'+where+'.js')
    const makeWorld=api['create'+where[0].toUpperCase()+where.slice(1)]
    const t0=performance.now()
    const part=makeWorld(ctx)
    console.log('Geometry generation (ms)',(performance.now()-t0).toFixed(1))
    scene.add(part.root)
    loading.itemEnd("review")
    await ready
    window.draw=([pos,look,fov,extra={}])=>{
      camera.position.fromArray(pos)
      camera.fov=fov
      camera.updateProjectionMatrix()
      camera.lookAt(...look)
      const f={camera,player:camera.position,quality:'high',time:13.9,dt:1/60,indoors:dark?1:0,phase:0,gateOpen:0,restored:false,...extra}
      sea.visible=f.indoors===0
      part.update(f)
      renderer.render(scene,camera)
      const result=renderer.info.render
      console.log(result.calls,'draws',result.triangles,'triangles')
    }
  },where)
  for(const [name,data] of Object.entries(views[where])) {
    if(names.length&&!names.includes(name))continue
    await page.evaluate(data=>window.draw(data),data)
    await page.screenshot({path:resolve(out,name+'.jpg'),quality:91})
  }
  if(errors.length)throw new Error(errors.join('\n'))
}finally{await browser.close()}
