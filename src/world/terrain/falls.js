import * as THREE from 'three'
import { cascades, randomSource, smooth, bendOfCreek } from './geography.js'

const vertex=/* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 stream;
uniform float uTime;
varying vec2 st;
varying vec4 run;
void main() {
  st=uv;
  run=stream;
  vec3 p=position;
  float fall=smoothstep(-.082,.0,uv.y);
  float t=uv.y-uTime/stream.x;
  float phase=uv.x*5.46+stream.y*8.;
  p.z+=fall*uv.y*(.92*sin(phase+17.4*t)+.49*sin(phase*1.54+36.1*t)+.28*sin(phase+71.*t));
  p.x+=fall*uv.y*(.76*cos(phase*1.92+12.*t)+.86*sin(29.*t+stream.y));
  p.y+=(.123*sin(uv.x*31.+uTime*4.)+.07*sin(t*20.1+phase))*(1.-fall);
  vec4 mvPosition=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`

const fragment=/* glsl */`
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
varying vec2 st;
varying vec4 run;
uniform sampler2D uNoise;
uniform float uTime;
void main(){
  #include <logdepthbuf_fragment>
  float time=st.y-uTime/run.x;
  float falling=smoothstep(-.064,.144,st.y);
  float torn=smoothstep(.1,.94,st.y);
  float wobble=(.022+.071*torn)*sin(st.x*5.32+time*29.+run.y);
  // Carry one moving patch over the brink. Compress distance upstream,
  // keeping the time derivative continuous along the centre of the sheet.
  float bank=1.-smoothstep(-.41,.012,st.y);
  vec2 uv=vec2(st.x+run.y+wobble,time*3.39);
  uv+=vec2(st.x*.63+sin(time*.86+st.x)*.19,
    st.x*.34+.151*sin(st.x*17.4+time*1.07)-1.82*st.y)*bank;
  vec2 upriver=vec2(2.16*st.x+.34*sin(time*1.82+st.x*5.),time*.675+st.x*.17);
  vec4 coarse=mix(texture2D(uNoise,uv),texture2D(uNoise,upriver),.74*bank);
  vec4 stream=texture2D(uNoise,uv*vec2(1.52,1.72)+(.28+.36*bank)*coarse.rg,-.53);
  vec4 thread=texture2D(uNoise,vec2(st.x*5.73+.33*stream.r+run.y,time*mix(.71,2.81,falling)),-.73);
  // Persistent channels set by the lip carry fine filaments down the
  // sheet. The sampling coordinate is flight time, so even small packets
  // accelerate and stretch over the vertical face as they fall.
  vec2 lane=vec2(st.x+.23*run.y+.11*wobble,.16*st.y+run.y+.009*uTime);
  vec4 flow=texture2D(uNoise,lane*vec2(1.03,.47));
  float channel=smoothstep(.21,.71,.64*flow.r+.36*flow.a);
  vec2 hair=vec2(7.19*st.x+run.y+.12*stream.a+.14*wobble,time*1.21);
  float fibres=texture2D(uNoise,hair).a;
  float h=coarse.r*.42+stream.b*.31+thread.r*.16+fibres*.11;
  float volume=smoothstep(.29,.68,h+.31*(coarse.g-.43));
  float edge=smoothstep(-.08,.21,min(st.x,1.-st.x)+(.4+.91*torn)*(stream.r-.51));
  float streak=smoothstep(.24,.72,thread.r*.66+coarse.g*.24+stream.r*.1);
  float spray=volume*(.37+.66*streak);
  float drive=.73+.55*channel;
  float alpha=edge*run.z*(.276+.72*spray)*mix(1.,.39+.62*streak,torn)*drive;
  float column=clamp(.09+volume*.29+stream.b*.32+thread.g*.3,.0,1.);
  vec3 water=mix(vec3(.04,.085,.109),vec3(.29,.433,.48),column);
  float air=smoothstep(.29,.68,h+.19*(channel-.46));
  vec3 aerated=mix(water,vec3(.61,.704,.73),air*(.48+.25*torn)+.13*streak);
  // The eastern chute faces the filtered sunlight. Darker pockets and
  // lateral ridges remain between the fast, aerated strands.
  float sun=.869-.073*run.w+.20*(fibres-.5);
  aerated*=sun*(.76+.36*channel+.12*thread.r);
  aerated+=vec3(.17,.157,.12)*smoothstep(.54,.8,.62*fibres+.38*streak);
  float rapids=smoothstep(-1.8,.01,st.y);
  float lip=smoothstep(-.54,.14,st.y);
  float edgeFoam=smoothstep(.25,.56,abs(st.x-.5));
  float foam=smoothstep(.51,.84,h+.34*edgeFoam+.14*rapids+.32*(stream.y-.5));
  vec3 creek=mix(vec3(.022,.051,.059),vec3(.107,.149,.173),smoothstep(.19,.76,coarse.r));
  creek+=vec3(.07,.08,.08)*smoothstep(.62,.77,thread.b*.43+.57*stream.g);
  creek=mix(creek,aerated,(.45+.49*rapids)*foam);
  vec3 c=mix(creek,aerated,lip);
  float primary=1.-step(.001,run.y);
  float fringe=smoothstep(.0,.128,min(st.x,1.-st.x));
  float crest=mix(.94,.86*edge,smoothstep(-.113,.101,st.y));
  float source=mix(.0,crest,primary);
  alpha=mix(source,min(.968,alpha),falling)*fringe*max(primary,smoothstep(.0,.078,st.y));
  if(alpha<.009)discard;
  gl_FragColor=vec4(c,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

function sheets(cascade) {
  const pos=[],uv=[],index=[],speed=[]
  const {x,z,width,height,sign,run}=cascade
  const duration=Math.sqrt(2*height/9.81)
  const flight=.47*duration*width/1.83+4.9
  function strip(nx,ny,layer,vertex) {
    const start=pos.length/3
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++) {
      vertex(i/nx,j/ny,j)
      speed.push(duration,layer*.37,layer===0?.65:layer===1?.76:layer===2?.73:layer===3?.68:layer===4?.91:.62,sign)
      if(i<nx&&j<ny) {
        const a=start+j*(nx+1)+i
        index.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1)
      }
    }
  }
  // The creek, its crest and the free fall share their vertices. The
  // feeder narrows into the chute while the outside streams pull apart.
  const incoming=59,descent=42
  strip(29,incoming+descent,0,(u,_,j)=>{
    const side=u-.5
    const rim=-4.86+.44*Math.sin(u*13.1)+.24*Math.cos(9.3*u)
    const chute=flight*.92+(Math.sin(u*13)+Math.cos(u*7.9))*1.62
    if(j<incoming){
      const f=j/incoming
      const dx=-run+(run+rim)*f
      const offset=side*width*(1.33-.216*smooth(-16,rim,dx))+bendOfCreek(cascade,dx)
      const startDip=-(1-smooth(0,.12,f))*3.5
      pos.push(x+dx*sign,height-.024*dx+startDip,z+offset)
      uv.push(u,(dx-rim)/flight)
      return
    }
    const t=(j-incoming)/descent
    const off=side*(1.114-.224*smooth(0,.23,t)+.78*t*t)+.186*t*t
    const drop=t*t*(height+3.3)
    pos.push(x+(rim+chute*t)*sign,height-.024*rim-drop,z+width*off)
    uv.push(u,t)
  })
  // Split at rock lips into a main chute and individual, turbulent jets
  // with different initial velocities. Horizontal motion is linear in
  // flight time, vertical displacement grows quadratically under gravity.
  const jets=[
    [-.42,.194,.79,-.18],
    [-.235,.255,1.08,-.21],
    [-.118,.18,1.13,.14],
    [.142,.39,1.01,-.09],
    [.316,.153,.86,.21],
    [.43,.146,1.16,.17],
    [.042,.22,1.19,.18]
  ]
  jets.forEach(([off,breadth,velocity,drift],i)=>{
    const layer=i+1
    strip(8,34,layer,(u,t)=>{
      const side=(u-.5)*breadth
      const offset=width*(off+side*(1.+.78*t*t)+drift*t*t)
      const flume=flight*velocity+(Math.sin(u*13+layer*.67)+Math.cos(u*7.9))*.84
      const dx=-5.19+flume*t+(.94*Math.sin(14.1*off+u*2.8)+.54*Math.cos(3.8*u))*(1-t)
      const drop=t*t*(height+3.3)
      pos.push(x+dx*sign,height+.04-drop+.15*Math.cos(u*13.+layer),z+offset)
      uv.push(u,t)
    })
  })
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geometry.setAttribute('stream',new THREE.Float32BufferAttribute(speed,4))
  geometry.setIndex(index)
  geometry.computeBoundingSphere()
  return geometry
}

const sprayVertex=/* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
attribute vec4 mote;
uniform float uTime;
varying float vFade;
varying float vSeed;
void main(){
  float t=fract(mote.x+uTime*mote.w);
  float arch=4.*t*(1.-t);
  vec3 p=position;
  float height=abs(mote.y);
  p.y+=arch*(.39+.63*mote.z)*height;
  p.x+=t*(3.8+sign(mote.y)*(2.8+7.1*mote.z))+sin(5.*t+19.*mote.x);
  p.z+=sin(31.*mote.x)*height*t;
  vec4 mvPosition=viewMatrix*vec4(p,1.);
  float scale=(2.34+height*.81)*(.5+1.22*t);
  gl_Position=projectionMatrix*mvPosition;
  gl_PointSize=clamp(800.*scale/max(1.,-mvPosition.z),2.,128.);
  vFade=arch*(.038+mote.z*.065)*smoothstep(1.,11.,-mvPosition.z)*(1.-.031*height);
  vSeed=mote.x;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`
const sprayFragment=/* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
uniform sampler2D uNoise;
varying float vFade;
varying float vSeed;
void main(){
  #include <logdepthbuf_fragment>
  vec2 p=gl_PointCoord-.5;
  float mist=texture2D(uNoise,p*.81+vSeed).r;
  float opacity=vFade*(1.-smoothstep(.0,.144+.1*mist,dot(p,p)))*(.32+mist*1.32);
  gl_FragColor=vec4(.57,.7,.76,opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

// Drops detach from the main sheet at the lip, then accelerate and thin
// into ribbons. Each strip carries a persistent seed and a ballistic arc.
const flurryVertex=/* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
attribute vec4 drop;
uniform float uTime;
uniform vec4 uSource;
uniform vec4 uRun;
varying vec2 jetUv;
varying float opacity;
varying float clock;
void main(){
  float rate=uRun.x*(.971+.061*drop.y);
  float t=fract(drop.x+uTime/rate);
  float along=t+(position.y-.5)*(.024+.039*drop.z);
  float wind=sin(46.*drop.x+uTime*.19);
  float jet=drop.w-.5;
  float displace=(.67+.63*drop.z+.12*sin(9.*jet))*uRun.y;
  vec3 p=uSource.xyz;
  p.x+=uSource.w*(-4.9+along*displace);
  p.y-=along*along*(uSource.y+1.4);
  p.z+=jet*uRun.z*(1.+along*along*.69)+along*along*wind*3.21;
  float spread=(.046+drop.y*drop.y*.75)*(.66+t*.91);
  vec4 mvPosition=viewMatrix*vec4(p,1.);
  mvPosition.x+=position.x*spread;
  gl_Position=projectionMatrix*mvPosition;
  jetUv=uv;
  clock=drop.x;
  opacity=smoothstep(.02,.25,t)*(1.-smoothstep(.92,1.,t))*(.066+.15*drop.y);
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`
const flurryFragment=/* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
uniform sampler2D uNoise;
varying vec2 jetUv;
varying float opacity;
varying float clock;
void main(){
  #include <logdepthbuf_fragment>
  vec2 q=jetUv-.5;
  float air=texture2D(uNoise,jetUv*.33+clock).r;
  float weight=smoothstep(.14,.71,air)*(1.-smoothstep(.01,.26,dot(q,q)));
  gl_FragColor=vec4(.84,.9,.91,weight*opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

function threads(root,source,uniforms,random) {
  const geo=new THREE.InstancedBufferGeometry()
  const pos=[],uv=[],tri=[]
  for(let j=0;j<=2;j++)for(let i=0;i<=1;i++) {
    pos.push(i*2-1,j/2,0)
    uv.push(i,j/2)
    if(i===0&&j<2){
      const b=j*2
      tri.push(b,b+1,b+2,b+2,b+1,b+3)
    }
  }
  const seeds=Float32Array.from({length:4*952},random)
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setAttribute('drop',new THREE.InstancedBufferAttribute(seeds,4))
  geo.setIndex(tri)
  const {x,height,z,sign,width}=source
  const duration=Math.sqrt(2*height/9.81)
  const reach=.47*duration*width/1.83+4.9
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(x,height*.5,z),height*.79)
  const mat=new THREE.ShaderMaterial({
    name:'Detached streams',uniforms:{
      ...uniforms,uSource:{value:new THREE.Vector4(x,height,z,sign)},
      uRun:{value:new THREE.Vector4(duration,reach,width,0)}
    },vertexShader:flurryVertex,fragmentShader:flurryFragment,side:THREE.DoubleSide,
    fog:true,transparent:true,depthWrite:false
  })
  mat.forceSinglePass=true
  const mesh=new THREE.Mesh(geo,mat)
  mesh.renderOrder=5
  mesh.name='Strands of white water'
  root.add(mesh)
  return mesh
}

export function buildFalls(root,weather) {
  const uniforms={
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uNoise:{value:weather},uTime:{value:0}
  }
  const material=new THREE.ShaderMaterial({
    name:'The cataracts',vertexShader:vertex,fragmentShader:fragment,
    uniforms,side:THREE.DoubleSide,transparent:true,depthWrite:false,fog:true
  })
  material.forceSinglePass=true
  const spray=new THREE.ShaderMaterial({
    name:'Plunge-pool spray',uniforms,vertexShader:sprayVertex,fragmentShader:sprayFragment,
    transparent:true,depthWrite:false,fog:true
  })
  const random=randomSource(82741)
  const falls=cascades.map(cascade=>{
    const mesh=new THREE.Mesh(sheets(cascade),material)
    mesh.name='Descending water'
    mesh.renderOrder=4
    root.add(mesh)
    const pos=[],motes=[]
    const centre=cascade.x+cascade.sign*cascade.reach
    // Keep the launch direction in the sign of the height attribute so
    // east and west plumes both clear the cliff before the wind takes over.
    for(let i=0;i<164;i++) {
      pos.push(centre+(random()-.5)*7,.04,cascade.z+(random()-.5)*cascade.width*1.26)
      motes.push(random(),cascade.sign*(1+random()**2*17),random(),.12+random()*.51)
    }
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    geometry.setAttribute('mote',new THREE.Float32BufferAttribute(motes,4))
    geometry.computeBoundingSphere()
    geometry.boundingSphere.radius+=29
    const mist=new THREE.Points(geometry,spray)
    mist.name='Drifting spray'
    mist.renderOrder=5
    root.add(mist)
    return {mesh,mist,jets:threads(root,cascade,uniforms,random)}
  })
  return frame=>{
    uniforms.uTime.value=frame.time
    const max=frame.quality==='high'?1060:746
    for(const {mesh,mist,jets} of falls){
      const d=frame.camera.position.distanceTo(mesh.geometry.boundingSphere.center)
      mesh.visible=d<1970
      jets.visible=d<max*.61
      jets.geometry.instanceCount=frame.quality==='high'?952:411
      mist.visible=d<max
      mist.geometry.setDrawRange(0,frame.quality==='high'?164:114)
    }
  }
}
