import * as THREE from 'three'
import { createTerrain,preloadTerrain } from '/src/world/terrain.js'
async function boot(){
  const quality=new URL(location.href).searchParams.get('quality')
  const worldView=new URL(location.href).searchParams.get('world')==='1'
  if (worldView) return surveyWorld(quality)
  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(innerWidth,innerHeight)
  document.body.appendChild(renderer.domElement)
  renderer.toneMapping=THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.03
  const gl=renderer.getContext()
  console.log(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(64,innerWidth/innerHeight,.15,8200)
  scene.background=new THREE.Color(0xb1bdc6)
  scene.fog=new THREE.FogExp2(0x9da6b3,.00052)
  const hemi=new THREE.HemisphereLight(0xd6e5ff,0x777882,1.5)
  const sun=new THREE.DirectionalLight(0xffdeb9,3.1)
  sun.position.set(-.55,.48,-.68).multiplyScalar(500)
  scene.add(hemi,sun)
  const loading=new THREE.LoadingManager()
  const materials={}
  const loader=new THREE.TextureLoader(loading)
  const texture=(name,color=false)=>{
    const map=loader.load('/assets/textures/surfaces/'+name+'.webp')
    map.wrapS=map.wrapT=THREE.RepeatWrapping
    if(color)map.colorSpace=THREE.SRGBColorSpace
    return map
  }
  await preloadTerrain()
  for(const key of ['rock','moss','paving'])materials[key]=new THREE.MeshStandardMaterial({map:texture(key+'-color',true),normalMap:texture(key+'-normal')})
  const start=performance.now()
  const world=createTerrain({renderer,scene,camera,materials,quality,loading})
  console.log('CPU terrain init',(performance.now()-start).toFixed(1)+' ms')
  scene.add(world.root)
  await new Promise(resolve=>loading.onLoad=resolve)
  let tick=0
  window.shoot=async([name,p,target,fov],bench)=>{
    camera.position.fromArray(p)
    camera.fov=fov
    camera.lookAt(...target)
    camera.updateProjectionMatrix()
    const frame={time:0,dt:1/60,camera,quality,indoors:0,weather:.28,mode:'flying',player:camera.position,dragon:camera.position}
    const run=()=>{
      frame.time=(tick++/60)
      world.update(frame)
      renderer.render(scene,camera)
    }
    for(let i=0;i<5;i++)run()
    const t0=performance.now()
    if(bench)for(let i=0;i<35;i++) {
      await new Promise(requestAnimationFrame)
      run()
    }
    return {calls:renderer.info.render.calls,tris:renderer.info.render.triangles,fps:bench?Math.round(35000/(performance.now()-t0)):null}
  }
  window.ready=true
}
boot().catch(e=>{console.error(e.stack);window.failed=e.stack})

async function surveyWorld(quality){
  const {createMaterials}=await import('/src/rendering/materials.js')
  const {loadBillows,createStage}=await import('/src/rendering/stage.js')
  const {createCastle}=await import('/src/world/rookglass.js')
  const {createBridge,createPriory}=await import('/src/world/priory.js')
  const loading=new THREE.LoadingManager()
  const ready=new Promise(resolve=>{loading.onLoad=resolve})
  const [field]=await Promise.all([loadBillows(),preloadTerrain()])
  const canvas=document.createElement('canvas')
  document.body.appendChild(canvas)
  const ctx=createStage(canvas,loading,quality,field)
  const {renderer,scene,camera}=ctx
  const gl=renderer.getContext()
  console.log(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))
  ctx.materials=createMaterials(loading)
  ctx.terrain=createTerrain(ctx)
  const castle=createCastle(ctx),bridge=createBridge(ctx),priory=createPriory(ctx)
  scene.add(ctx.terrain.root,castle.root,bridge.root,priory.root)
  await ready
  let tick=0
  window.shoot=async([name,p,target,fov],bench)=>{
    const station=name==='title'
    camera.position.fromArray(p)
    camera.fov=fov
    camera.lookAt(...target)
    camera.updateProjectionMatrix()
    const frame={time:0,dt:1/60,camera,quality,indoors:0,weather:.48,mode:station?'title':'flying',player:camera.position,dragon:camera.position,transition:0,phase:0,restored:false,site:'home',flight:station?0:1,mounted:!station}
    const run=()=>{
      renderer.info.reset()
      frame.time=(tick++/60)
      camera.updateMatrixWorld()
      ctx.lighting(frame)
      castle.update(frame)
      priory.update(frame)
      bridge.update(frame)
      ctx.terrain.update(frame)
      ctx.render(frame)
    }
    for(let i=0;i<5;i++)run()
    const t0=performance.now()
    if(bench)for(let i=0;i<35;i++) {
      await new Promise(requestAnimationFrame)
      run()
    }
    return {calls:renderer.info.render.calls,tris:renderer.info.render.triangles,fps:bench?Math.round(35000/(performance.now()-t0)):null}
  }
  window.ready=true
}
