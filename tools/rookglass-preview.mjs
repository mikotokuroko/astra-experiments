/** Stand-alone art review. Requests are fulfilled from local, read-only project files.
 * Usage: node tools/rookglass-preview.mjs [north] [arch] [hall] ...
 * Output is isolated review material in .cache/rookglass, not evidence of gameplay.
 */
import { chromium } from 'playwright'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root=fileURLToPath(new URL('..',import.meta.url))
const target=resolve(root,'.cache/rookglass')
const views={
  towerPre:[[54,270,507],[29,323,655],42,false],
  towerPost:[[54,270,507],[29,323,655],42,true,9.34],
  towerReply:[[125,302,422],[34,319,664],44,true,10.61],
  towerEnd:[[190,329,383],[27,279,646],49,true,14],
  title:[[162,291,361],[8,249,650],41],
  far1:[[159,290,236],[20,272,658],39],
  far2:[[162,290,226],[20,272,658],39],
  far3:[[241,319,-200],[20,272,658],36],
  far4:[[240,319,-267],[20,272,658],36],
  walk:[[-7.28,222.18,626.27],[-2.9,221.34,616.14],59],
  workshop:[[-10.82,222.36,614.3],[-19.42,222.88,629.42],61],
  eastward:[[8,222.78,632],[18,223,607],54],
  base:[[86,219,553],[19,218,614],54],
  main:[[166,293,365],[98,274,648],42],
  portrait:[[-4.85,221.87,671.51],[-4.79,222.61,674.16],54],
  portraitAfter:[[-4.85,221.87,671.51],[-4.79,222.61,674.16],54,true],
  album:[[.11,222.21,665.34],[0,221,667],38],
  albumAfter:[[.11,222.21,665.34],[0,221,667],38,true],
  north:[[-89,286,409],[15,262,663],41],
  east:[[186,304,476],[24,259,661],47],
  south:[[92,283,838],[9,255,658],53],
  west:[[-132,269,585],[13,249,650],54],
  high:[[-47,380,494],[12,243,655],48],
  arch:[[0,225,639],[0,233,598],58],
  takeoff:[[-6,222.7,624],[0,224,607],62],
  back:[[2.11,222.2,597],[0,229,644],60],
  letter:[[-7.8,221.82,623.9],[-10.1,221,623],46],
  landing:[[-18,230,569],[0,228,624],51],
  approach:[[1.68,233,515],[0,236,627],60],
  door:[[-1.61,222.71,629],[0,224.3,645],62],
  bronze:[[29.54,333.81,650],[35,333.14,665],48,true,0],
  toll:[[29.54,333.81,650],[35,333.14,665],48,true,.12],
  peal:[[29.54,333.81,650],[35,333.14,665],48,true,1.26],
  reply:[[35,353.12,611],[35,337,673],42,true,10.61],
  belfry:[[-3.41,341,621],[35,334.6,673],45],
  restored:[[35,353.12,611],[35,337,673],42,true],
  hall:[[0,222.29,647.9],[0,223.37,666],62],
  register:[[-1.44,221.74,664.43],[.12,221.18,667],55],
  nave:[[-3.11,222.31,653.04],[6.2,223.02,656],57],
  exit:[[2.1,222.38,656],[0,222.8,645],56],
  table:[[1.66,222.11,652.8],[4.95,221.57,656.1],56],
}
await mkdir(target,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const width=Number(process.env.ROOK_WIDTH||1200),height=Math.round(width*.586)
try {
  const page=await browser.newPage({viewport:{width,height}})
  page.on('console',m=>console.log(m.type(),m.text()))
  page.on('pageerror',e=>console.error(e))
  const game=process.argv.includes('--game')
  if(game) {
    // Keep this art review on a single build while the team edits independent systems.
    await page.routeWebSocket(/^ws:..127\.0\.0\.1:5189\//,()=>{})
    await page.goto('http://127.0.0.1:5189/?inspect=orrel')
    await page.waitForFunction(()=>window.orrel,{},{timeout:80000})
    await page.evaluate(()=>{
      const app=window.orrel
      app.freeze()
      const startMode=app.game.mode
      window.renderCastle=([p,at,fov,restored,elapsed])=>{
        app.game.progress.stage=restored?6:0
        app.game.mode=elapsed!=null?'ending':startMode
        app.game.elapsed=elapsed??0
        app.fix({p,at,fov});app.draw()
        const r=app.ctx.renderer.info.render
        return {calls:r.calls,triangles:r.triangles}
      }
    })
    await page.addStyleTag({content:'#experience > :not(canvas){display:none !important}'})
  } else {
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url())
    if(url.protocol==='blob:'||url.protocol==='data:')return route.continue()
    if(url.hostname!=='rookglass.invalid')return route.abort()
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0;overflow:hidden}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})
    const path=resolve(root,url.pathname.startsWith('/assets/')?'public'+url.pathname:'.'+url.pathname)
    if(!path.startsWith(root))return route.abort()
    try{
      if(url.search==='?raw')return route.fulfill({contentType:'application/javascript',body:'export default '+JSON.stringify(await readFile(path,'utf8'))})
      const mime={'.glb':'model/gltf-binary','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'}[extname(path)]
      return route.fulfill({contentType:mime,body:await readFile(path)})
    } catch(e){console.error(e.message);return route.fulfill({status:404,body:'Missing'})}
  })
  await page.goto('http://rookglass.invalid/')
  if(process.argv.includes('--maps')){
    const rasters=await page.evaluate(async()=>{
      const {castleMaterials,flagTexture}=await import('/src/world/rookglass/textiles.js')
      const {LoadingManager}=await import('three')
      const loading=new LoadingManager()
      const loaded=new Promise((resolve,reject)=>{
        loading.onLoad=resolve
        loading.onError=url=>reject(Error('Missing gallery texture '+url))
      })
      const materials=castleMaterials({loading})
      await loaded
      const maps={}
      // Preserve the original WebP bytes of the baked art in Blender.
      const image=t=>t.isCanvasTexture?t.image.toDataURL('image/webp',.96).split(',')[1]:new URL(t.image.src).pathname
      for(const [key,m] of Object.entries(materials)){
        if(m.map)maps[key]=image(m.map)
        if(m.userData.versions)maps[key+'After']=image(m.userData.versions[1])
      }
      maps.banner=image(flagTexture(false))
      maps.bannerAfter=image(flagTexture(true))
      return maps
    })
    for(const [name,data] of Object.entries(rasters)){
      const bytes=/^\/assets\/textures\/(portrait|records)\/[a-z]+\.webp$/.test(data)
        ?await readFile(resolve(root,'public'+data)):Buffer.from(data,'base64')
      await writeFile(resolve(target,name+'.webp'),bytes)
    }
    console.log('Blender source maps',Object.keys(rasters))
  }else await page.evaluate(async real=>{
    const T=await import('three')
    const {createMaterials}=await import('/src/rendering/materials.js')
    const {createCastle}=await import('/src/world/rookglass.js')
    const {RoomEnvironment}=await import('three/addons/environments/RoomEnvironment.js')
    const loading=new T.LoadingManager()
    const loaded=new Promise(resolve=>loading.onLoad=resolve)
    if (real) {
      const {loadBillows,createStage}=await import('/src/rendering/stage.js')
      const {preloadTerrain,createTerrain}=await import('/src/world/terrain.js')
      const [field]=await Promise.all([loadBillows(),preloadTerrain()])
      const canvas=document.createElement('canvas')
      document.body.appendChild(canvas)
      const ctx=createStage(canvas,loading,'high',field)
      const {scene,camera,renderer}=ctx
      ctx.materials=createMaterials(loading)
      ctx.terrain=createTerrain(ctx)
      const castle=createCastle(ctx)
      scene.add(ctx.terrain.root,castle.root)
      await loaded
      window.renderCastle=([p,t,f,restored=false,elapsed])=>{
        camera.position.set(...p);camera.lookAt(...t);camera.fov=f;camera.updateProjectionMatrix();camera.updateMatrixWorld()
        const mode=camera.position.distanceTo(new T.Vector3(...t))>76?'title':'walking'
        const frame={camera,time:4.32,dt:.016,restored,mode:elapsed!=null?'ending':mode,elapsed,indoors:0,phase:0,flight:0,quality:'high',weather:.49,player:new T.Vector3(...t),dragon:new T.Vector3(0,220,613)}
        renderer.info.reset();castle.update(frame);ctx.terrain.update(frame);ctx.lighting(frame);renderer.shadowMap.needsUpdate=true;ctx.render(frame)
        return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
      }
      return
    }
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.07,4300)
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(innerWidth,innerHeight)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.03
    document.body.appendChild(renderer.domElement)
    const lights=new T.HemisphereLight(0xc5d9ff,0x958579,1.5)
    const sun=new T.DirectionalLight(0xffe1c5,3.1)
    sun.shadow.mapSize.set(2048,2048)
    sun.shadow.bias=-.00013
    sun.shadow.normalBias=.045
    sun.castShadow=true
    scene.add(lights,sun.target,sun)
    scene.environment=new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.035).texture
    scene.environmentIntensity=.33
    scene.background=new T.Color(0xb8cad9)
    scene.fog=new T.FogExp2(0xb1bdc9,.00129)
    const ground=new T.Mesh(new T.PlaneGeometry(2600,2800),new T.MeshStandardMaterial({color:0x4d5446}))
    ground.rotation.x=-Math.PI/2;ground.position.y=198;ground.receiveShadow=true
    scene.add(ground)
    const ctx={scene,camera,renderer,loading,materials:createMaterials(loading),terrain:{height:()=>198}}
    const started=performance.now(),castle=createCastle(ctx)
    scene.add(castle.root)
    console.log('construction (ms)',performance.now()-started)
    await loaded
    const stats={}
    castle.root.children.forEach(g=>{
      let tris=0,meshes=0
      g.traverse(m=>{if(m.isMesh){tris+=(m.geometry.index?.count||m.geometry.attributes.position.count)/3;meshes++}})
      stats[g.name]=[meshes,tris]
    })
    console.log('geometry',JSON.stringify(stats))
    window.renderCastle=([p,t,f,restored=false,elapsed])=>{
      camera.position.set(...p)
      camera.lookAt(...t)
      camera.fov=f
      camera.updateProjectionMatrix()
      const range=camera.position.distanceTo(new T.Vector3(...t))
      const R=Math.max(34,Math.min(142,range*1.46))
      sun.target.position.set(...t)
      sun.position.set(-.55,.48,-.68).multiplyScalar(R*2).add(sun.target.position)
      Object.assign(sun.shadow.camera,{left:-R,right:R,top:R,bottom:-R,near:.09,far:R*4})
      sun.shadow.camera.updateProjectionMatrix()
      castle.update({time:4.32,restored,camera,quality:'high',weather:.62})
      renderer.render(scene,camera)
      return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
    }
  },process.argv.includes('--stage'))
  }
  const args=process.argv.slice(2).filter(a=>!a.startsWith('--'))
  if(!process.argv.includes('--maps'))for(const k of args.length?args:Object.keys(views)){
    if(!views[k])throw new Error('Unknown view '+k)
    console.log(k,await page.evaluate(v=>window.renderCastle(v),views[k]))
    await page.screenshot({path:resolve(target,(game?'game-':'')+k+'.jpg'),type:'jpeg',quality:95})
  }
} finally { await browser.close() }
