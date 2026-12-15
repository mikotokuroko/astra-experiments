import { lakeBed } from './foreshore.js'
import { mirrorActors } from '../../rendering/reflection.js'
import * as THREE from 'three'
import { clamp, smooth, cascades } from './geography.js'

/**
 * The mirror draws only the silhouettes carried by the water, through the
 * current camera, with world y reversed. The reflected pass is detached
 * from the main scene and cannot recursively render, cast shadows or run
 * gameplay hooks. Its projection follows the last sample between frames.
 */
function mirrorLandscape(height) {
  // Extend the proxy beyond the low basin so its square boundary never
  // becomes the reflected skyline. Only the distant belt gets long edges.
  const core=71, parts=2*(core+7), count=(parts+1)**2
  const edge=(k,a,b)=>{
    const t=k-parts*.5,u=clamp(t/core,-1,1),outer=t-u*core
    return u*(a+b*u*u)+outer*(61+17*Math.abs(outer))
  }
  const p=new Float32Array(count*3),c=new Uint8Array(count*3),idx=[]
  for(let j=0;j<=parts;j++)for(let i=0;i<=parts;i++){
    const k=i+j*(parts+1)
    const x=edge(i,758,840),z=edge(j,1152,456),y=height(x,z)
    p[k*3]=x
    p[k*3+1]=y
    p[k*3+2]=z
    const a=height(x+7,z)-height(x-7,z),b=height(x,z+7)-height(x,z-7)
    const slope=Math.sqrt(a*a+b*b+196)
    const sun=Math.max(0,(.55*a+.68*b+6.72)/slope)
    const snow=smooth(410,650,y)*smooth(.47,.8,14/slope)
    const forest=(1-smooth(320,485,y))*smooth(.65,.88,14/slope)
    const tint=(.47+.47*sun)*(.13+.42*snow-.056*forest)
    c[k*3]=235*tint
    c[k*3+1]=255*tint
    c[k*3+2]=251*tint
    if(i<parts&&j<parts)idx.push(k,k+parts+1,k+1,k+1,k+parts+1,k+parts+2)
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.BufferAttribute(p,3))
  geo.setAttribute('color',new THREE.BufferAttribute(c,3,true))
  geo.setIndex(idx)
  return geo
}

// Shared distant contours are sufficient through the moving water. This
// pass restores the dark toe of a cliff and its white stream at the bank.
function mirrorShore(bands) {
  const pos=[],col=[]
  const p=new THREE.Vector3(),n=new THREE.Vector3(),basis=new THREE.Matrix3()
  for(const {geo,index,matrix} of bands) {
    const {position,normal,chasm}=geo.attributes
    if(matrix)basis.getNormalMatrix(matrix)
    for(const i of index) {
      p.fromBufferAttribute(position,i)
      n.fromBufferAttribute(normal,i)
      if(matrix){p.applyMatrix4(matrix);n.applyNormalMatrix(basis)}
      pos.push(p.x,p.y,p.z)
      const sun=Math.max(0,-n.x*.55+n.y*.48-n.z*.68)
      const light=(.049+.119*sun)*chasm.getX(i)
      col.push(light*.91,light*.93,light)
    }
  }
  for(const f of cascades) {
    // Leave narrow breaks in the reflected cascade where the stream
    // forks above the pool. These are stationary, dimmer proxy ribbons.
    for(const [offset,w,velocity,bend,brightness] of [
      [-.35,.12,.87,-.11,.52],[-.09,.126,1.06,.06,.98],[.255,.2,.95,.12,.76]
    ]) {
      function vertex(u,t){
        const x=f.x+f.sign*(-4.71+(f.reach+4.71)*velocity*t)
        const z=f.z+f.width*(offset+w*u*(1.+.44*t*t)+bend*t*t)
        const k=brightness*(.67+.22*t+.15*Math.sin(8*t+u))
        pos.push(x,f.height*(1-t*t),z)
        col.push(.34*k,.43*k,.51*k)
      }
      for(let j=0;j<9;j++) {
        const a=j/9,b=(j+1)/9
        vertex(-1,a);vertex(1,a);vertex(-1,b)
        vertex(-1,b);vertex(1,a);vertex(1,b)
      }
    }
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3))
  return g
}

function mirrorArchitecture(group,material) {
  const p=[],c=[]
  const a=new THREE.Vector3(),b=new THREE.Vector3(),d=new THREE.Vector3()
  const u=new THREE.Vector3(),v=new THREE.Vector3()
  group.updateWorldMatrix(true,true)
  group.traverse(item=>{
    if(!item.isMesh||item.userData.lowDetail||item.isInstancedMesh||item.isSkinnedMesh||item.material.transparent)return
    const g=item.geometry
    const pos=g.getAttribute('position'),index=g.index
    if(!pos||pos.count<3)return
    if(!g.boundingSphere)g.computeBoundingSphere()
    if(g.boundingSphere.radius<2.5)return
    const count=index?index.count:pos.count
    const lantern=item.material.name==='Orrel / shine'
    const shade=/roof|iron|slate|wood|recess/i.test(item.material.name+' '+item.name)?.38:1
    for(let i=0;i<count;i+=3) {
      a.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(item.matrixWorld)
      b.fromBufferAttribute(pos,index?index.getX(i+1):i+1).applyMatrix4(item.matrixWorld)
      d.fromBufferAttribute(pos,index?index.getX(i+2):i+2).applyMatrix4(item.matrixWorld)
      if(Math.max(a.y,b.y,d.y)<0) continue
      u.subVectors(b,a).cross(v.subVectors(d,a))
      const area=u.lengthSq()
      if(area<(lantern ? .00001 : .74))continue
      const sun=Math.max(0,(-.55*u.x+.48*u.y-.68*u.z)/Math.sqrt(area))
      const k=(.064+.14*sun)*shade
      p.push(a.x,a.y,a.z,b.x,b.y,b.z,d.x,d.y,d.z)
      for(let j=0;j<3;j++){
        if(lantern)c.push(255,126,35)
        else c.push(251*k,237*k,215*k)
      }
    }
  })
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  geo.setAttribute('color',new THREE.Uint8BufferAttribute(c,3,true))
  const mesh=new THREE.Mesh(geo,material)
  mesh.frustumCulled=false
  mesh.name=group.name+' in the tarn'
  return mesh
}

function mirrorTrees(field,texture,fog) {
  // Capture coastal treelines only. A single plane per tree is sufficient
  // through the automatically filtered and rippled quarter-resolution pass.
  const entries=field.forest,records=[]
  for(let i=0;i<entries.length;i+=5) {
    const x=entries[i]/16,z=entries[i+1]/16
    if(Math.abs(x)>705||z>857||z<-1190)continue
    const h=field.bases[i/5]
    if(h>186)continue
    records.push(x,h,z,entries[i+2]/256)
  }
  const geo=new THREE.InstancedBufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute([-.21,0,0,.21,0,0,-.21,1,0,.21,1,0],3))
  geo.setAttribute('base',new THREE.InstancedBufferAttribute(new Float32Array(records),4))
  geo.setIndex([0,1,2,2,1,3])
  geo.instanceCount=records.length/4
  const mat=new THREE.ShaderMaterial({
    uniforms:{...fog,atlas:{value:texture}},
    vertexShader:`
      attribute vec4 base;
      varying vec2 coord;
      varying float d;
      void main(){
        vec2 view=normalize(cameraPosition.xz-base.xz+vec2(.001));
        vec2 p=base.xz+vec2(view.y,-view.x)*base.w*position.x;
        vec4 eye=viewMatrix*vec4(p.x,-base.y-position.y*base.w,p.y,1.);
        d=-eye.z;
        coord=vec2((position.x/.42+.5)/6.,(1.-position.y)*.7083333);
        gl_Position=projectionMatrix*eye;
        gl_Position.xy*=.79;
      }
    `,
    fragmentShader:`
      uniform sampler2D atlas;
      uniform vec3 air;
      uniform float density;
      varying vec2 coord;
      varying float d;
      void main(){
        vec4 branches=texture2D(atlas,coord);
        if(branches.a<.22)discard;
        vec3 tint=vec3(.026,.057,.046)*(.54+.71*branches.r);
        gl_FragColor=vec4(mix(air,tint,exp(-density*density*d*d)),1.);
      }
    `,side:THREE.DoubleSide
  })
  const mesh=new THREE.Mesh(geo,mat)
  mesh.frustumCulled=false
  return mesh
}

// Make a conservative line of wet rectangles from the same decoded height
// field as the land. Padding covers the coarsest local LOD and the crests.
// The old single box included large stretches of dry ground behind the keep.
export function waterFootprint(field){
  const {n,step,extent,values}=field.fields[0]
  const out=[],margin=18*step
  for(let row=0;row<n;row+=22){
    let west=n,east=-1
    for(let z=row;z<Math.min(row+22,n);z++)for(let x=0;x<n;x++){
      if(values[z*n+x]>.31)continue
      west=Math.min(west,x);east=Math.max(east,x)
    }
    if(west<=east)out.push(new THREE.Box3(
      new THREE.Vector3(west*step-extent-margin,-.65,row*step-extent-margin),
      new THREE.Vector3(east*step-extent+margin,.65,(row+22)*step-extent+margin)))
  }
  return out
}

export function lakeGrid(reach){
  const g=new THREE.PlaneGeometry(2304,2816,96,128)
  g.rotateX(-Math.PI/2)
  const a=new THREE.Vector3(),box=new THREE.Box3()
  const output=[],idx=g.index.array,p=g.attributes.position
  for(let i=0;i<idx.length;i+=6){
    box.makeEmpty()
    for(let j=0;j<6;j++)box.expandByPoint(a.fromBufferAttribute(p,idx[i+j]))
    if(reach.some(wet=>box.intersectsBox(wet)))output.push(...idx.subarray(i,i+6))
  }
  g.setIndex(output)
  return g
}

function makeMirror(ctx,field,texture,bands,reach) {
  const scene=new THREE.Scene()
  const renderer=ctx.renderer
  const target=new THREE.WebGLRenderTarget(480,270,{
    depthBuffer:true,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter
  })
  target.texture.name='Shadow water'
  const projection=new THREE.Matrix4()
  const mat=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{
      air:{value:ctx.scene.fog?.color??new THREE.Color(0x9da6b3)},
      density:{value:ctx.scene.fog?.density??.00052}
    },
    vertexShader:`
      attribute vec3 color;
      varying vec3 tint;
      varying vec2 altitude;
      void main(){
        vec4 q=viewMatrix*vec4(position.x,-position.y,position.z,1.);
        altitude=vec2(position.y,-q.z);
        tint=color;
        gl_Position=projectionMatrix*q;
        gl_Position.xy*=.79;
      }
    `,
    fragmentShader:`
      uniform vec3 air;
      uniform float density;
      varying vec3 tint;
      varying vec2 altitude;
      void main(){
        if(altitude.x<-.18)discard;
        float d=density*altitude.y;
        // Only the high, far ridge loses definition into the cloud layer.
        // Premultiplied coverage leaves tree, building and actor ink solid.
        float horizon=smoothstep(96.,729.,altitude.x)*smoothstep(420.,1320.,altitude.y);
        float coverage=(1.-.52*horizon)*(1.-smoothstep(1470.,3270.,altitude.y));
        gl_FragColor=vec4(mix(air,tint,exp(-d*d))*coverage,coverage);
      }
    `
  })
  const actors=mirrorActors(ctx,scene)
  const mirror=new THREE.Mesh(mirrorLandscape(field.height),mat)
  mirror.frustumCulled=false
  const trees=mirrorTrees(field,texture,mat.uniforms)
  const shore=new THREE.Mesh(mirrorShore(bands),mat)
  shore.frustumCulled=false
  scene.add(mirror,trees,shore)
  const frustum=new THREE.Frustum()
  const margin=new THREE.Matrix4().makeScale(.79,.79,1)
  const below=new THREE.Matrix4().makeScale(1,-1,1)
  const reflectedClip=new THREE.Matrix4(),landmarks=[]
  const inverse=new THREE.Matrix4()
  const lastEye=new THREE.Vector3(1e6,1e6,1e6)
  const lastTurn=new THREE.Quaternion()
  let hidden=false
  const previous=new THREE.Color()
  let count=0,materialized=false,quality=null,wasFlying=false,lastFov=0,lastAspect=0
  return {projection,target,
    get visible(){return !hidden},
    update(frame){
      if(!renderer?.isWebGLRenderer||frame.indoors>.93)return
      if(!materialized){
        ctx.scene.traverse(obj=>{
          if(!obj.userData.waterReflection)return
          const mesh=mirrorArchitecture(obj,mat)
          mesh.geometry.computeBoundingBox()
          landmarks.push(mesh)
          scene.add(mesh)
        })
        actors.setup()
        materialized=true
      }
      const high=frame.quality==='high'
      const cam=frame.camera
      const cut=lastEye.distanceToSquared(cam.position)>46*46||Math.abs(lastTurn.dot(cam.quaternion))<.993
      const flyby=frame.dragon&&frame.dragon.y<94&&frame.flight>.24
      const heir=frame.site==='priory'&&frame.mode==='walk'&&frame.player?.x>22.6&&frame.player.y<7.92
      const close=heir||flyby&&frame.dragon.y<31
      // The wave shader runs on every frame. The land in the mirror is
      // stationary, so reuse its projection while the rider looks ahead.
      // Always redraw to add or remove an approaching dragon.
      const still=!heir&&!flyby&&!wasFlying&&lastEye.distanceToSquared(cam.position)<.0001&&
        Math.abs(lastTurn.dot(cam.quaternion))>.99999996&&Math.abs(lastFov-cam.fov)<.016&&
        lastAspect===cam.aspect&&Math.abs(mat.uniforms.density.value-(ctx.scene.fog?.density??.00052))<.000002
      if(still&&quality===high&&!hidden)return
      const interval=close?(high?1:2):(high?2:4)
      if(quality===high&&!hidden&&!cut&&++count%interval!==0)return
      cam.updateMatrixWorld()
      inverse.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
      frustum.setFromProjectionMatrix(inverse)
      hidden=!reach.some(box=>frustum.intersectsBox(box))
      if(hidden)return
      reflectedClip.multiplyMatrices(margin,inverse).multiply(below)
      frustum.setFromProjectionMatrix(reflectedClip)
      for(const mesh of landmarks)mesh.visible=frustum.intersectsBox(mesh.geometry.boundingBox)
      actors.update(!!(heir||flyby),!!heir)
      lastEye.copy(cam.position)
      lastTurn.copy(cam.quaternion)
      wasFlying=!!(heir||flyby);lastFov=cam.fov;lastAspect=cam.aspect
      mat.uniforms.density.value=ctx.scene.fog?.density??.00052
      if(quality!==high)target.setSize(high?640:384,high?360:216)
      quality=high
      projection.copy(inverse)
      const old=renderer.getRenderTarget(), alpha=renderer.getClearAlpha()
      renderer.getClearColor(previous)
      renderer.setRenderTarget(target)
      renderer.setClearColor(0,0)
      if(!renderer.autoClear)renderer.clear()
      renderer.render(scene,cam)
      renderer.setRenderTarget(old)
      renderer.setClearColor(previous,alpha)
    },
    dispose(){
      actors.dispose()
      for(const obj of scene.children)obj.geometry.dispose()
      mat.dispose()
      trees.material.dispose()
      target.dispose()
    }
  }
}

const waterVertex=/* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
uniform float uTime;
uniform mat4 uReflection;
varying vec3 vPosition;
varying vec4 vMirror;
void main(){
  vec3 p=(modelMatrix*vec4(position,1.)).xyz;
  vMirror=uReflection*vec4(p,1.);
  vMirror.xy*=.79;
  p.y+=.056*sin(.091*p.x+.24*p.z+uTime*1.17)+.04*sin(.32*p.x-.16*p.z+uTime*1.59);
  vPosition=p;
  vec4 mvPosition=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`

const waterFragment=/* glsl */`
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uMirror;
uniform sampler2D uHorizon;
uniform float uSkyMix;
uniform vec3 uDragon;
uniform vec4 uWash;
uniform vec3 uStep[4];
uniform vec3 uPlunge[3];
uniform sampler2D uWind;
uniform sampler2D uWaves;
uniform sampler2D uDepth;
uniform sampler2D uAtlas;
uniform float uTime;
uniform float uRain;
varying vec3 vPosition;
varying vec4 vMirror;

// Return foam coverage and ambient occlusion of the plinth. Both flows
// also disturb the reflected image through the shared surface normal.
vec2 cutwaters(vec2 uv,vec2 dxWater,vec2 dyWater,vec4 broad,vec4 riffle,vec4 wave,
               vec2 chop,vec2 returnWave,vec2 eddy,vec2 ruffle,inout vec2 slope){
  float frothing=0.;
  float shelter=0.;
  // Northward flow parts at the hexagonal noses. The plinth sits at
  // ±76 m and each pair of noses is centred at ±9 m along the current.
  float side=abs(abs(uv.x)-76.);
  if(side<28.&&uv.y>-61.&&uv.y<36.){
    float keel=max(side-9.18,(abs(uv.y)-21.72+.693*side)*.822);
    float wall=max(max(side-10.58,abs(uv.y)-9.98),(side+abs(uv.y)-18.25)*.7071);
    float gap=max(.0,min(keel,wall));
    float aft=max(.0,-uv.y-13.);
    float eddyPhase=aft*.63-uTime*2.06+uv.x*.34;
    float wake=side-8.94-.051*aft-1.06*sin(eddyPhase*.52)-2.2*(broad.b-.5);
    float lee=(1.-smoothstep(.0,4.4+.149*aft,abs(wake)))*
              smoothstep(0.,7.,aft)*(1.-smoothstep(12.,43.,aft));
    vec2 current=vec2(uv.x+.42*sin(eddyPhase)*lee,uv.y+uTime*1.83);
    vec4 shear=textureGrad(uWind,current*vec2(.127,.059)+.14*riffle.xz,
                          dxWater*vec2(.127,.059),dyWater*vec2(.127,.059));
    float roil=.49*shear.r+.28*wave.g+.29*eddy.y+.22*returnWave.x;
    float rim=gap+.97*(riffle.y-.5)+.57*chop.x+.6*(shear.b-.5);
    float encounter=1.-smoothstep(.04,1.68+.56*shear.b,rim);
    float spill=(1.-smoothstep(.0,6.8,rim))+.81*lee;
    float breakers=sin(2.81*rim-3.04*uTime+2.63*shear.a+.51*uv.y+4.82*riffle.g);
    float spray=smoothstep(.34,.68,roil+.048*breakers+.074*shear.g);
    frothing=.49*encounter*smoothstep(.25,.61,roil+.18*wave.a)+.39*spill*spray;
    slope+=spill*(eddy*.21+ruffle*.18+vec2(.019,.03)*breakers);
    shelter=.53*(1.-smoothstep(.05,3.8,gap))+.15*spill;
  }
  return vec2(frothing,shelter);
}

float plunge(vec2 uv,vec2 dxWater,vec2 dyWater,vec4 broad,vec4 riffle,vec4 wave,
             vec2 chop,vec2 eddy,vec2 ruffle,inout vec2 slope){
  for(int i=0;i<3;i++){
    vec2 oval=(uv-uPlunge[i].xy)/vec2(6.3+.175*uPlunge[i].z,.71*uPlunge[i].z);
    if(dot(oval,oval)>22.)continue;
    // Bubbles travel outwards from impact. The coarse disturbance in
    // radius breaks concentric rings even as the finer ripples mip away.
    float radius=length(oval+.85*(broad.rg-.5));
    vec2 run=vec2(.081*uv.x+.049*uv.y+.25*riffle.r,.53*radius-.147*uTime);
    vec4 spray=textureGrad(uWind,run,.08*dxWater,.08*dyWater);
    float r=radius+.35*(riffle.x-.4)+.31*(spray.b-.5)+.27*(wave.b-.5);
    float pulse=sin(11.7*radius-4.37*uTime+5.6*riffle.y+4.4*spray.r+1.63*chop.x);
    float churn=.3*riffle.g+.21*wave.g+.18*wave.a+.32*spray.r+.19*eddy.x+.024*pulse;
    float core=(1.-smoothstep(.31,1.74,r))*(.62+.28*wave.b);
    float bubbles=(1.-smoothstep(.55,2.85,r))*smoothstep(.43,.68,churn);
    float arcs=(1.-smoothstep(.99,3.54,r))*smoothstep(.26,.85,pulse)*smoothstep(.39,.62,churn);
    float agitation=1.-smoothstep(.54,3.7,r);
    slope+=agitation*(eddy*.26+ruffle*.16+oval*(.024*pulse));
    return min(core+.38*bubbles+.067*arcs,.91);
  }
  return 0.;
}

void main(){
  #include <logdepthbuf_fragment>
  vec3 V=normalize(cameraPosition-vPosition);
  float dist=length(cameraPosition-vPosition);
  vec2 uv=vPosition.xz;
  vec2 flow=vec2(.015,.0047)*uTime;
  vec2 drift=texture2D(uWind,uv*vec2(.00079,.00114)+flow*.05).xy;
  vec4 broad=texture2D(uWind,(uv+drift*51.)*vec2(.0071,.0114)+flow*.21);
  vec4 riffle=texture2D(uWind,mat2(.82,.572,-.572,.82)*uv*vec2(.019,.058)+flow+broad.xy*.09+drift*.65);
  vec4 wave=texture2D(uWind,mat2(.47,.88,-.88,.47)*uv*vec2(.057,.132)-flow*.65+riffle.zw*.11+drift*.46);
  vec2 wind=vec2(.97,.42);
  vec2 chop=texture2D(uWaves,(uv+1.93*drift)/79.+flow*.74).xy-.5;
  vec2 returnWave=texture2D(uWaves,(uv+1.31*broad.xy)/42.-flow*wind).zw-.5;
  vec2 eddy=texture2D(uWaves,(uv+.32*riffle.xz)/12.07+flow.yx*1.24).xy-.5;
  vec2 ruffle=texture2D(uWaves,(uv+.041*wave.zw)/3.62-flow.yx*3.36).zw-.5;
  vec2 slope=chop*.087+returnWave*.076+eddy*.068+ruffle*.058;
  slope+=vec2(.0051,.0132)*cos(.091*uv.x+.24*uv.y+uTime*1.17)
        +vec2(.0128,-.0064)*cos(.32*uv.x-.16*uv.y+uTime*1.59);
  slope*=(.69+.44*uRain)*(.72+.61*drift.y);
  // The 1,025 samples in the basin span 1,024 intervals of three metres.
  // Sample the centres at the banks where half a texel is noticeable.
  vec2 xy=uv/3072.+.5;
  vec2 bed=texture2D(uDepth,uv/3075.+.5).rg;
  float waterDepth=bed.r*48.-15.;
  float shoal=smoothstep(.03,.89,bed.g);
  float shade=texture2D(uAtlas,xy).b;
  float shallows=1.-smoothstep(.34,9.6,waterDepth);
  float swashDepth=waterDepth+vPosition.y+.29*chop.x+.21*returnWave.y;
  float grazing=smoothstep(.018,.208,V.y);
  vec2 dxWater=dFdx(uv),dyWater=dFdy(uv);
  vec2 pier=cutwaters(uv,dxWater,dyWater,broad,riffle,wave,chop,returnWave,eddy,ruffle,slope);
  float shelter=max(pier.y,.83*shoal);
  // The high side of the stone disturbs the reflected sky and catches
  // a broken fringe of white water as each swell reaches the bank.
  slope+=shoal*(.164*eddy+.124*ruffle);
  float pool=plunge(uv,dxWater,dyWater,broad,riffle,wave,chop,eddy,ruffle,slope);
  // A pair of wingtip vortices draws a brief, broken wake in the
  // existing chop, only when a low pass can disturb the surface.
  float pressure=0.;
  if(uWash.z>.001){
    vec2 rel=uv-uDragon.xz;
    float behind=dot(rel,uWash.xy);
    float across=dot(rel,vec2(-uWash.y,uWash.x))-.004*uWash.w*behind*behind;
    float ridge=abs(across)-6.47-.14*behind+(riffle.x-.5)*2.;
    float fold=sin(ridge*7.7+uTime*7.-.82*behind+5.*broad.g);
    pressure=uWash.z*smoothstep(.6,8.,behind)*(1.-smoothstep(14.,49.,behind));
    pressure*=1.-smoothstep(.03,2.2+.038*max(behind,0.),abs(ridge));
    slope+=pressure*(fold*.084*sign(across)*vec2(-uWash.y,uWash.x)+eddy*.18);
  }
  // In the sheltered bay, a boot breaks the reflected arches with a
  // short dispersing wave train. Reuse the water pass and four impulses.
  float crest=0.;
  float tiles=0.;
  if(dist<21.&&abs(uv.x-28.5)<6.&&abs(uv.y+743.)<7.){
    vec2 floorEdge=vec2(3.386,3.716)-abs(uv-vec2(28.14,-743.89))+.046*ruffle;
    tiles=smoothstep(.0,.38,min(floorEdge.x,floorEdge.y))*(1.-smoothstep(11.,19.,dist));
    slope*=1.-.43*tiles;
    for(int i=0;i<4;i++){
      vec2 q=uv-uStep[i].xy;
      float age=uTime-uStep[i].z;
      if(age>=0.&&age<1.63){
        float r=length(q);
        float x=r-.124-age*1.26+.029*ruffle.y;
        float train=max(0.,1.-abs(x+.043)/(.228+.154*age));
        float height=train*train*(1.-smoothstep(.033,1.59,age));
        slope+=q/max(.045,r)*(.18*cos(32.*x)+.088*sin(42.*x))*height;
        crest+=height*smoothstep(.01,.99,sin(30.*x))*(.77+.46*eddy.y);
      }
    }
  }
  vec3 N=normalize(vec3(slope.x,1.,slope.y));
  vec3 R=reflect(-V,N);
  vec3 sun=normalize(vec3(-.55,.48,-.68));
  float highlight=pow(max(0.,dot(R,sun)),717.);
  vec3 sky=mix(vec3(.46,.53,.63),vec3(.18,.25,.36),smoothstep(0.,.84,R.y));
  float weather=texture2D(uWind,R.xz/(.37+abs(R.y))*.25+flow*.04).r;
  sky*=.69+.48*weather;
  vec2 angular=vec2(atan(R.z,R.x)/6.2831853+.962855+uTime*.000023,clamp(.5+asin(clamp(R.y,-1.,1.))/3.141593,.504,1.));
  vec2 dx=dFdx(angular),dy=dFdy(angular);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  vec3 overcast=textureGrad(uHorizon,angular,dx,dy).rgb;
  sky=mix(sky,overcast*mix(vec3(1.34,1.4,1.56),vec3(.50,.63,.8),smoothstep(.0,.92,R.y)),uSkyMix*.68);
  sky+=vec3(.37,.227,.104)*pow(max(dot(R,sun),0.),9.);
  vec2 windView=normalize(vec2(V.x,V.z)+.001);
  vec2 screenSlope=vec2(dot(slope,vec2(windView.y,-windView.x)),dot(slope,windView));
  // At a grazing angle the vertical distortion can otherwise reach sky
  // above the mirrored bank. Preserve ripples in the horizontal direction.
  vec2 projected=vMirror.xy/vMirror.w*.5+.5;
  vec2 distortion=screenSlope*vec2(.208,.402)*vec2(.72+.28*grazing,.14+.86*grazing);
  distortion*=1.-.39*shallows;
  vec2 mirrorUV=projected+distortion;
  // Integrate a broader cone over wind-roughened water. Keep the live
  // model sharp near the physical intersection of its reflected ray.
  vec2 reflected=mix(cameraPosition.xz,uDragon.xz,cameraPosition.y/max(.01,cameraPosition.y+uDragon.y));
  float actor=(1.-smoothstep(9.,19.,length(uv-reflected)))*(1.-smoothstep(73.,94.,uDragon.y));
  float widthFactor=smoothstep(300.,628.,float(textureSize(uMirror,0).x));
  float spread=(.39+.58*widthFactor+.49*grazing+.52*uRain-.41*shallows+.36*wave.r)*(1.-actor);
  vec4 mirrored=textureLod(uMirror,mirrorUV,spread);
  float boundary=min(min(mirrorUV.x,1.-mirrorUV.x),min(mirrorUV.y,1.-mirrorUV.y));
  float visible=smoothstep(-.01,.034,boundary)*step(0.,vMirror.w);
  // Partial mirror coverage next to the bank sees the shaded underside
  // of the trees and talus. A white sky here makes a false strip of surf.
  float openness=grazing*(1.-.86*shallows);
  vec3 lowSky=mix(vec3(.051,.075,.083)*(.67+.51*shade),sky,openness);
  float copper=max(0.,mirrored.r-mirrored.b)*(1.-actor);
  vec3 environment=mix(lowSky,mirrored.rgb+(1.-mirrored.a)*lowSky,visible);
  environment+=vec3(2.3,.98,.22)*copper*visible;
  environment=mix(environment,vec3(.235,.314,.392),.19+.12*weather);
  float fresnel=.117+.83*pow(1.-clamp(dot(N,V),0.,1.),3.07);
  // Water selectively absorbs the warm light reflected from silt. The
  // bed stays put while the passing waves shift its image and light.
  float bottom=exp(-.42*max(.0,swashDepth)/(.67+.33*V.y));
  vec3 tint=mix(vec3(.011,.043,.059),vec3(.027,.084,.085),shallows);
  if(shallows>.01){
    vec2 refracted=uv+1.54*shallows*slope*min(8.,max(0.,swashDepth));
    vec4 gravel=textureGrad(uWind,refracted*.085,dxWater*.085,dyWater*.085);
    float grain=.57*gravel.r+.26*gravel.b+.17*gravel.a;
    vec3 silt=mix(vec3(.02,.04,.042),vec3(.151,.154,.118),smoothstep(.31,.62,grain));
    float light=1.-smoothstep(.0,.075,abs(chop.y+returnWave.x+.63*eddy.x));
    tint+=bottom*(silt+.076*shade*light);
  }
  tint*=(.62+.38*shade)*(.82+.35*broad.r);
  tint*=1.-.61*shelter;
  fresnel*=1.-.23*shallows*(1.-mirrored.a);
  vec3 water=mix(tint,environment*vec3(.73,.85,.92),fresnel);
  water+=highlight*vec3(2.41,1.92,1.26)*shade*(1.-mirrored.a*.87);
  water*=(.76+.24*shade)*(1.-.32*shelter);
  vec2 beneath=(uv-uDragon.xz+sun.xz*uDragon.y/sun.y)/vec2(8.,5.);
  float shadow=(1.-smoothstep(.14,1.17,dot(beneath,beneath)))*(1.-smoothstep(2.,42.,uDragon.y));
  water*=1.-.37*shadow;
  water+=vec3(.145,.171,.169)*crest;
  water+=vec3(.12,.16,.19)*pressure*smoothstep(.35,.93,wave.g);
  float swash=1.-smoothstep(.04,1.1,abs(swashDepth-.14-.57*riffle.r));
  float lace=smoothstep(.43,.78,wave.a*.46+riffle.g*.37+.27*(returnWave.x+.4))*swash;
  float unrest=sin(8.2*bed.g+uTime*2.7+riffle.g*4.71+eddy.x);
  float spume=shoal*smoothstep(.46,.83,.42*wave.r+.32*wave.b+.42*ruffle.y+.23*riffle.g+.082*unrest);
  float froth=(.34*lace+pier.x+.51*spume)*(1.-smoothstep(186.,337.,dist));
  water=mix(water,vec3(.37,.47,.49)*(.63+.47*shade),min(.87,froth));
  water=mix(water,vec3(.49,.60,.66)*(.74+.33*riffle.r),pool);
  // The flooded floor is real flagstone, visible through ankle-deep
  // water. Keep the deep lake opaque and write depth as in the main pass.
  float transmission=tiles*(1.-fresnel)*smoothstep(.0,.77,V.y)*.634;
  gl_FragColor=vec4(water,1.-transmission);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

export function makeLake(ctx,field,root,atlas,weather,branches,bands=[],strand=[]) {
  const {values,n}=field.fields[0]
  const data=lakeBed(values,n,strand)
  const depth=new THREE.DataTexture(data,n,n,THREE.RGFormat)
  depth.minFilter=depth.magFilter=THREE.LinearFilter
  depth.needsUpdate=true
  const waves=new THREE.TextureLoader(ctx.loading).load('/assets/textures/terrain/ripples.png')
  waves.name='Wind-wave spectra'
  waves.wrapS=waves.wrapT=THREE.RepeatWrapping
  waves.flipY=false
  const reach=waterFootprint(field)
  const mirror=makeMirror(ctx,field,branches,bands,reach)
  const horizon=ctx.passes?.domeMat?.uniforms?.horizon?.value
  const footsteps=Array.from({length:4},()=>new THREE.Vector3(0,0,-10))
  let lastStep=-1,ring=0,wet=false
  const mat=new THREE.ShaderMaterial({
    name:'The Drowned Mere',
    uniforms:{
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime:{value:0},uRain:{value:0},uDepth:{value:depth},uWind:{value:weather},uWaves:{value:waves},
      uStep:{value:footsteps},
      uPlunge:{value:cascades.map(f=>new THREE.Vector3(f.x+f.sign*f.reach,f.z,f.width))},
      uHorizon:{value:horizon??weather},uSkyMix:{value:horizon?1:0},uDragon:{value:new THREE.Vector3(0,220,613)},uWash:{value:new THREE.Vector4()},
      uMirror:{value:mirror.target.texture},uReflection:{value:mirror.projection},uAtlas:{value:atlas}
    },
    vertexShader:waterVertex,fragmentShader:waterFragment,fog:true,
    blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor
  })
  const geometry=lakeGrid(reach)
  const mesh=new THREE.Mesh(geometry,mat)
  mesh.name='The Drowned Mere'
  root.add(mesh)
  return {
    update(frame) {
      mat.uniforms.uTime.value=frame.time
      const p=frame.player,step=Math.floor((frame.gait||0)*2)
      const bay=frame.site==='priory'&&p&&p.x>16&&p.y<11&&frame.mode!=='flying'
      mesh.renderOrder=bay?1:0
      mat.blending=bay?THREE.CustomBlending:THREE.NormalBlending
      const wading=frame.site==='priory'&&frame.mode==='walk'&&p?.y<.08&&p.x>24
      if(wading&&((frame.walk>.07&&step!==lastStep)||!wet)){
        const yaw=frame.actorYaw||0,s=Math.sin(yaw),c=Math.cos(yaw)
        const x=step%2?.124:-.124,z=frame.walk>.07?-.269:0
        footsteps[ring].set(p.x+c*x+s*z,p.z-s*x+c*z,frame.time)
        ring=(ring+1)%4
      }
      wet=wading;lastStep=step
      if(frame.dragon)mat.uniforms.uDragon.value.copy(frame.dragon)
      const yaw=frame.yaw||0
      const wake=frame.dragon&&frame.flight>.15?smooth(12,35,frame.speed||0)*(1-smooth(5.5,18,frame.dragon.y)):0
      mat.uniforms.uWash.value.set(Math.sin(yaw),Math.cos(yaw),wake,frame.bank||0)
      mat.uniforms.uRain.value=frame.weather??.35
      mirror.update(frame)
      mesh.visible=mirror.visible
    },
    dispose(){ mirror.dispose();depth.dispose();waves.dispose() }
  }
}
