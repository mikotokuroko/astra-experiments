// Local-only review rig. Run with `node tools/sable-preview.mjs [hero|candidates]`.
// Files in .cache/sable never enter the game or dist.
import { chromium } from 'playwright'
import { readFile, mkdir } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const out = resolve(root,'.cache/sable')
await mkdir(out, {recursive:true})
const candidates = process.argv[2] === 'candidates'
const browser = await chromium.launch({channel:'chrome', headless:true})
try {
  const page = await browser.newPage({ viewport:{width:1200,height:800},deviceScaleFactor:1 })
  page.on('pageerror', e=>console.log(e.stack))
  page.on('console', m=>console.log(m.type(),m.text()))
  const contentTypes={'.js':'application/javascript','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.json':'application/json'}
  await page.route('**/*', async route=>{
    const url=new URL(route.request().url())
    if(url.protocol==='blob:'||url.protocol==='data:') return route.continue()
    if(url.hostname!=='sable.local') return route.abort()
    if(url.pathname==='/') return route.fulfill({contentType:'text/html',body:'<!doctype html><style>*{margin:0}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})
    const file=resolve(root, url.pathname.startsWith('/assets/')?'public'+url.pathname:'.'+url.pathname)
    if(!file.startsWith(root+'/')) return route.abort()
    try { return route.fulfill({contentType:contentTypes[extname(file)],body:await readFile(file)}) }
    catch {return route.fulfill({status:404,body:'Missing '+url.pathname})}
  })
  await page.goto('http://sable.local/')
  await page.evaluate(async()=>{
    const T=await import('three')
    const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
    const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(innerWidth,innerHeight)
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.03
    renderer.outputColorSpace=T.SRGBColorSpace
    document.body.appendChild(renderer.domElement)
    const scene=new T.Scene()
    const camera=new T.PerspectiveCamera(42,innerWidth/innerHeight,.025,125)
    const geo=new T.PlaneGeometry(200,200)
    const floor=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x69717a,roughness:.9}))
    floor.rotation.x=-Math.PI/2
    floor.receiveShadow=true
    scene.add(floor)
    const hemi=new T.HemisphereLight(0xc4d7f8,0x9c8671,1.5)
    const sun=new T.DirectionalLight(0xffd9b4,3.1)
    sun.position.set(-.55,.48,-.68).multiplyScalar(26)
    sun.castShadow=true
    sun.shadow.mapSize.set(2048,2048)
    Object.assign(sun.shadow.camera,{top:12,bottom:-12,left:-12,right:12,near:.01,far:60})
    sun.shadow.normalBias=.015
    sun.shadow.bias=-.0001
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    scene.background=new T.Color(0xaebaca)
    scene.add(hemi,sun)
    Object.assign(window,{T,GLTFLoader,scene,renderer,camera,floor})
    console.log(renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))
  })
  const shot=async file=>{await page.screenshot({path:out+'/'+file+'.png'})}
  if(candidates){
    for(const model of ['fire','wyvern','mint']){
      const clips=await page.evaluate(async model=>{
        const data=await new GLTFLoader().loadAsync('/.cache/sable/'+model+'.glb')
        const obj=data.scene
        scene.add(obj)
        obj.traverse(mesh=>{if(mesh.isMesh)mesh.castShadow=true})
        const bounds=new T.Box3().setFromObject(obj,true)
        const scale=14/bounds.getSize(new T.Vector3()).z
        obj.scale.multiplyScalar(scale)
        obj.position.y=-bounds.min.y*scale
        const center=bounds.getCenter(new T.Vector3()).multiplyScalar(scale).add(obj.position)
        console.log(model,bounds.getSize(new T.Vector3()).toArray(),center.toArray())
        camera.position.set(-13,8,12).add(center)
        camera.lookAt(center)
        const mixer=new T.AnimationMixer(obj)
        window.draw=(name,time)=>{
          mixer.stopAllAction()
          const clip=data.animations.find(c=>c.name===name)
          if(clip) {mixer.clipAction(clip).play();mixer.setTime(time*clip.duration)}
          renderer.render(scene,camera)
        }
        window.removeCandidate=()=>scene.remove(obj)
        return data.animations.map(c=>c.name)
      },model)
      for(const [name,t] of clips.includes('Fly')?[['Idle',0],['Fly',.12],['Fly',.5]]:[['rest',0]]){
        await page.evaluate(([name,t])=>draw(name,t),[name,t])
        await shot(model+'-'+name+t)
      }
      await page.evaluate(()=>removeCandidate())
    }
  } else {
    await page.evaluate(async()=>{
      const {createDragon}=await import('/src/dragon/index.js')
      const loading = new T.LoadingManager()
      const ready = new Promise(resolve=>loading.onLoad=resolve)
      let busy=false
      loading.onStart=()=>busy=true
      const hero=createDragon({scene,camera,renderer,materials:{},quality:'high',loading})
      scene.add(hero.root,hero.rider)
      if(busy)await ready
      window.hero=hero
      window.draw=opts=>{
        const {pos,target,flight=0,beat=0,mount=flight,crouch=0,flap=1,player=[-3,0,1],time=12,bank=0,pitch=0,brake=0,walk=0,gait=0,run=false,mode=flight?'flying':mount>0&&mount<1?'mounting':'walk',settle=0}=opts
        camera.position.fromArray(pos)
        camera.lookAt(...target)
        hero.root.position.set(0,0,0)
        hero.rider.position.fromArray(player)
        hero.rider.rotation.set(0,opts.yaw??(mode==='mounting'?-Math.PI/2:0),0)
        floor.visible=flight<.4
        const localPlayer=new T.Vector3(...player)
        const state={time,dt:1/60,flight,beat,mount,mounted:mount>.5,crouch,flap,bank,pitch,brake,walk,camera,player:localPlayer,localPlayer,dragon:hero.root.position,mode,transition:opts.transition??(mode==='mounting'?.56:0),gait,run,speed:flight*50,quality:'high',site:'home',restored:false,phase:0}
        for(let j=0;j<=settle;j++)hero.update(state)
        renderer.render(scene,camera)
        const stats=renderer.info.render
        console.log('calls',stats.calls,'tris',stats.triangles,'head',hero.head.getWorldPosition(new T.Vector3()).toArray(),'seat',hero.seat.getWorldPosition(new T.Vector3()).toArray())
      }
    })
    const shots={
      ground:{pos:[-11,5,-11],target:[0,2.5,-.65]},
      side:{pos:[-15,3.5,0],target:[0,2.5,1]},
      back:{pos:[-5.8,2.5,11.2],target:[0,3,0]},
      head:{pos:[-2.55,4.7,-7.7],target:[0,3.9,-5.4]},
      rider:{pos:[-4.4,1.36,-1.75],target:[-3,.95,1]},
      seat:{pos:[-4.4,5.5,-3.8],target:[0,4.2,0],mount:1},
      flight:{pos:[0,9.7,21.5],target:[0,2.5,0],flight:1,beat:.24},
      quarter:{pos:[-12,11,16],target:[0,2.5,0],flight:1,beat:.39},
      upper:{pos:[3,11,21],target:[0,3,0],flight:1,beat:0},
      glide:{pos:[-8,14,-17],target:[0,2.5,0],flight:1,flap:0},
      crouch:{pos:[-7,3.32,-2.58],target:[-.96,2.67,-.1],crouch:1,mount:.58,player:[-2.54,0,-.33]},
      eye:{pos:[-1.51,4.43,-6.05],target:[-.412,3.975,-5.32],mode:'title'},
      nose:{pos:[-.09,4.6,-8.5],target:[0,3.78,-5.82],mode:'title'},
      hips:{pos:[-4,6,5],target:[0,2,2],flight:1,beat:.54},
      flank:{pos:[-10,2,1],target:[0,2,1],flight:1,beat:.14},
      cloak:{pos:[-2.22,1.83,3.1],target:[-3,1.03,1],walk:.74,gait:.26},
      walk:{pos:[-6.11,1.22,1],target:[-3,.97,1],walk:1,gait:.11},
      walk2:{pos:[-6.11,1.22,1],target:[-3,.97,1],walk:1,gait:.35},
      run:{pos:[-6.11,1.22,1],target:[-3,.97,1],walk:1,gait:.27,run:true},
      worn:{pos:[-3.6,5,2.1],target:[0,4.4,0],mount:1,flight:1,flap:0},
      archer:{pos:[-3.7,1.72,-.03],target:[-3,1.53,1]},
      gaze:{pos:[-7,1.59,-4],target:[-2.3,2.18,-4.05],player:[-2.95,0,-4.18],settle:80}
    }
    if(process.env.SABLE_VIEWS)Object.assign(shots,JSON.parse(process.env.SABLE_VIEWS))
    for(const [name,opts] of Object.entries(shots)){
      if(process.argv.length>3&&!process.argv.slice(3).includes(name))continue
      await page.evaluate(opts=>draw(opts),opts)
      await shot(name)
    }
  }
}finally{await browser.close()}
