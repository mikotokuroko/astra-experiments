import * as T from 'three'
import {keratin,hornGrain} from './keratin.js'

// All albedo variation is painted into vertex colours or generated using
// blender/scripts/sable_surfaces.py. Meshes can be exported without a DOM.
export function palette({loading,renderer}={}) {
  const loader=typeof document!=='undefined'?new T.TextureLoader(loading):null
  const cache=new Map()
  function tex(name,albedo=false){
    if(!loader)return null
    if(!cache.has(name)){
      const texture=loader.load('/assets/textures/sable-'+name+'.jpg')
      texture.name=name
      texture.wrapS=texture.wrapT=T.RepeatWrapping
      texture.anisotropy=Math.min(8,renderer?.capabilities.getMaxAnisotropy()??4)
      if(albedo)texture.colorSpace=T.SRGBColorSpace
      cache.set(name,texture)
    }
    return cache.get(name)
  }
  function paint(name,tile,roughness,metalness=0,relief=.7,extra={}) {
    const m=new T.MeshStandardMaterial({
      name, vertexColors:true, roughness, metalness,
      ...(tile?{map:tex(tile,true),normalMap:tex(tile+'-n'),roughnessMap:tex(tile+'-r'),
        normalScale:new T.Vector2(relief,relief)}:{}), ...extra
    })
    if(tile)m.userData.sableSurface=tile
    return m
  }
  const both={side:T.DoubleSide}
  const materials={
    skin:paint('Sable • charcoal scutes','scutes',.9,.095,.57),
    plates:paint('Sable • raised armour','guard',.90,.086,.72,both),
    horn:paint('Sable • fluted keratin','horn',.94,.045,.54),
    hide:paint('Sable • worn saddle','hide',.82,.015,.61,both),
    velvet:paint('Orrel • oxblood broadcloth','hide',1.09,0,.46,both),
    membrane:paint('Sable • patagium','patagium',1.06,.013,.45,both),
    iris:paint('Sable • amber iris',null,.28,0,1,both),
    complexion:paint('Orrel • portrait',null,.67,0,1,both),
    wet:paint('Sable • cornea and gums',null,.26,0,.4,both),
    gold:paint('Orrel • timeworn gilt','horn',.67,.57,.38,both),
    orbit:paint('Sable • orbital shadow',null,.84,.12,1,both),
    seal:paint('Orrel • lost ninth',null,.45,.5,.5,{emissive:0xffad49,emissiveIntensity:.63,side:T.DoubleSide}),
  }
  // Compensate for the average reflectance of the detail tiles so deep
  // slate and oxblood remain legible in the shadow of the arch.
  materials.skin.color.setScalar(1.32)
  materials.plates.color.setScalar(1.33)
  materials.horn.color.setScalar(1.16)
  materials.velvet.color.setScalar(1.29)
  materials.hide.color.setScalar(1.24)
  materials.membrane.color.setScalar(1.18)
  // A wide, cool break in the cloud cover reflects across raised scales
  // and velvet nap. Use the perturbed normal so the sheen follows each
  // scale, and close the reflected sky below the terrestrial horizon.
  function skylight(material,amount){
    material.onBeforeCompile=shader=>{
      // Keep reflected sky off the buried roots of scutes and deep folds.
      const hasFolds=material===materials.plates||material===materials.skin
      if(hasFolds){
        shader.vertexShader=`
          varying float insetShade;
          attribute float inset;
        `+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          insetShade=inset;
        `)
        shader.fragmentShader='varying float insetShade;\n'+shader.fragmentShader
      }
      if(material===materials.plates)keratin(shader)
      if(material===materials.horn)hornGrain(shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 sight=normalize(vViewPosition);
        vec3 skyPatch=mat3(viewMatrix)*normalize(vec3(.37,.85,-.59));
        vec3 ray=reflect(-sight,normal);
        float openSky=smoothstep(-.06,.44,dot(ray,mat3(viewMatrix)[1]));
        float glancing=1.-max(0.,dot(normal,sight));
        float lobe=pow(max(dot(ray,skyPatch),0.),4.);
        float fresnel=.052+.71*pow(glancing,2.7);
        float slope=clamp(dot(normal,skyPatch)*.72+.4,0.,1.);
        float broad=.31+.83*lobe+.56*slope;
        vec3 cold=vec3(.324,.477,.712);
        float glint=(.21+.79*openSky)*broad*fresnel;
        ${hasFolds?`glint*=1.-.98*insetShade;
        outgoingLight*=1.-.54*insetShade;`:``}
        outgoingLight+=${amount.toFixed(3)}*(cold*glint+diffuseColor.rgb*vec3(.08,.112,.159)*slope);
        #include <opaque_fragment>
      `)
    }
    material.customProgramCacheKey=()=> 'Sable sky '+amount
  }
  skylight(materials.plates,.67)
  skylight(materials.skin,.49)
  skylight(materials.horn,.61)
  skylight(materials.hide,.19)
  skylight(materials.velvet,.163)
  // Pigment strands sit behind a continuous wet surface. Break the sky
  // reflection along a rough horizon and slide it over the eye as the gaze
  // changes. These instructions only run on visible corneal fragments.
  materials.iris.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 eyeP;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      eyeP=uv*2.-1.;
    `)
    shader.fragmentShader='varying vec2 eyeP;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float depth=length(eyeP);
      float az=atan(eyeP.y*.78,eyeP.x+1e-5);
      az+=.014*sin(33.*az-12.*depth)+.009*sin(24.*depth+15.*az);
      float fibre=az*104.+2.*sin(22.*az+6.*depth)+sin(38.*az-depth*4.);
      float pigment=sin(fibre)+.62*sin(2.57*fibre+11.*depth);
      float detail=1.-smoothstep(.45,2.2,fwidth(fibre));
      outgoingLight-=.54*reflectedLight.directSpecular+.70*reflectedLight.indirectSpecular;
      outgoingLight+=.14*diffuseColor.rgb;
      outgoingLight*=1.+.29*pigment*detail*smoothstep(.015,.18,diffuseColor.r);
      vec3 reflected=reflect(-normalize(vViewPosition),normal);
      vec2 sky=.77*eyeP+.23*reflected.xy;
      float sheen=smoothstep(.01,.44,sky.y)*(1.-smoothstep(.51,.92,depth));
      outgoingLight+=vec3(.032,.047,.069)*sheen;
      vec2 q=sky-vec2(-.145,.269);
      q.y+=.22*q.x+1.2*q.x*q.x+.006*sin(56.*q.x);
      q.y*=.76+smoothstep(-.043,.089,q.x);
      float halo=exp(-dot(q*vec2(42.,162.),q));
      float gleam=1.-smoothstep(.42,1.16,length(q*vec2(9.6,22.)));
      outgoingLight+=vec3(.86,.95,1.)*(1.06*gleam+.113*halo);
      #include <opaque_fragment>
    `)
  }
  // Back-lit flight skin has a soft amber transmission at its thin edges.
  // Preserve the standard shader's shadowing, tone mapping and fog chunks.
  materials.membrane.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 sunInView = normalize(mat3(viewMatrix) * vec3(-.55,.48,-.68));
      float sunBehind = smoothstep(-.1,.93,-dot(normal,sunInView));
      float thinSkin = smoothstep(.042,.39,diffuseColor.r);
      outgoingLight += vec3(.29,.112,.060) * (thinSkin*.83+.046) * sunBehind;
      #include <opaque_fragment>
    `)
  }
  return materials
}
export function releasePalette(materials) {
  const textures=new Set()
  for(const m of Object.values(materials)){
    for(const key of ['map','normalMap','roughnessMap'])if(m[key])textures.add(m[key])
    m.dispose()
  }
  for(const texture of textures)texture.dispose()
}
