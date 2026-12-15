import * as T from 'three'
import {mirrorActors} from '../../rendering/reflection.js'

// A second view restricted to the shallow pools on the landing stones.
// Reuse the silhouette LOD, the leaded window atlas and live skin palettes.
// The overscan lets the scene be reprojected between samples while turning.
const margin=.88, level=220
const colours={
  stone:0x7b746e,darkStone:0x514d4c,ashlar:0x999189,roof:0x3d434b,
  verdigris:0x354e4a,iron:0x27272c,brass:0x815737,light:0xffffff,
  window:0xffffff,wood:0x5b3926,letter:0xa69982
}

function addCourtyard(scene,root,panes){
  const mats=new Map()
  for(const group of root.children){
    // These meshes are in the same coordinate frame as the slabs.
    if(!/^(Rookglass • distant|Mooring iron|The sealed letter)/.test(group.name))continue
    for(const source of group.children){
      const key=source.material.name.split(' / ')[1]
      if(!Object.hasOwn(colours,key))continue
      if(!mats.has(key)){
        const material=new T.ShaderMaterial({
          vertexColors:true,side:T.DoubleSide,
          uniforms:{
            tint:{value:new T.Color(colours[key])},
            kind:{value:key==='window'?2:key==='light'?1:0},
            panes:{value:panes},spread:{value:margin}
          },
          vertexShader:`
            varying vec3 pigment;
            varying vec2 coords;
            varying float elevation;
            uniform vec3 tint;
            uniform float spread;
            uniform int kind;
            void main(){
              vec3 sun=normalize(vec3(-.55,.48,-.68));
              float lit=.18+.19*max(dot(normal,sun),0.)+.08*normal.y;
              pigment=tint*color*(kind==0?lit:kind==1?2.7:1.);
              coords=uv;
              elevation=position.y;
              vec3 mirrored=vec3(position.x,220.-position.y,620.+position.z);
              gl_Position=projectionMatrix*viewMatrix*vec4(mirrored,1.);
              gl_Position.xy*=spread;
            }`,
          fragmentShader:`
            varying vec3 pigment;
            varying vec2 coords;
            varying float elevation;
            uniform int kind;
            uniform sampler2D panes;
            void main(){
              if(elevation<.006)discard;
              vec3 light=pigment;
              if(kind==2)light*=texture2D(panes,coords).rgb;
              gl_FragColor=vec4(light,1.);
            }`
        })
        mats.set(key,material)
      }
      const mesh=new T.Mesh(source.geometry,mats.get(key))
      mesh.frustumCulled=false
      scene.add(mesh)
    }
  }
  return ()=>{for(const mat of mats.values())mat.dispose()}
}

export function courtyardRain(ctx,root,panes){
  const renderer=ctx.renderer
  if(!renderer?.isWebGLRenderer)return null
  const texture=new T.WebGLRenderTarget(448,280,{
    type:ctx.main?.texture?.type??T.UnsignedByteType,depthBuffer:true,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
  })
  texture.texture.name='The wet terrace'
  const scene=new T.Scene(),projection=new T.Matrix4()
  const release=addCourtyard(scene,root,panes)
  const actors=mirrorActors(ctx,scene,level,margin)
  const oldColor=new T.Color(),prevEye=new T.Vector3(),prevQ=new T.Quaternion()
  const span=new T.Vector2(68,866)
  const uniforms={
    rkShadowSize:{value:span},
    rkMirror:{value:texture.texture},rkProject:{value:projection},rkMargin:{value:margin},rkReach:{value:0}
  }
  let started=false,lastTime=-1,lastAspect=0,lastFov=0,high=false
  function update(f){
    const cam=f.camera||ctx.camera,p=cam.position
    const sun=ctx.sun?.shadow?.camera
    if(sun)span.set(sun.right-sun.left,sun.far-sun.near)
    const d=Math.max(Math.abs(p.x),Math.abs(p.z-620),Math.abs(p.y-level)*1.41)
    const reach=1-T.MathUtils.smoothstep(d,35,61)
    uniforms.rkReach.value=reach
    if(!reach||p.y<=level){uniforms.rkReach.value=0;return}
    if(!started){actors.setup();started=true}
    const full=f.quality==='high'
    const motion=p.distanceToSquared(prevEye),rotation=Math.abs(prevQ.dot(cam.quaternion))
    const still=motion<.00002&&rotation>.9999999
    const rate=still?(full?15:10):(full?36:23)
    if(full===high&&!f.snap&&lastAspect===cam.aspect&&Math.abs(cam.fov-lastFov)<1.2&&
      Math.abs(f.time-lastTime)<.98/rate&&motion<.48&&rotation>.99952)return
    texture.setSize(full?512:320,full?320:200)
    high=full
    actors.update(f.dragon&&Math.abs(f.dragon.z-620)<62&&f.dragon.y>211)
    prevEye.copy(p);prevQ.copy(cam.quaternion);lastTime=f.time;lastFov=cam.fov;lastAspect=cam.aspect
    cam.updateMatrixWorld()
    projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    const prior=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.getClearColor(oldColor)
    renderer.setRenderTarget(texture);renderer.setClearColor(0,0)
    if(!renderer.autoClear)renderer.clear()
    renderer.render(scene,cam)
    renderer.setRenderTarget(prior);renderer.setClearColor(oldColor,alpha)
  }
  return {update,uniforms,dispose(){actors.dispose();release();texture.dispose()}}
}
