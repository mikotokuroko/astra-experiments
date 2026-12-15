import * as THREE from 'three'
import { diffuseDaylight } from './daylight.js'
import { random } from './masonry.js'

// A seamless, low-cost weathering field shared by stone, wet slate and glass.
// Channel separation keeps masonry runoff distinct from mineral flecks.
function makeField(){
  const size=256,pixels=new Uint8Array(size*size*4)
  const rnd=random(75122)
  const grids=[4,8,16,32,64,128,256].map(n=>({n,v:Float32Array.from({length:n*n},rnd)}))
  const smooth=t=>t*t*(3-2*t)
  function sample(i,j,{n,v}) {
    const u=n*i/size,w=n*j/size,x=u|0,y=w|0
    const tx=smooth(u-x),ty=smooth(w-y)
    const x2=(x+1)%n,y2=(y+1)%n
    return (1-ty)*((1-tx)*v[y*n+x]+tx*v[y*n+x2])+ty*((1-tx)*v[y2*n+x]+tx*v[y2*n+x2])
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const off=4*(x+y*size)
    const a=sample(x,y,grids[0]),b=sample(x,y,grids[1]),c=sample(x,y,grids[2])
    const d=sample(x,y,grids[3]),e=sample(x,y,grids[4]),f=sample(x,y,grids[5]),g=sample(x,y,grids[6])
    pixels[off]=255*(.39*a+.28*b+.15*c+.11*d+.05*e+.02*f)
    pixels[off+1]=255*(.31*c+.27*d+.19*e+.14*f+.09*g)
    pixels[off+2]=255*(.53*e+.24*f+.23*g)
    pixels[off+3]=255
  }
  const field=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat)
  field.wrapS=field.wrapT=THREE.RepeatWrapping
  field.minFilter=THREE.LinearMipmapLinearFilter
  field.magFilter=THREE.LinearFilter
  field.generateMipmaps=true
  field.needsUpdate=true
  return field
}

const pars=`
varying vec3 rkPos;
varying vec3 rkNormal;
uniform sampler2D rkNoise;
uniform sampler2D rkGlass;
uniform float rkRain;
uniform float rkTime;
uniform vec2 rkReturn;
#ifdef RK_SLAB
  uniform sampler2D rkMirror;
  uniform mat4 rkProject;
  uniform float rkMargin,rkReach;
#endif
`
const grain=`
  vec3 rkAbs=abs(rkPos);
  float rkIndoor=(1.-smoothstep(10.85,12.,rkAbs.x))*smoothstep(24.8,28.27,rkPos.z)*(1.-smoothstep(54.95,55.94,rkPos.z))*(1.-smoothstep(22.3,25.46,rkPos.y));
  float rkHorz=abs(rkNormal.y);
  vec2 rkWall=vec2(rkPos.x+rkPos.z*.961,rkPos.y);
  vec2 rkPlane=mix(rkWall,rkPos.xz,smoothstep(.5,.84,rkHorz));
  vec3 rkAge=texture2D(rkNoise,rkPlane/17.13).rgb;
  vec3 rkDetail=texture2D(rkNoise,rkPlane/3.41+rkAge.rg*.052).rgb;
  float rkMasonry=smoothstep(.45,.84,rkAge.r*.66+rkAge.g*.34);
  #ifdef RK_MASONRY
    float rkStreak=texture2D(rkNoise,rkWall*vec2(.257,.0188)+rkAge.bb*.0082).g;
    float rkStain=smoothstep(.593,.823,rkStreak*.73+rkDetail.r*.27)*(1.-rkHorz);
    float rkGround=1.-smoothstep(.18,2.06,rkAbs.y);
    // Older lower masonry is waterlogged. A mineral crust remains on high sheltered courses.
    vec3 rkMacro=texture2D(rkNoise,rkPlane*vec2(.0191,.0134)+rkAge.rg*.024).rgb;
    float rkCarbon=smoothstep(.288,.674,rkMacro.r*.69+rkMacro.g*.31);
    float rkEaves=1.-smoothstep(.017,.75,fract(rkPos.y/13.2+.251-rkAge.g*.04));
    float rkWash=smoothstep(.21,.72,rkStreak*.59+rkDetail.r*.23+rkCarbon*.18)*rkEaves;
    float rkOuter=(1.-rkIndoor)*(1.-rkHorz);
    float rkSalt=smoothstep(.61,.755,rkAge.r*.55+rkDetail.g*.32+rkDetail.b*.13);
    diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.572,.628,.653),vec3(.996,.947,.898),rkCarbon),rkOuter);
    diffuseColor.rgb*=1.+rkOuter*(.36*rkSalt-.347*rkWash);
    diffuseColor.rgb*=1.-rkOuter*.17*(1.-smoothstep(13.,75.,rkPos.y));
    float rkRim=smoothstep(17.19,24.,max(rkAbs.x,rkAbs.z-1.1))*rkGround;
    float rkGreen=smoothstep(.48,.735,rkAge.r*.67+rkDetail.g*.33+.087*rkStain+.12*rkRim)*(1.-rkIndoor);
    diffuseColor.rgb*=mix(vec3(.76,.81,.86),vec3(.99,.92,.83),rkMasonry);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.41,.513,.343),rkGreen*.76);
    diffuseColor.rgb*=.76+.24*rkDetail.b-.29*rkStain-.29*rkRim-.09*rkRain;
    float rkApron=1.-smoothstep(-6.,11.,rkPos.y);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.63,.68,.72),rkApron*(1.-rkHorz));
    diffuseColor.rgb*=1.-(1.-rkHorz)*rkApron*rkStreak*.26;
    diffuseColor.rgb*=mix(1.,.57+.31*rkAge.r,rkGround*(1.-rkHorz));
  #endif
  #ifdef RK_SLAB
    // Basins fill first at low points between rough courses. The thin
    // edge of each pool inherits some relief from the stone underneath.
    vec3 rkBasin=texture2D(rkNoise,rkPlane*vec2(.027,.032)+rkAge.rg*.047).rgb;
    float rkPoolDepth=.37*rkAge.r+.18*rkDetail.r+.15*rkAge.g+.07*rkDetail.b+.23*rkBasin.r;
    rkPoolDepth+=.086*(rkRain-.47);
    float rkFilm=smoothstep(.43,.59,rkPoolDepth);
    float rkWet=smoothstep(.523,.556,rkPoolDepth)*smoothstep(.93,.99,rkHorz);
    diffuseColor.rgb*=(1.08-.22*rkFilm)*(1.-.39*rkWet);
  #endif
`

const finish=`
  #ifdef RK_MASONRY
    float rkMask=1.-smoothstep(0.,17.,max(abs(rkAbs.x-20.15),abs(rkPos.z+22.12)));
    outgoingLight*=1.-.41*rkMask*(1.-smoothstep(0.,3.6,rkAbs.y));
    outgoingLight*=.72+.28*smoothstep(-9.,15.,rkPos.y);
    outgoingLight*=1.-rkOuter*(.23*(1.-rkCarbon)+.089*rkStain);
    // Warm reflected colour beneath the ringing chamber and the clerestory.
    if(rkReturn.x>.01&&rkPos.y>54.) {
      vec2 rkBelfry=abs(rkPos.xz-vec2(35.,53.));
      float rkReach=max(rkBelfry.x,rkBelfry.y);
      float rkFacing=min(rkBelfry.x,rkBelfry.y);
      float rkCell=1.-smoothstep(10.8,15.8,rkReach);
      float rkChime=exp(-abs(rkPos.y-112.86)*.158);
      float rkFlame=exp(-abs(rkPos.y-128.46)*.128);
      float rkCourse=exp(-abs(rkPos.y-99.)*.193)*(1.-smoothstep(2.1,8.,rkFacing));
      float rkNave=(1.-smoothstep(78.,89.,rkPos.y))*(1.-smoothstep(2.,5.98,rkFacing))*smoothstep(55.,69.,rkPos.y);
      float rkWarmth=rkCell*(.76*rkChime+.47*rkFlame+.48*rkCourse+.34*rkNave)*rkReturn.x;
      outgoingLight+=vec3(1.,.418,.096)*rkWarmth*(.61+rkReturn.y)*(.54+diffuseColor.rgb);
    }
  #endif
  #ifdef RK_SLAB
    if(rkFilm>.01) {
      vec3 rkEye=normalize(cameraPosition-vec3(0.,220.,620.)-rkPos);
      vec3 rkSlope=normalize(vec3((rkDetail.g-.5)*.023,1.,(rkDetail.b-.5)*.017));
      vec3 rkRay=reflect(-rkEye,rkSlope);
      float rkGrazing=pow(clamp(1.-dot(rkEye,rkSlope),0.,1.),4.);
      float rkPlaneT=(rkRay.z>0.?24.45-rkPos.z:-22.16-rkPos.z)/(abs(rkRay.z)<.001?.001:rkRay.z);
      vec3 rkWallHit=rkPos+rkPlaneT*rkRay;
      float rkSideT=(sign(rkRay.x)*23.2-rkPos.x)/(abs(rkRay.x)<.001?.001:rkRay.x);
      float rkWings=step(rkSideT,rkPlaneT);
      float rkCliff=step(rkWallHit.y,43.)*smoothstep(14.3,16.3,abs(rkWallHit.x)+.68*max(rkWallHit.y-19.,0.));
      float rkBlocked=rkRay.z>0.?1.-smoothstep(27.,38.,rkWallHit.y):rkCliff;
      rkBlocked=mix(rkBlocked,step(rkSideT*rkRay.y,rkRay.x<0.?16.:1.5),rkWings);
      vec3 rkReflected=mix(vec3(.32,.366,.443),vec3(.033,.047,.062),rkBlocked);
      if(rkReach>.001){
        vec4 rkClip=rkProject*vec4(rkPos+vec3(0.,220.,620.),1.);
        vec2 rkUV=.5+.5*rkMargin*rkClip.xy/max(.001,rkClip.w);
        vec2 rkWave=(texture2D(rkNoise,rkPlane*vec2(.56,1.2)+rkTime*.015).gb-.5);
        rkUV+=(rkWave+vec2(rkDetail.g,rkDetail.b)-.5)*vec2(.011,.026)*(1.4-.83*rkWet);
        float rkBounds=max(abs(rkUV.x-.5),abs(rkUV.y-.5));
        vec4 rkSample=textureLod(rkMirror,rkUV,.49+2.91*(1.-rkWet));
        vec3 rkDusk=vec3(.245,.289,.371)+vec3(.168,.118,.064)*max(0.,-rkRay.z);
        float rkValid=rkReach*(1.-smoothstep(.452,.499,rkBounds));
        rkReflected=mix(rkReflected,rkSample.rgb+rkDusk*(1.-rkSample.a),rkValid);
      }
      float rkSheen=rkWet*(.111+.645*rkGrazing)+rkFilm*(.029+.077*rkGrazing);
      outgoingLight=mix(outgoingLight,rkReflected,rkSheen);
    }
  #endif
  if(rkIndoor>0.){
    // The hall receives less skylight, with amber bounce from the sconces
    // and broken pools of colour cast by the west clerestory.
    vec2 rkColumn=vec2(rkAbs.x-8.72,mod(rkPos.z-26.41+3.545,7.09)-3.545);
    vec2 rkLamp=vec2(rkAbs.x-6.87,mod(rkPos.z-32.28+3.852,7.7)-3.85);
    vec2 rkPool=vec2(rkAbs.x-4.68,rkPos.z-35.96);
    vec2 rkDesk=vec2(max(0.,rkAbs.x-1.51),rkPos.z-47.);
    float rkTouch=min(min(length(rkColumn)-.56,length(rkLamp)-.192),min(length(rkPool)-.361,length(rkDesk)-.73));
    float rkDark=1.-.47*(1.-smoothstep(-.11,.79,rkTouch))*(1.-smoothstep(.012,.31,rkAbs.y));
    float rkWarm=1./(1.+.53*dot(rkLamp,rkLamp)+.39*pow(abs(rkPos.y-1.91),2.));
    rkWarm+=1./(1.+.71*dot(rkDesk,rkDesk)+.57*pow(abs(rkPos.y-1.61),2.));
    rkWarm+=.68/(1.+.53*dot(rkPool,rkPool)+.69*pow(abs(rkPos.y-1.51),2.));
    float rkDoor=(1.-smoothstep(24.,40.,rkPos.z))*(1.-smoothstep(0.,7.3,rkAbs.x));
    float rkSide=1.-smoothstep(6.3,11.76,rkAbs.x);
    vec3 rkBounce=vec3(.243,.276,.366)+vec3(.326,.177,.062)*rkWarm+vec3(.34,.38,.5)*rkDoor;
    rkBounce*=.72+rkSide*.28;
    vec3 rkRoom=outgoingLight*rkBounce+diffuseColor.rgb*vec3(.48,.203,.063)*rkWarm;
    rkRoom+=outgoingLight*.21*smoothstep(.14,.49,rkWarm);
    #ifdef RK_FLOOR
      vec2 rkLightUV=vec2(fract((rkPos.z-.173*rkPos.x)/7.09),.49+rkPos.x*.039);
      vec3 rkLead=texture2D(rkGlass,rkLightUV*vec2(.231,.451)+.017).rgb;
      float rkSun=1.-smoothstep(.14,.36,abs(.5-rkLightUV.x));
      rkRoom+=diffuseColor.rgb*rkLead*rkSun*1.18;
    #endif
    outgoingLight=mix(outgoingLight,rkRoom*rkDark,rkIndoor);
  }
`

// Cold sky catches the untreated quarries in the leaded windows.
// Give each pane a slightly different slope. Keep dark solder and the
// reflected sky apart, including while the belfry lights up on the return.
const reflectedSky=`
  vec3 daylight=normalize(rkViewRay);
  vec3 qn=normalize(rkPaneNormal);
  vec2 slope=texture2D(rkNoise,vMapUv*vec2(2.31,1.21)).rg-.5;
  vec3 paneNormal=normalize(qn+.047*vec3(qn.z*slope.x,slope.y,-qn.x*slope.x));
  vec3 reflected=reflect(daylight,paneNormal);
  vec2 skyUv=vec2(atan(reflected.z,reflected.x)/6.2831853+.962855+rkTime*.000023,
    clamp(.5+asin(clamp(reflected.y,-1.,1.))/3.141593,.504,1.));
  vec2 dxSky=dFdx(skyUv),dySky=dFdy(skyUv);
  dxSky.x-=round(dxSky.x);dySky.x-=round(dySky.x);
  vec3 rkSkySample=textureGrad(rkSky,skyUv,dxSky,dySky).rgb;
  float grazing=1.-clamp(-dot(daylight,qn),0.,1.);
  float horizon=smoothstep(-.241,.216,reflected.y);
  float night=step(.501,vMapUv.x)*step(.501,vMapUv.y);
  float glassArea=smoothstep(.0041,.025,outgoingLight.b+.21*outgoingLight.g);
  float exposed=smoothstep(.027,.245,-reflected.z)*.41+.59;
  vec3 dusk=mix(vec3(.06,.066,.084),rkSkySample*vec3(.88,.95,1.15),.21+.66*horizon);
  vec3 shine=dusk*(.103+.308*grazing*grazing)*mix(.32,1.,horizon);
  outgoingLight+=shine*exposed*glassArea*(.129+.871*night);
`

export function ageSurfaces(materials,reflection,sky) {
  const noise={value:makeField()}, glass={value:materials.window.map},rain={value:.45},clock={value:0}
  const light={value:new THREE.Vector2()}
  // Only the sleeping panes in the belfry change atlas cells. Original lead,
  // painted ornament and the occupied rooms remain legible through the change.
  materials.window.onBeforeCompile=shader=>{
    shader.uniforms.rkReturn=light
    shader.uniforms.rkTime=clock
    if(sky)Object.assign(shader.uniforms,{rkSky:sky,rkNoise:noise})
    const pane='varying vec3 rkPane,rkViewRay,rkPaneNormal;\n'
    shader.vertexShader=pane+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      rkPane=position;
      rkViewRay=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
      rkPaneNormal=mat3(modelMatrix)*normal;`)
    shader.fragmentShader=pane+'uniform vec2 rkReturn; uniform float rkTime; uniform sampler2D rkNoise,rkSky;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      #ifdef USE_MAP
        ${sky?reflectedSky:''}
        // Shadow of a billowing curtain behind fixed leaded glass.
        if(vMapUv.x>.25&&vMapUv.x<.5&&vMapUv.y>.5){
          vec2 rkUV=vec2(vMapUv.x*4.-1.,vMapUv.y*2.-1.);
          float rkSwing=rkTime*1.23+dot(rkPane,vec3(.373,.081,.119));
          float rkShade=abs(rkUV.x-.5)+(1.-rkUV.y)*(.046*sin(rkSwing)+.018*cos(2.36*rkSwing));
          outgoingLight*=.998-.36*smoothstep(.226,.373,rkShade+.123*rkUV.y);
        }
        if(rkReturn.x>.001){
          vec2 edges=abs(rkPane.xz-vec2(35.,53.));
          float key=(1.-smoothstep(12.48,13.15,max(edges.x,edges.y)))*smoothstep(55.,62.,rkPane.y);
          float dark=step(.5,vMapUv.x)*step(.5,vMapUv.y);
          vec2 warmUv=vec2(.004+(vMapUv.x-.504)*.492,vMapUv.y);
          vec3 warmth=texture2D(map,warmUv).rgb;
          float reveal=smoothstep(.08,.73,rkReturn.x);
          outgoingLight=mix(outgoingLight,warmth*.99,key*dark*reveal);
          // North division of the painted seal at (128,175) in each lancet.
          vec2 pane=vec2(mod(vMapUv.x*1024.,256.)-128.,337.-vMapUv.y*1024.);
          float radius=length(pane);
          float edge=smoothstep(14.,16.,radius)*(1.-smoothstep(32.,34.,radius));
          float sector=edge*(1.-smoothstep(.31,.35,abs(pane.x)/max(.01,radius)))*step(pane.y,0.);
          float lost=step(vMapUv.x,.499)*step(vMapUv.y,.499)*sector;
          // A one-ninth turn preserves the cut lead and the weathered glass.
          vec2 piece=mat2(.766044,.642788,-.642788,.766044)*pane;
          vec2 ninthUv=vMapUv+(piece-pane)*vec2(1.,-1.)/1024.;
          vec3 ninth=texture2D(map,ninthUv).rgb*vColor.rgb*vec3(1.21,1.12,1.);
          outgoingLight=mix(outgoingLight,ninth,reveal*lost);
          float glow=key*(2.41+rkReturn.y*2.34)+.33+smoothstep(12.,72.,rkPane.y)*.24;
          outgoingLight*=vec3(1.)+rkReturn.x*glow*vec3(1.17,.983,.773);
        }
      #endif
      #include <opaque_fragment>`)
  }
  materials.window.customProgramCacheKey=()=> 'Rookglass / the awakened tower'
  const masonry=new Set(['stone','ashlar','darkStone','roof','verdigris','paving','flagstone'])
  function apply(m,key='object') {
    if(!m.isMeshStandardMaterial||key==='restored'||key==='water')return
    const flags=[]
    if(masonry.has(key))flags.push('RK_MASONRY')
    if(key==='paving')flags.push('RK_SLAB')
    if(key==='flagstone'||key==='rug')flags.push('RK_FLOOR')
    const defines=flags.map(f=>'#define '+f+'\n').join('')
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{rkNoise:noise,rkGlass:glass,rkRain:rain,rkTime:clock,rkReturn:light})
      if(key==='paving'&&reflection)Object.assign(shader.uniforms,reflection.uniforms)
      shader.vertexShader='varying vec3 rkPos; varying vec3 rkNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        mat4 rkModel=modelMatrix;
        #ifdef USE_INSTANCING
          rkModel*=instanceMatrix;
        #endif
        rkPos=(rkModel*vec4(position,1.)).xyz-vec3(0.,220.,620.);
        rkNormal=normalize(mat3(rkModel)*normal);
      `)
      shader.fragmentShader=defines+pars+shader.fragmentShader
        .replace('#include <color_fragment>','#include <color_fragment>\n'+grain)
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          #ifdef RK_SLAB
            roughnessFactor=mix(clamp(roughnessFactor*(1.-.49*rkFilm*rkRain),.27,.93),.125,rkWet);
          #endif
        `)
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          #ifdef RK_SLAB
            vec2 rkWave=texture2D(rkNoise,rkPos.xz*1.09+rkTime*.021).gb-.5;
            normal=normalize(mix(normal,mat3(viewMatrix)*normalize(vec3(rkWave.x*.031,1.,rkWave.y*.035)),rkWet*.974));
          #endif
        `)
        .replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>')
      if(key==='paving'&&reflection)shader.fragmentShader=diffuseDaylight(shader.fragmentShader)
    }
    m.customProgramCacheKey=()=> 'Rookglass patina 2 / '+flags.join('/')
    m.needsUpdate=true
  }
  for(const [key,m] of Object.entries(materials))apply(m,key)
  return {
    apply,
    update(frame,reply){
      rain.value=frame.weather??.45
      clock.value=frame.time||0
      light.value.set(frame.restored?1:0,reply)
    },
    dispose(){noise.value.dispose()}
  }
}
