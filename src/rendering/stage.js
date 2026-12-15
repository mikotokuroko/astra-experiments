import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import volume from './air.glsl?raw'
import sky from './sky.glsl?raw'
import airFilter from './air-filter.glsl?raw'
import grading from './finish.glsl?raw'
import {mix,smooth} from '../core/math.js'
import {renderSizes} from './adaptive.js'
const compVertex=`varying vec2 vUv;
  void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
const vec=(...v)=>new T.Vector3(...v)
const uniforms=obj=>Object.fromEntries(Object.entries(obj).map(([key,value])=>[key,{value}]))
const ambient=0x9eb8e4
const colors=[ambient,0xb9c8e8,0xb4c5e0,0x61585a,0x76615b,0x6b6462,0xffc37c,0xffd399,0x70809a,0x8b98ac,0x191f2a].map(c=>new T.Color(c))
const [overcast,clearing,interior,groundWind,groundWarm,stone,sunCold,sunWarm,fogOut,fogBreak,fogIn]=colors
const sunDir=vec(-.55,.48,-.68).normalize()
const envBase='/assets/environments/'
export async function loadBillows(){
  const [data,mask]=await Promise.all(['billow.rg','grain.r8'].map(async file=>{
    const res=await fetch(envBase+file)
    if(!res.ok)throw Error('Missing weather asset '+file)
    return new Uint8Array(await res.arrayBuffer())
  }))
  if(data.length!==96**3*2||mask.length!==128**2)throw Error('Cloud field is incomplete')
  const tex=new T.Data3DTexture(data,96,96,96)
  tex.format=T.RGFormat
  tex.type=T.UnsignedByteType;tex.minFilter=tex.magFilter=T.LinearFilter
  tex.wrapS=tex.wrapR=tex.wrapT=T.RepeatWrapping;tex.unpackAlignment=1;tex.needsUpdate=true
  const sampleMask=new T.DataTexture(mask,128,128,T.RedFormat)
  sampleMask.wrapS=sampleMask.wrapT=T.RepeatWrapping
  sampleMask.needsUpdate=true
  return {field:tex,sampleMask}
}
export function createStage(canvas,loading,quality,{field,sampleMask}){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance',stencil:false})
  renderer.info.autoReset=false
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.135,9600)
  camera.position.set(162,291,361)
  scene.fog=new T.FogExp2(fogOut,.00052)
  scene.background=new T.Color(0xa3a8b7)
  const hemi=new T.HemisphereLight(ambient,0x6b6462,1.5),sun=new T.DirectionalLight(0xffdfba,3.1)
  scene.add(sun,sun.target,hemi)
  sun.position.copy(sunDir).multiplyScalar(440)
  sun.castShadow=true;sun.shadow.mapSize.setScalar(2048)
  sun.shadow.camera.near=4;sun.shadow.camera.far=870
  sun.shadow.normalBias=.052;sun.shadow.bias=-.00016;sun.shadow.radius=2
  const env=new HDRLoader(loading).load(envBase+'rookglass.hdr',texture=>{
    texture.mapping=T.EquirectangularReflectionMapping
    scene.environment=texture;scene.environmentRotation.y=2.9082
  })
  scene.environmentIntensity=.28
  const horizon=new T.TextureLoader(loading).load(envBase+'rookglass.webp')
  horizon.colorSpace=T.SRGBColorSpace;horizon.wrapS=T.RepeatWrapping
  const domeMat=new T.ShaderMaterial({
    uniforms:uniforms({horizon,time:0,sunDir,weather:.5,lightning:0,afterglow:0}),
    vertexShader:`varying vec3 direction;
      void main(){direction=position;
      vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=clip.xyww;}`,
    fragmentShader:sky,side:T.BackSide,depthWrite:false,depthTest:true
  })
  const dome=new T.Mesh(new T.SphereGeometry(1,48,32),domeMat)
  dome.name='Stormbreak';dome.frustumCulled=false;dome.renderOrder=9900;scene.add(dome)
  const half=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  const main=new T.WebGLRenderTarget(1,1,{type:half,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),depthBuffer:true})
  const clouds=new T.WebGLRenderTarget(1,1,{type:half,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const filtered=clouds.clone()
  const clipRange=new T.Vector2(camera.near,camera.far)
  const rect=new T.Vector2(1,1),airSize=new T.Vector2(1,1)
  const postScene=new T.Scene(), screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const layer=(params,src)=>new T.ShaderMaterial({uniforms:uniforms(params),vertexShader:compVertex,fragmentShader:src,depthWrite:false,depthTest:false})
  const cloudsPass=layer({field,sampleMask,depthBuffer:main.depthTexture,clipRange,eyePos:camera.position,sunDir,
    viewWorld:camera.matrixWorld,invProjection:camera.projectionMatrixInverse,
    clockTime:0,storm:.5,samples:35,opening:0,strength:1,afterglow:0,lightning:0},volume)
  const smoothAir=layer({depthBuffer:main.depthTexture,atmosphere:clouds.texture,airSize,clipRange},airFilter)
  const lightSpot=vec()
  const finish=layer({sampleMask,scenePlate:main.texture,depthBuffer:main.depthTexture,weatherBuffer:filtered.texture,rect,airSize,clipRange,
    holdFrame:null,holdWeight:0,lightSpot,indoors:0,clockTime:0,flash:0,ambientOcclusion:1,grain:.009,eye:1,rolloff:1,fogMix:1,mapMode:0},grading)
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),cloudsPass);quad.frustumCulled=false;postScene.add(quad)
  let i=0,w=0,h=0,factor=1,shadowSpan=0
  const sunPoint=vec(),target=vec()
  const ctx={scene,camera,renderer,loading,quality,passes:{finish,cloudsPass,smoothAir,domeMat},sun,hemi,main,clouds}
  let held=null,age=1,duration=.27,valid=false
  // The default canvas may be discarded between animation frames. Regrade
  // the preceding HDR plate once and keep the display pixels on the GPU.
  // A second press during the edit freezes the blended result as seen.
  function transition(dt,dissolve,snap,reduced){
    const u=finish.uniforms
    if(snap){
      age=1;u.holdWeight.value=0
      return
    }
    if(dissolve&&valid){
      held??=new T.FramebufferTexture(canvas.width,canvas.height)
      quad.material=finish
      renderer.setRenderTarget(null)
      renderer.render(postScene,screen)
      renderer.copyFramebufferToTexture(held)
      u.holdFrame.value=held
      age=0;duration=reduced?.135:.275
    }
    if(age<1){
      age=Math.min(1,age+dt/duration)
      u.holdWeight.value=1-smooth(0,1,age)
    }
  }
  function weatherBudget(lean){
    ctx.lightClouds=lean
    cloudsPass.uniforms.samples.value=ctx.quality==='high'?(lean?34:41):(lean?25:30)
  }
  function size(width,height,res=1){
    w=Math.max(1,width);h=Math.max(1,height);factor=res
    const high=ctx.quality==='high'
    const {x,y,displayX,displayY,scale,limit}=renderSizes(high,ctx.automatic,w,h,window.devicePixelRatio,res)
    ctx.maxScale=limit;factor=scale
    camera.aspect=w/h;camera.updateProjectionMatrix()
    if(displayX!==canvas.width||displayY!==canvas.height){
      renderer.setSize(displayX,displayY,false)
      valid=false;held?.dispose();held=null;age=1
      finish.uniforms.holdFrame.value=null;finish.uniforms.holdWeight.value=0
    }
    if(x!==rect.x||y!==rect.y){
      rect.set(x,y);main.setSize(x,y)
      valid=false
    }
    // Depth-aware reconstruction retains fine silhouettes. Budget weather
    // independently of the camera so dense banks keep a steady cadence.
    const ratio=Math.min(high?.43:.35,Math.sqrt((high?238000:202000)/(x*y)))
    airSize.set(Math.ceil(x*ratio),Math.ceil(y*ratio))
    clouds.setSize(airSize.x,airSize.y);filtered.setSize(airSize.x,airSize.y)
    weatherBudget(!!ctx.lightClouds)
    finish.uniforms.ambientOcclusion.value=high?1:.77
    ctx.resolution=factor;ctx.dimensions=rect
  }
  function preset(name,resolution=factor){
    ctx.quality=name
    const res=name==='high'?3072:2048
    if(sun.shadow.mapSize.width!==res){
      sun.shadow.mapSize.setScalar(res)
      if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
      renderer.shadowMap.needsUpdate=true
    }
    size(w||innerWidth,h||innerHeight,resolution)
  }
  function selectPreset(name){
    ctx.automatic=name==='auto'
    ctx.lightClouds=false
    preset(name==='balanced'?'balanced':'high',1)
  }
  function lighting(f){
    const {time,indoors,mode,weather,phase,restored}=f
    const dark=smooth(.018,.38,indoors)
    const hour=restored?1:smooth(.14,.85,phase)
    const glow=f.flash||0
    const shadowFocus=mode==='title'||mode==='intro'&&f.transition<.54||mode==='ending'&&f.transition>.34
    const span=shadowFocus?161:f.flight>.6?96:34
    const focusChanged=span!==shadowSpan
    if(focusChanged){
      const c=sun.shadow.camera
      c.left=c.bottom=-span;c.right=c.top=span;c.updateProjectionMatrix()
      sun.shadow.normalBias=span>50?.24:.047
      shadowSpan=span
    }
    if(shadowFocus)target.set(8,249,650)
    else if(f.mounted||f.mode==='reunion')target.copy(f.dragon)
    else target.copy(f.player)
    const grid=span*2/sun.shadow.mapSize.width
    target.divideScalar(grid).round().multiplyScalar(grid)
    sun.target.position.copy(target);sun.position.copy(target).addScaledVector(sunDir,435)
    // Stationary poses only need to track breathing and cloth. Keep the
    // shadow pass at camera rate for the run, wingbeats and moving contact.
    const still=(mode==='perched'||mode==='walk')&&f.elapsed>.55&&f.walk<.008&&f.jump===0&&f.summon<.01
    const cadence=shadowFocus?4:still?2:1
    renderer.shadowMap.needsUpdate=dark<.95&&(f.snap||focusChanged||i%cadence===0||i<2)
    scene.environmentIntensity=mix(.215+.038*hour,.069,dark)
    scene.fog.color.lerpColors(fogOut,fogBreak,hour).lerp(fogIn,dark)
    scene.fog.density=mix(.0005+weather*.000089-.000026*hour,.024,dark)
    sun.color.lerpColors(sunCold,sunWarm,hour)
    sun.intensity=(4.61-.67*weather+hour*.23)*(1-dark)
    hemi.color.lerpColors(overcast,clearing,hour).lerp(interior,dark)
    hemi.groundColor.lerpColors(groundWind,groundWarm,hour).lerp(stone,dark)
    hemi.intensity=mix(1.39+.21*hour+.94*glow,.52,dark)
    const sky=domeMat.uniforms
    sky.time.value=time;sky.weather.value=weather
    sky.lightning.value=glow;sky.afterglow.value=hour
    dome.visible=dark<.99
    const cloud=cloudsPass.uniforms,post=finish.uniforms
    cloud.clockTime.value=time;cloud.storm.value=weather-.18*hour
    cloud.strength.value=.92-.06*hour
    cloud.lightning.value=glow;cloud.afterglow.value=hour
    cloud.opening.value=mode==='intro'?1-smooth(.026,.16,f.transition):0
    clipRange.set(camera.near,camera.far)
    sunPoint.copy(camera.position).addScaledVector(sunDir,1420).project(camera)
    lightSpot.set(sunPoint.x*.5+.5,sunPoint.y*.5+.5,sunPoint.z>=0&&sunPoint.z<1?1:0)
    post.clockTime.value=time;post.indoors.value=dark
    post.eye.value=mix(.984,1.19,dark)
    post.fogMix.value=.52+.18*weather
    post.flash.value=glow*.31
  }
  function render(f){
    i++
    renderer.setRenderTarget(main);renderer.render(scene,camera)
    if(f.indoors<.38){
      quad.material=cloudsPass
      renderer.setRenderTarget(clouds);renderer.render(postScene,screen)
      quad.material=smoothAir
      renderer.setRenderTarget(filtered);renderer.render(postScene,screen)
    }
    quad.material=finish
    renderer.setRenderTarget(null);renderer.render(postScene,screen);valid=true
  }
  function dispose(){
    held?.dispose()
    for(const resource of [horizon,env,field,sampleMask,main,clouds,smoothAir,filtered,quad.geometry,dome.geometry,domeMat,cloudsPass,finish,sun.shadow,renderer])resource.dispose()
  }
  size(innerWidth,innerHeight,1);preset(quality)
  return Object.assign(ctx,{size,preset,selectPreset,weatherBudget,transition,lighting,render,dispose})
}
