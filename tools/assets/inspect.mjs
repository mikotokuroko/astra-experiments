/**
 * Local browser inspection for the exported GLBs and material set, independent
 * of the game. Requires installed Chrome. Never uses a user profile or server.
 */
import { chromium } from 'playwright'
import { readFile,mkdir } from 'node:fs/promises'
import { extname } from 'node:path'
import { strict as assert } from 'node:assert'
const out='.cache/assets'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try {
  const page=await browser.newPage({viewport:{width:1560,height:1260}})
  const errors=[]
  page.on('console',e=>{ if (e.type()==='error') errors.push(e.text()); else if(e.type()!=='debug') console.log(e.type(),e.text()) })
  page.on('pageerror',e=>errors.push(e.stack))
  const types={'.js':'application/javascript','.glb':'model/gltf-binary','.webp':'image/webp','.hdr':'application/octet-stream'}
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url())
    if(['blob:','data:'].includes(url.protocol))return r.continue()
    if(url.hostname!=='review.invalid')return r.abort()
    const p=url.pathname
    if(p==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0;overflow:hidden}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})
    if(!/^\/(assets|src\/rendering|node_modules\/three)\//.test(p)||p.includes('..'))return r.abort()
    const file=(p.startsWith('/assets/')?'public':'.')+p
    try{return r.fulfill({contentType:types[extname(p)],body:await readFile(file)})}
    catch{errors.push('Missing '+file);return r.fulfill({status:404,body:'Missing'})}
  })
  await page.goto('http://review.invalid/')
  await page.evaluate(async()=>{
    const T = await import('three')
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
    const { HDRLoader } = await import('three/addons/loaders/HDRLoader.js')
    const { createMaterials }=await import('/src/rendering/materials.js')
    const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.03
    renderer.setSize(innerWidth,innerHeight)
    renderer.setScissorTest(true)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    document.body.appendChild(renderer.domElement)
    const sea=new T.Scene(), cam=new T.PerspectiveCamera(37,1,.01,50)
    sea.background=new T.Color(0x444e5a)
    const sun=new T.DirectionalLight(0xffddb2,3.1)
    sun.position.set(-2,4,3)
    sun.castShadow=true
    sun.shadow.mapSize.set(1024,1024)
    Object.assign(sun.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.1,far:12})
    sun.shadow.normalBias=.004
    const rim=new T.DirectionalLight(0xabbedd,2.5)
    rim.position.set(1.5,2,-2.5)
    sea.add(sun,rim,new T.HemisphereLight(0xc1d4eb,0x938271,1.5))
    const loading=new T.LoadingManager()
    const done=new Promise((resolve,reject)=>{loading.onLoad=resolve;loading.onError=url=>reject(Error(url))})
    const mats=createMaterials(loading)
    const scan=async name=>(await new GLTFLoader(loading).loadAsync('/assets/models/scans/'+name+'.glb')).scene
    const models=['statue','fern','chair','cabinet','chandelier','crags','books','candles']
    const [env,...glbs]=await Promise.all([new HDRLoader(loading).loadAsync('/assets/environments/rookglass.hdr'),...models.map(scan)])
    await done
    env.mapping=T.EquirectangularReflectionMapping
    sea.environment=env
    sea.environmentRotation.y=2.9082
    sea.environmentIntensity=.27
    const table=Object.fromEntries(glbs.map((obj,i)=>[models[i],obj]))
    const floor=new T.Mesh(new T.PlaneGeometry(25,25),new T.MeshStandardMaterial({color:0x737985,roughness:.85}))
    floor.rotation.x=-Math.PI/2
    floor.receiveShadow=true
    sea.add(floor)
    const {statue,fern,chair,cabinet,chandelier,crags,books,candles}=table
    const crag=crags.getObjectByName('Crag'),ledge=crags.getObjectByName('Ledge')
    crag.material=ledge.material=mats.rock
    const views=[
      [statue,.44,.20],[statue,-2.74,.20],[fern,.42,.46],[chair,.41,.17],
      [cabinet,.36,.20],[chandelier,-.31,.03],[crag,.11,.28],[ledge,-.04,.18],
      [books,.22,.33],[books,-2.53,.37],[candles,.15,.15],[new T.Mesh(new T.PlaneGeometry(1,1),mats.ivy),.15,.15]
    ]
    for(const [i,[obj,az,dy]] of views.entries()){
      const cloned=obj.clone()
      cloned.traverse(m=>{if(m.isMesh) m.castShadow=m.receiveShadow=true})
      const box=new T.Box3().setFromObject(cloned)
      const size=box.getSize(new T.Vector3())
      const center=box.getCenter(new T.Vector3())
      const k=1.65/Math.max(...size.toArray())
      cloned.position.copy(center).multiplyScalar(-k)
      cloned.scale.setScalar(k)
      floor.position.y=-size.y*k/2-.001
      floor.visible=obj!==chandelier
      sea.add(cloned)
      cam.aspect=390/420
      cam.updateProjectionMatrix()
      cam.position.set(Math.sin(az),dy,Math.cos(az)).normalize().multiplyScalar(obj===crag?3.30:3.66)
      cam.lookAt(0,0,0)
      const x=(i%4)*390,y=(2-Math.floor(i/4))*420
      renderer.setViewport(x,y,389,419)
      renderer.setScissor(x,y,389,419)
      renderer.render(sea,cam)
      sea.remove(cloned)
    }
    window.palette=()=>{
      renderer.setSize(1560,1120)
      renderer.setScissor(0,0,innerWidth,innerHeight)
      renderer.clear()
      const entries=Object.entries(mats)
      cam.aspect=260/280
      cam.updateProjectionMatrix()
      floor.visible=false
      const sphere=new T.SphereGeometry(.98,128,80)
      const uv=sphere.attributes.uv
      for(let p=0;p<uv.count;p++) uv.setXY(p,uv.getX(p)*2.5,uv.getY(p)*1.25)
      const cards={
        ivy:new T.PlaneGeometry(1.98,1.98,12,12),
        quill:new T.PlaneGeometry(.58,2.32,8,36),
      }
      for(const [key,plane] of Object.entries(cards)){
        const p=plane.attributes.position
        for(let i=0;i<p.count;i++){
          const x=p.getX(i), y=p.getY(i)
          if(key==='ivy')p.setZ(i,-Math.abs(x)*.31+Math.sin(2*y)*.12)
          else {p.setX(i,x+.085*y*y);p.setZ(i,-x*x*2+.08*y)}
        }
        plane.computeVertexNormals()
        plane.rotateZ(key==='ivy'?-.21:-.51)
      }
      // The final five panels show 2 × 2 repeats for finding visible seams.
      const tile=new T.PlaneGeometry(2.1,2.1)
      const st=tile.attributes.uv
      for(let i=0;i<st.count;i++)st.setXY(i,st.getX(i)*2,st.getY(i)*2)
      const finalRow=Object.entries(mats).length
      for(const name of ['stone','paving','flagstone','rock','wood'])entries.push([name,mats[name]])
      const mesh=new T.Mesh(sphere,mats.stone)
      sea.add(mesh)
      cam.position.set(0,.10,3.64)
      cam.lookAt(0,0,0)
      for(const [i,[id,mat]] of entries.entries()){
        const x=(i%6)*260,y=(3-Math.floor(i/6))*280
        renderer.setViewport(x,y,259,279)
        renderer.setScissor(x,y,259,279)
        mesh.geometry=i>=finalRow?tile:(cards[id]||sphere)
        mesh.material=mat
        renderer.render(sea,cam)
      }
      console.log(entries.map(a=>a[0]).join(', '),JSON.stringify(renderer.info.memory))
    }
  })
  await page.screenshot({path:out+'/glbs.png'})
  await page.evaluate(()=>window.palette())
  await page.screenshot({path:out+'/spheres.png',clip:{x:0,y:0,width:1560,height:1120}})
  assert.deepEqual(errors,[])
} finally {await browser.close()}
