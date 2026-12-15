import * as T from 'three'
import './ui/style.css'
import {crest} from './ui/crest.js'
import {load} from './core/save.js'
import {TICK} from './core/layout.js'
import {clamp,mix,smooth,angle,sin} from './core/math.js'
import {createAudio} from './audio/index.js'
import {createRegister} from './game/register.js'
import {Journey} from './game/journey.js'
import {CameraRig} from './game/camera.js'
import {adaptiveQuality} from './rendering/adaptive.js'
import {life} from './rendering/life.js'
import {createStage,loadBillows} from './rendering/stage.js'
import {createMaterials,disposeMaterials} from './rendering/materials.js'
import {preloadTerrain,createTerrain} from './world/terrain.js'
import {createCastle} from './world/rookglass.js'
import * as priory from './world/priory.js'
import {loadSkyAccess} from './world/priory/skylight.js'
import {createDragon} from './dragon/index.js'
import {createInterface} from './ui/interface.js'
const $=id=>document.getElementById(id)
const canvas=$('world'),start=performance.now()
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
for(const node of document.querySelectorAll('[data-crest]'))node.innerHTML=crest
let progress=0
function loading(n){
  if(n<=progress)return
  progress=n
  const bar=$('progress')
  bar.style.transform='scaleX('+progress+')'
  bar.parentElement.setAttribute('aria-valuenow',Math.round(progress*100))
}
function failed(e){
  console.error(e)
  $('loading').hidden=false;$('loading').style.opacity=1
  $('loading').style.pointerEvents='auto'
  $('loading').classList.add('error')
  delete document.documentElement.dataset.ready
  if(document.pointerLockElement)document.exitPointerLock()
  for(const pane of ['arrival','menu','hud','book','world'])$(pane).inert=true
  $('status').textContent=e?.message==='Graphics context lost'
    ?'The browser lost its graphics connection. Try again to reopen the valley.'
    :e?.message?.includes('WebGL')?'This browser could not open WebGL 2. Enable hardware acceleration or try Chrome.'
    :'The valley could not be loaded. Reopen the local launcher and try again.'
  $('retry').hidden=false;$('retry').onclick=()=>location.reload()
  $('retry').focus({preventScroll:true})
}
async function boot(){
  const diagnostic=new URLSearchParams(location.search).get('inspect')==='orrel'
  const audio=createAudio(),state=load()
  const phases={}
  const mark=key=>{if(diagnostic)phases[key]=Math.round(performance.now()-start)}
  const quality=state.prefs.quality==='balanced'?'balanced':'high'
  audio.settings(state.prefs)
  const problems=[]
  const loader=new T.LoadingManager()
  let complete
  const ready=new Promise(resolve=>{complete=resolve})
  loader.onLoad=()=>complete()
  loader.onError=url=>{problems.push(url);console.error('Missing resource',url)}
  loader.onProgress=(_,done,total)=>loading(.27+.34*(done/total))
  loader.itemStart('house-orrel')
  const [field,priorySky]=await Promise.all([loadBillows(),loadSkyAccess(),preloadTerrain(),document.fonts.ready])
  mark('terrain + field')
  const ctx=createStage(canvas,loader,quality,field)
  const {scene,camera,renderer}=ctx
  ctx.selectPreset(state.prefs.quality)
  loading(.12);await tick()
  ctx.materials=createMaterials(loader);ctx.terrain=createTerrain(ctx)
  mark('landscape');loading(.216);await tick()
  const world={terrain:ctx.terrain}
  world.home=createCastle(ctx)
  mark('castle');await tick()
  world.bridge=priory.createBridge(ctx)
  world.priory=priory.createPriory(ctx,priorySky)
  world.crypt=priory.createCrypt(ctx)
  mark('bridge + interiors');await tick()
  const hero=createDragon(ctx)
  ctx.reflectedActors=[hero.root,hero.rider]
  const living=life(ctx,hero);scene.add(living.root)
  const lock=createRegister(ctx,world.crypt)
  ctx.lock=lock;scene.add(lock.root)
  for(const piece of Object.values(world))scene.add(piece.root)
  scene.add(hero.root,hero.rider)
  loader.itemEnd('house-orrel')
  const game=new Journey(world,state,audio),rig=new CameraRig(camera,hero)
  const ui=createInterface(game,ctx)
  const frame={camera,player:new T.Vector3(),dragon:new T.Vector3(),dragonHead:new T.Vector3(),dragonEye:new T.Vector3(),localPlayer:game.localPlayer,
    springs:world.terrain.springs,wind:new T.Vector3(1.76,0,.54)}
  const oldPlayer=new T.Vector3(),oldDragon=new T.Vector3()
  let oldYaw=0,oldBank=0,oldPitch=0
  function remember(){
    oldPlayer.copy(game.player);oldDragon.copy(game.dragon)
    oldYaw=game.yaw;oldBank=game.bank;oldPitch=game.pitch
  }
  mark('actors + UI')
  const stats={frames:0,load:0,dt:[],samples:[],problems,phases}
  let manualCamera=null,freeze=false,raf=0
  function draw(dt,alpha=1,snap=false,g=game){
    const f=frame
    for(const key of ['time','elapsed','mode','previous','site','story','restored','gateOpen','unlocked','indoors','transition','phase','flight','speed','bank','pitch','beat','focus','brake','flap','mount','mounted','walk','run','running','jump','stride','gait','crouch','selected','clearance','yaw','actorYaw','summon'])f[key]=g[key]
    f.dt=dt;f.snap=snap;f.ringDepth=g.ringDepth;f.ringTarget=g.rings;f.rings=g.dial;f.quality=ctx.quality;f.weather=.47+.19*sin(g.time*.026)+.1*sin(g.time*.041)
    // A single diffuse sheet of light through distant cloud precedes the thunder.
    f.flash=g.mode==='intro'&&!g.prefs.reduced ? .42*Math.exp(-((g.elapsed-.98)**2)/.038) : 0
    f.player.lerpVectors(oldPlayer,g.player,alpha);f.dragon.lerpVectors(oldDragon,g.dragon,alpha)
    f.location=g.location
    f.heightAt=g.site==='priory'&&g.mode==='walk'&&f.player.x>22?g.location.heightAt:null
    f.yaw=oldYaw+angle(g.yaw-oldYaw)*alpha;f.bank=mix(oldBank,g.bank,alpha);f.pitch=mix(oldPitch,g.pitch,alpha)
    hero.root.position.copy(f.dragon);hero.root.rotation.set(f.pitch,f.yaw,f.bank,'YXZ')
    hero.rider.position.copy(f.player);hero.rider.rotation.set(0,g.actorYaw,0)
    hero.rider.visible=!(g.firstPerson&&g.mode==='walk')&&!['puzzle','opening','reading'].includes(g.mode)
    hero.root.visible=g.indoors<.03&&g.mode!=='ascent'
    hero.update(f);hero.head.getWorldPosition(f.dragonHead)
    if(g.mode==='intro')hero.eye.getWorldPosition(f.dragonEye)
    rig.compute(g,f)
    if(manualCamera){
      camera.position.fromArray(manualCamera.p);camera.lookAt(...manualCamera.at);camera.fov=manualCamera.fov||54
      camera.updateProjectionMatrix();camera.updateMatrixWorld()
    }
    renderer.info.reset()
    ctx.transition(dt,rig.dissolve,snap,g.prefs.reduced)
    ctx.lighting(f)
    const outside=f.indoors<.026
    world.home.root.visible=world.bridge.root.visible=outside
    world.crypt.root.visible=f.indoors>.67
    if(outside){world.home.update(f);world.bridge.update(f);world.terrain.update(f)}
    world.terrain.root.visible=outside
    if(world.crypt.root.visible)world.crypt.update(f)
    f.shaftOnly=!outside&&!world.crypt.root.visible
    world.priory.update(f)
    living.update(f);lock.update(f)
    ctx.render(f)
    if(g===game){
      if(!g.paused)audio.update(f)
      ui.update(f);stats.frames++
    }
  }
  await ready
  if(problems.some(url=>url.includes('register.glb')))throw Error('The brass register could not load')
  mark('materials');loading(.63);await tick()
  remember()
  // Small, covered draws exercise the actual lighting variants, shadow
  // passes, textures, skeletal palettes and planar reflection. This runs
  // before the first gesture with a separate actor, never touching the save.
  const warm=new Journey(world,load(),{event(){},start(){},pause(){}})
  const initialScale=ctx.resolution
  ctx.size(384,240,.75)
  const warmup=async(site,mode,progress,pose)=>{
    warm._checkpoint(site);warm.go(mode);warm.time=.03
    pose?.(warm)
    draw(.06,1,true,warm)
    loading(progress);await tick();mark(site+' '+mode+' '+progress)
  }
  audio.preload()
  await warmup('home','flying',.707,g=>{
    g.mount=g.flight=1;g.speed=37;g.dragon.set(0,77,157);g.player.copy(g.dragon)
  })
  await warmup('priory','walk',.749)
  await warmup('crypt','walk',.797)
  await warmup('crypt','puzzle',.842,g=>{g.player.z=-794.5;g.progress.stage=2;g.progress.inserted=true;g.ringDepth=1})
  // The gate's first sparks, the missing branch and the inside of the bell
  // enter the view at different times. Draw each with the vault lights.
  await warmup('crypt','opening',.851,g=>{g.progress.stage=3;g.player.z=-794.5;g.elapsed=.48})
  await warmup('crypt','ritual',.86,g=>{g.progress.stage=3;g.player.z=-811;g.elapsed=6.56})
  await warmup('crypt','ritual',.872,g=>{g.player.z=-811;g.elapsed=7.5})
  await warmup('home','walk',.887,g=>{g.player.set(0,220,653);g.walkYaw=Math.PI})
  world.home.prepareGallery()
  // A full blink at 3.54 s exposes the lid morphs to both the main and
  // shadow passes. Otherwise the first live blink can stall the fly-in.
  await warmup('home','walk',.924,g=>{g.time=3.54})
  await warmup('home','intro',.937,g=>{g.time=g.elapsed=4.88;g.progress.stage=5})
  await warmup('home','intro',.949,g=>{g.time=3.54;g.elapsed=1.1;g.progress.stage=0})
  ctx.size(innerWidth,innerHeight,initialScale)
  rig.initial=true
  draw(.094,1,true)
  loading(.966);await tick()
  draw(.045)
  loading(1)
  await tick()
  mark('title');stats.load=performance.now()-start
  $('loading').style.opacity=0
  $('loading').style.pointerEvents='none'
  setTimeout(()=>{if($('retry').hidden)$('loading').hidden=true},780)
  const adapt=adaptiveQuality()
  const flexible=new Set(['title','walk','perched','flying'])
  let last=performance.now(),acc=0,avg=[],since=performance.now()
  function animate(now){
    raf=requestAnimationFrame(animate)
    const ms=now-last
    last=now
    if(document.hidden||freeze)return
    const dt=clamp(ms*.001,.00001,.105)
    const keys=ui.sample()
    if(game.paused){avg.length=0;since=now;return}
    acc+=dt
    while(acc>=TICK){
      remember();game.step(TICK,keys);acc-=TICK
    }
    draw(dt,acc/TICK)
    if(ms>0&&ms<300){
      avg.push(ms)
      if(diagnostic){stats.dt.push(ms);if(stats.dt.length>900)stats.dt.shift()}
    }
    if(now-since>2300&&avg.length>=15){
      avg.sort((a,b)=>a-b)
      const p50=avg[avg.length>>1],p90=avg[Math.floor(avg.length*.9)]
      stats.samples.push({mode:game.mode,ms:p50,p90,n:avg.length,quality:ctx.quality,scale:ctx.resolution})
      if(stats.samples.length>60)stats.samples.shift()
      // A 16.7 ms median can hide regular missed frames on a 60 Hz panel.
      const mean=avg.reduce((total,ms)=>total+Math.min(56,ms),0)/avg.length
      adapt(ctx,game.prefs.quality==='auto',mean,p90,flexible.has(game.mode)&&game.indoors===0)
      avg=[];since=now
    }
  }
  function resize(){
    ctx.size(innerWidth,innerHeight,ctx.resolution)
    if(game.paused||freeze)draw(0,1,true)
  }
  ctx.invalidate=()=>{if(game.paused||freeze)draw(.001,1,true)}
  window.addEventListener('resize',resize)
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();game.save();audio.pause(true);freeze=true
    failed(new Error('Graphics context lost'))
  })
  canvas.addEventListener('webglcontextrestored',()=>location.reload())
  function teardown(){
    cancelAnimationFrame(raf);audio.dispose();ui.dispose()
    window.removeEventListener('resize',resize)
    hero.dispose?.()
    for(const piece of Object.values(world))piece.dispose?.()
    const used=new Set()
    scene.traverse(o=>{if(o.geometry)used.add(o.geometry);if(o.material)for(const mat of [o.material].flat()){used.add(mat);for(const x of Object.values(mat))if(x?.isTexture)used.add(x)}})
    for(const x of used)x.dispose?.()
    disposeMaterials(ctx.materials);ctx.dispose()
  }
  if(import.meta.hot)import.meta.hot.dispose(teardown)
  window.addEventListener('pagehide',e=>{if(!e.persisted)teardown()},{once:true})
  if(diagnostic){
    window.orrel={game,world,ctx,hero,ui,rig,frame,stats,audio,draw(dt=1/60,snap=true){remember();draw(dt,1,snap)},
      fix(c){manualCamera=c},freeze(v=true){freeze=v;last=performance.now()},get frozen(){return freeze}}
  }
  document.documentElement.dataset.ready='true'
  raf=requestAnimationFrame(animate)
}
boot().catch(failed)
