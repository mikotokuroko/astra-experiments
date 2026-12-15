import * as THREE from 'three'
import { weathering } from './weathering.js'
import { elevation } from './morph.js'

export function makeWeatherMap(loader) {
  const map=new THREE.TextureLoader(loader).load('/assets/textures/terrain/squalls.png')
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.flipY=false
  map.name='Mountain squalls'
  return map
}

const surfacePars=/* glsl */`
${weathering}
varying vec3 tbGround;
varying vec3 tbGradient;
uniform sampler2D tbStone;
uniform sampler2D tbFracture;
uniform sampler2D tbMoss;
uniform sampler2D tbLichen;
uniform sampler2D tbAtlas;
uniform sampler2D tbWind;
uniform sampler2D tbSlabs;
uniform float tbTime;
uniform float tbWeather;
vec3 tbRockSample(vec3 p,vec3 weights){
  return texture2D(tbStone,vec2(-p.z,p.y)).rgb*weights.x
       + texture2D(tbStone,vec2(p.x,-p.z)).rgb*weights.y
       + texture2D(tbStone,p.xy).rgb*weights.z;
}
vec3 tbRockNormal(vec3 p,vec3 weights){
  vec2 nx=texture2D(tbFracture,vec2(-p.z,p.y)).xy*2.-1.;
  vec2 ny=texture2D(tbFracture,vec2(p.x,-p.z)).xy*2.-1.;
  vec2 nz=texture2D(tbFracture,p.xy).xy*2.-1.;
  return vec3(0.,nx.y,-nx.x)*weights.x+vec3(ny.x,0.,-ny.y)*weights.y+vec3(nz,0.)*weights.z;
}
`

const colour=/* glsl */`
vec3 p=tbGround;
vec2 basin=p.xz/3072.+.5;
float region=1.-smoothstep(1410.,1534.,max(abs(p.x),abs(p.z)));
vec4 varyingStone=texture2D(tbWind,p.xz/418.+p.y*.0005);
vec4 ridge=texture2D(tbWind,(p.xz+.51*p.yy)/96.);
vec3 macro=normalize(tbGradient);
float eroded=1.-smoothstep(.49,.83,macro.y);
vec2 bank=basin+eroded*((varyingStone.gr-.5)*.0017+(ridge.gb-.5)*.0026);
vec4 data=texture2D(tbAtlas,bank);
vec2 encoded=data.xy*2.-1.;
vec3 shape=normalize(vec3(encoded.x,max(.012,1.-abs(encoded.x)-abs(encoded.y)),encoded.y));
vec3 N=normalize(mix(macro,shape,.88*region));
vec3 weights=pow(abs(N),vec3(4.));
weights/=max(.0001,dot(weights,vec3(1.)));
vec3 striated=vec3(p.x,p.y+.17*p.x-.09*p.z+4.2*(varyingStone.y-.5),p.z);
vec3 vein=tbRockSample(striated/53.,weights);
vec3 boulder=tbRockSample(striated/10.2+(vein-.15)*.43,weights);
vec3 colouration=mix(vec3(.73,.79,.84),vec3(1.08,.95,.80),smoothstep(.21,.76,varyingStone.r));
vec3 crust=mix(boulder,vein,.51)*colouration;
// Strata follow the same tilted bedding across the long mountain walls.
// Fade the fine joint pattern before it falls below a pixel.
float wall=1.-smoothstep(.48,.94,N.y);
vec4 joint=texture2D(tbWind,stoneBeds(p)+ridge.xy*.037);
vec3 fractured=stoneRelief(p,N,wall,joint,ridge,crust);
float bedding=striated.y*.087+ridge.r*.48+ridge.b*.31+varyingStone.a*.55;
float breakLine=abs(fract(bedding)-.5);
float shadowLip=1.-smoothstep(.0,.137,breakLine);
float frequency=(1.-smoothstep(.067,.45,fwidth(bedding)))*
                (1.-smoothstep(220.,590.,length(cameraPosition-p)));
float split=1.-smoothstep(.095,.32,abs(ridge.g-.41));
// Exposed beds catch the light along their broken upper lips. Suppress
// these ledges on flatter grass and before they approach pixel size.
float phase=fract(bedding);
float ledge=smoothstep(.13,.4,phase)*(1.-smoothstep(.46,.67,phase));
float rimWeight=wall*frequency*smoothstep(.23,.62,joint.g*.71+ridge.b*.29);
fractured.y+=rimWeight*(.96*ledge-.26);
vec3 scaleTint=mix(vec3(.78,.88,1.01),vec3(1.04,.96,.88),smoothstep(.37,.68,ridge.g));
crust*=mix(vec3(1.),scaleTint*(.77+.33*ridge.b-.25*shadowLip*frequency-.13*split+.23*rimWeight*(ledge-.27)),wall);
float damp=1.-smoothstep(.0,5.7,p.y+ridge.x*2.);
float loam=smoothstep(.57,.92,N.y+.31*(varyingStone.z-.52)+.21*(ridge.b-.52));
loam*=1.-smoothstep(302.,526.,p.y+varyingStone.r*75.);
loam*=smoothstep(.6,6.,p.y+ridge.x*2.);
vec2 heatherUV=p.xz*vec2(1.,-1.)/7.42;
vec3 grass=texture2D(tbMoss,heatherUV).rgb;
vec3 turf=texture2D(tbMoss,heatherUV*.174+ridge.zy*.065).rgb;
float straw=smoothstep(.29,.79,varyingStone.g*.57+ridge.r*.43);
vec3 meadow=mix(grass,turf,.62)*mix(vec3(.72,.94,1.25),vec3(2.1,1.49,1.62),straw);
vec3 scree=mix(crust,meadow,loam);
float alpine=smoothstep(1100.,3610.,length(p.xz));
float glacier=smoothstep(314.,472.+alpine*171.,p.y+(varyingStone.x-.5)*145.+(ridge.r-.5)*81.);
float thaw=.17*alpine+.42*(varyingStone.b-.5)+.29*(varyingStone.r-.5);
float snow=glacier*smoothstep(.43,.87,N.y+ridge.b*.34-.19-thaw);
vec3 ice=vec3(.66,.69,.75)*(.83+.24*ridge.g+vein.r*.55);
scree=mix(scree,ice,snow);
float roadU=abs(p.x)-270.;
float roadZ=smoothstep(0.,58.,max(0.,roadU))*sign(p.x)*(.57*roadU+28.*sin(roadU/54.)-17.*sin(roadU/30.));
float roadV=p.z-roadZ;
float track=(1.-smoothstep(2.3,3.95,abs(roadV)+.78*ridge.g))*(1.-smoothstep(347.,424.,roadU))*smoothstep(-13.,-3.,roadU);
vec3 paving=texture2D(tbSlabs,vec2(p.x,roadV)/4.0).rgb;
float rim=1.-smoothstep(.11,.66,abs(abs(roadV)-1.12));
scree=mix(scree,(paving*.67+vec3(.07,.061,.044))*(1.-.19*rim),track);
vec3 rockOffset=tbRockNormal(striated/10.2+(vein-.15)*.43,weights);
vec2 turfOffset=texture2D(tbLichen,heatherUV).xy*2.-1.;
N=mix(fractured,N,max(track,loam));
N=normalize(N+(1.-track)*mix(.84*rockOffset,vec3(turfOffset.x,0.,-turfOffset.y)*.47,loam)*mix(1.,.32,snow));
vec2 lightWind=texture2D(tbWind,p.xz*.00089+vec2(.00082,.00027)*tbTime).rg;
float gust=smoothstep(.21,.82,lightWind.r*.74+.26*lightWind.g);
float shade=mix(1.,data.b,region)*mix(.59,1.,gust);
float cave=mix(.88,max(.49,data.a),region);
diffuseColor.rgb=scree*(.91+.27*(ridge.y-.5))*(1.-.52*damp-.07*tbWeather)*cave;
`

export function landscapeMaterial(ctx,atlas,weather,faults,motion) {
  const {rock,moss,paving}=ctx.materials
  const material=new THREE.MeshStandardMaterial({roughness:.94})
  const uniforms={
    tbBlend:{value:motion.weights},tbFaults:{value:faults},tbStone:{value:rock.map},tbFracture:{value:rock.normalMap},
    tbMoss:{value:moss.map},tbLichen:{value:moss.normalMap},
    tbSlabs:{value:paving?.map??rock.map},
    tbAtlas:{value:atlas},tbWind:{value:weather},tbTime:{value:0},tbWeather:{value:.32}
  }
  material.name='Scree, heather and snow'
  material.defaultAttributeValues={tbRise:[0,0,0,0]}
  material.onBeforeCompile=(shader)=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=elevation+'varying vec3 tbGround; varying vec3 tbGradient;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.y+=changeInLevel(position);
      tbGround=transformed;
      tbGradient=normal;
    `)
    shader.fragmentShader=surfacePars+shader.fragmentShader
      .replace('#include <color_fragment>',colour)
      .replace('#include <normal_fragment_maps>',`
        normal=normalize(mat3(viewMatrix)*N);
        roughnessFactor=clamp(.91-.47*damp-.11*tbWeather+.065*ridge.g,.24,.98);
      `)
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        reflectedLight.directDiffuse*=.12+.88*shade;
        reflectedLight.directSpecular*=shade;
        reflectedLight.indirectDiffuse*=.78+.22*cave;
      `)
      .replace('#include <fog_fragment>',`
        #if defined(USE_FOG) && defined(FOG_EXP2)
          // The cloud layer holds more haze than the open air above it.
          // Shorten only the far end of high paths, preserving density
          // changes in bad weather and the depth of the lower valleys.
          float clearAir=smoothstep(256.,828.-193.*smoothstep(282.,754.,cameraPosition.y),tbGround.y);
          float path=max(0.,vFogDepth-1350.);
          float optical=fogDensity*(vFogDepth-.94*clearAir*path*path/(path+740.));
          vec3 air=fogColor*mix(vec3(1.),vec3(.58,.65,.74),clearAir*smoothstep(1200.,4120.,vFogDepth));
          gl_FragColor.rgb=mix(air,gl_FragColor.rgb,exp(-optical*optical));
        #else
          #include <fog_fragment>
        #endif
      `)
  }
  material.customProgramCacheKey=()=> 'Rookglass valley · 6'
  return {material,update(frame){
    uniforms.tbTime.value=frame.time
    uniforms.tbWeather.value=frame.weather??.3
  }}
}
