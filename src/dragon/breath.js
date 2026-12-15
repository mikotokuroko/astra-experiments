import * as T from 'three'
import {V} from './mesh.js'

// Two brief trails of condensed breath. The source and velocity are sampled
// at exhalation, so each puff drifts free of the nostril as the head turns.
export function createBreath(root,atlas,nostrils) {
  const count=20
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
  geometry.setIndex([0,1,2,2,1,3])
  const centre=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('fogCell',centre)
  geometry.instanceCount=count
  const shader=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 fogCell;
      varying vec2 vUv;
      varying float alpha;
      varying float seed;
      void main(){
        vec4 eye=modelViewMatrix*vec4(fogCell.xyz,1.);
        float age=fogCell.w;
        seed=float(gl_InstanceID)*1.358;
        vUv=position.xy;
        alpha=(1.-smoothstep(.15,1.,age))*smoothstep(0.,.14,age)
          *smoothstep(.41,1.25,-eye.z)*.156;
        eye.xy+=position.xy*(.075+.552*age)*vec2(1.18,.84);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying float alpha;
      varying float seed;
      float hash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
          mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float edge=1.-smoothstep(.1,1.,length(vUv));
        vec2 p=vUv*2.48+seed;
        float fog=clamp(.72*noise(p)+.4*noise(p*2.13)-.13,0.,1.);
        gl_FragColor=vec4(vec3(.64,.714,.769),edge*fog*alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geometry,shader)
  mesh.name='Sable • cold breath'
  mesh.frustumCulled=false
  mesh.userData.runtimeOnly=true
  root.add(mesh)
  const puffs=Array.from({length:count},()=>({p:V(),v:V(),event:-1}))
  const p=V()
  function pose(f){
    const cycle=Math.floor(f.t/6.2),ex=f.t-cycle*6.2
    mesh.visible=f.flight<.38&&ex<3.21&&ex>.03
    if(!mesh.visible)return
    for(let j=0;j<count;j++){
      const puff=puffs[j],side=(j%2)*2-1
      const delay=Math.floor(j/2)*.158+.053*(.5+.5*Math.sin(j*7.31))
      const age=(ex-delay)/(1.31+.28*Math.sin(j*1.32))
      if(age<0||age>1){centre.setXYZW(j,0,0,0,1);continue}
      if(puff.event!==cycle){
        puff.event=cycle
        puff.p.copy(nostrils[j%2]).applyQuaternion(atlas.quaternion).add(atlas.position)
        puff.v.set(side*(.375+.087*Math.sin(j*5.11)),.13+.163*Math.cos(j*2.21),-1.011-.23*Math.sin(j*.5))
        puff.v.applyQuaternion(atlas.quaternion)
      }
      p.copy(puff.p).addScaledVector(puff.v,age*(1.56-.44*age))
      p.x+=age*age*(.51+.12*Math.sin(j*.62+age*4.0))
      p.y+=age*age*(.47+.09*Math.sin(j*4.3+age*4.5))
      centre.setXYZW(j,p.x,p.y,p.z,age)
    }
    centre.needsUpdate=true
  }
  return {pose,dispose:()=>shader.dispose()}
}
