import * as T from 'three'
import {dice} from './masonry.js'
import {lanternGlow} from './motifs.js'

// A small, trilinearly sampled irradiance volume keeps each flame local without
// requiring a separate fragment-light evaluation for every taper in the crypt.
// Channels represent candles, the pale roof light and the late ritual glow.
export function lightVolume(materials,lights) {
  const nx=47,ny=33,nz=151
  const data=new Uint8Array(nx*ny*nz*4)
  const X=22,Y=15,Z=65
  for(const [x,y,z,r,strength,channel=0] of lights) {
    const cx=(x+11)*(nx-1)/X,cy=y*(ny-1)/Y,cz=(z+57)*(nz-1)/Z
    const rx=r*(nx-1)/X,ry=r*(ny-1)/Y,rz=r*(nz-1)/Z
    for(let k=Math.max(0,Math.floor(cz-rz));k<=Math.min(nz-1,cz+rz);k++)
      for(let j=Math.max(0,Math.floor(cy-ry));j<=Math.min(ny-1,cy+ry);j++)
        for(let i=Math.max(0,Math.floor(cx-rx));i<=Math.min(nx-1,cx+rx);i++){
          const d2=((i-cx)/rx)**2+((j-cy)/ry)**2+((k-cz)/rz)**2
          if(d2>=1)continue
          const p=((k*ny+j)*nx+i)*4+channel
          data[p]=Math.min(255,data[p]+Math.round(220*strength*(1-d2)**2/(1+14*d2)))
        }
  }
  const tex=new T.Data3DTexture(data,nx,ny,nz)
  tex.format=T.RGBAFormat
  tex.type=T.UnsignedByteType
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.unpackAlignment=1
  tex.needsUpdate=true
  const tint={value:new T.Vector2(1,0)}
  for(const mat of Object.values(materials)) {
    if(!mat.isMeshStandardMaterial)continue
    mat.onBeforeCompile=shader=>{
      shader.uniforms.orrelVolume={value:tex}
      shader.uniforms.orrelTorch=tint
      shader.vertexShader='varying vec3 cryptWorld;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\ncryptWorld = (modelMatrix * vec4(transformed,1.)).xyz;')
      shader.fragmentShader='varying vec3 cryptWorld;\nuniform highp sampler3D orrelVolume;\nuniform vec2 orrelTorch;\n'+shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
          vec3 cpos = (cryptWorld + vec3(11.,55.,818.))/vec3(22.,15.,65.);
          vec3 energy=texture(orrelVolume,cpos).rgb;
          vec3 bounce=energy.r * vec3(1.36,.637,.214) * orrelTorch.x
            + energy.g * vec3(.379,.562,.831)
            + energy.b * vec3(1.12,.91,.571)*orrelTorch.y;
          reflectedLight.indirectDiffuse += bounce * diffuseColor.rgb * (1.-.62*metalnessFactor);
        `)
    }
    mat.customProgramCacheKey=()=> 'OrrelCryptVolume1'
  }
  return {
    update(t,f){tint.value.set(.977+.029*Math.sin(t*5.37)+.012*Math.sin(t*15.61),f)},
    dispose(){tex.dispose()}
  }
}

export function votive(b,fire,x,y,z,h=.36,r=.049,close=false) {
  const c=.74+b.rand()*.21
  const body=[c,c*.973,c*.893],segments=close?24:10
  const phase=x*3.81+z*8.32
  if(close){
    // Cast saucer with a raised lip and a turned brass foot.
    const outer=1.67*r
    b.turn('brass',x,z,[[y,r*1.04],[y+.007,r*1.29],[y+.014,r*1.19],[y+.02,outer],
      [y+.035,outer],[y+.037,outer-.005],[y+.027,outer-.011],[y+.021,r*.77]],segments,.73)
    b.turn('trim',x,z,[[y+.029,outer+.001],[y+.032,outer+.001]],segments,.86)
    // Each wick melts a lopsided cup. The amber rim is thinner than the base.
    const profile=[[.018,1,0,.49],[h*.47,1,0,.86],[h*.81,.98,.23,.97],
      [h-.024,1,.71,1.02],[h-.005,.974,1,1.15],[h,.878,1,1.28],
      [h-.004,.712,.84,1.23],[h-.021,.469,.22,.91],[h-.024,.13,.1,.65]]
    const rows=profile.map(([v,rad,drift])=>Array.from({length:segments},(_,i)=>{
      const a=i*Math.PI*2/segments
      const d=r*rad*(1+.012*Math.cos(phase+4*a)+.018*drift*Math.sin(7*a+phase))
      const melt=(.0085*Math.cos(a*2+phase)+.004*Math.sin(a*5+phase)+.004*Math.sin(a)) * drift
      return [x+Math.cos(a)*d,y+v+melt,z+Math.sin(a)*d]
    }))
    for(let i=0;i<segments;i++){
      const j=(i+1)%segments
      for(let k=1;k<rows.length;k++){
        const warm=profile[k][3]
        b.face('wax',rows[k-1][i],rows[k][i],rows[k][j],rows[k-1][j],
          [warm*c,warm*c*.938,warm*c*.804])
      }
      b.tri('wax',rows.at(-1)[i],[x,y+h-.024,z],rows.at(-1)[j],.73)
    }
    b.pole('iron',[x,y+h-.026,z],[x+.002,y+h+.034,z+.002],.005,.38,6,.003)
  }else{
    b.turn('patina',x,z,[[y,.057],[y+.008,.083],[y+.017,.08],[y+.017,r*.77]],10,.69)
    b.turn('wax',x,z,[[y+.012,r],[y+h-.021,r],[y+h,r*.881],[y+h-.009,r*.29],[y+h-.026,0]],10,body)
    b.pole('iron',[x,y+h-.006,z],[x,y+h+.032,z],.006,.41,4)
  }
  for(let i=0;i<3;i++){
    const a=b.rand()*Math.PI*2,dx=Math.cos(a)*r,dz=Math.sin(a)*r
    const end=y+h-Math.min(h-.044,.049+b.rand()*(close?.151:.093))
    const p=[x+dx*.978,y+h-.021,z+dz*.978],q=[x+dx,end,z+dz]
    b.pole('wax',p,q,.011,c,close?8:5,.004)
    if(close)b.turn('wax',q[0],q[2],[[end-.008,0],[end-.004,.006],[end+.002,.008],[end+.009,.004]],8,c)
  }
  fire.push([x,y+h+.013,z,.86+b.rand()*.39])
}

export function flames(root,fires) {
  const geo=new T.LatheGeometry([[0,0],[.023,.016],[.027,.045],[.018,.079],[.003,.136],[0,.139]].map(([x,y])=>new T.Vector2(x,y)),7)
  const mat=new T.ShaderMaterial({
    uniforms:{t:{value:0}},transparent:true,depthWrite:false,side:T.FrontSide,
    vertexShader:`
      uniform float t;
      varying vec2 vUv;
      varying float vF;
      void main(){
        vUv=uv;
        float phase=float(gl_InstanceID)*91.37+t*9.77;
        vec3 p=position;
        p.x+=uv.y*uv.y*.019*sin(phase+uv.y*8.);
        p.z+=uv.y*.008*cos(phase*1.63+uv.y*3.);
        vec4 v=modelViewMatrix*instanceMatrix*vec4(p,1.);
        vec3 n=normalMatrix*mat3(instanceMatrix)*normal;
        vF=max(.0,dot(normalize(-v.xyz),normalize(n)));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying float vF;
      void main(){
        float heat=pow(smoothstep(.01,.91,vF),.52)*(1.-smoothstep(.55,1.,vUv.y));
        vec3 burn=mix(vec3(1.47,.16,.009),vec3(3.62,1.11,.189),heat);
        burn=mix(vec3(.08,.088,.23),burn,smoothstep(.025,.29,vUv.y));
        gl_FragColor=vec4(burn,(.29+.68*heat)*(1.-smoothstep(.74,1.,vUv.y)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.InstancedMesh(geo,mat,fires.length)
  mesh.name='Tapers of the register'
  mesh.frustumCulled=false
  root.add(mesh)
  const tmp=new T.Object3D()
  const glow=lanternGlow(root,fires.map(([x,y,z,s])=>[x,y+.061,z,s>1.2?.94*s:1.28*s,s>1.2?.177:.69]),45)
  return time=>{
    glow(time)
    mat.uniforms.t.value=time
    fires.forEach(([x,y,z,s],i)=>{
      const q=12.67*i+time*8.13
      const t=1+.106*Math.sin(q)+.044*Math.cos(q*1.53)
      tmp.position.set(x,y,z)
      tmp.scale.set(s,t*s,s)
      tmp.rotation.z=.151*Math.sin(.83*q)+.068*Math.sin(2.83*q)
      tmp.updateMatrix()
      mesh.setMatrixAt(i,tmp.matrix)
    })
    mesh.instanceMatrix.needsUpdate=true
  }
}

export function moisture(root) {
  const rand=dice(510)
  const pos=[],phase=[],size=[]
  for(let i=0;i<305;i++) {
    const area=i%3
    const z=[-13.7,-32.55,-49.75][area]
    pos.push((area===2?10:6)*(rand()-.5),.35+rand()*5.8,z+rand()*5.51-2.75)
    phase.push(rand()*7.68)
    size.push(.012+rand()*.023)
  }
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geom.setAttribute('p',new T.Float32BufferAttribute(phase,1))
  geom.setAttribute('scale',new T.Float32BufferAttribute(size,1))
  const mat=new T.ShaderMaterial({
    uniforms:{uTime:{value:0},uReveal:{value:0}},blending:T.AdditiveBlending,
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float uTime,uReveal;
      attribute float p,scale;
      varying float v;
      void main(){
        float t=uTime*.29+p;
        vec3 r=position+vec3(.195*sin(t*.611),.32*sin(t),.23*cos(t*1.34));
        vec4 pos=modelViewMatrix*vec4(r,1.);
        v=(.108+.071*sin(t*2.113))*(1.-smoothstep(6.,16.,-pos.z))*(1.+uReveal*.57);
        gl_Position=projectionMatrix*pos;
        gl_PointSize=clamp(scale*790./max(.32,-pos.z),1.,4.);
      }`,
    fragmentShader:`
      varying float v;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.913,.806,.633,v*(1.-smoothstep(.06,.5,d)));
      }`
  })
  const dust=new T.Points(geom,mat)
  dust.name='Limestone dust'
  root.add(dust)
  const drops=new T.InstancedMesh(new T.SphereGeometry(.013,5,3),new T.MeshStandardMaterial({color:0x8ea4ba,roughness:.22,metalness:.39}),18)
  const ripple=new T.InstancedMesh(new T.RingGeometry(.92,1,28),new T.MeshStandardMaterial({color:0x8799ad,roughness:.32,transparent:true,opacity:.32,depthWrite:false}),18)
  const temp=new T.Object3D()
  drops.frustumCulled=ripple.frustumCulled=false
  root.add(drops,ripple)
  return (t,ritual)=>{
    mat.uniforms.uTime.value=t
    mat.uniforms.uReveal.value=ritual
    for(let i=0;i<18;i++) {
      const x=(i%2?1:-1)*(2.533+.13*Math.sin(i*74.7)),z=-6.31-i*1.47
      const f=(t+i*1.618)%2.66
      temp.position.set(x,4.71-4.91*f*f,z)
      temp.scale.set(1,1+f*2.93,1)
      temp.rotation.set(0,0,0)
      temp.updateMatrix();drops.setMatrixAt(i,temp.matrix)
      const radius=(f>.98&&f<1.71)?.127*(f-.98):.00001
      temp.scale.setScalar(radius)
      temp.position.y=.021
      temp.rotation.x=-Math.PI/2
      temp.updateMatrix();ripple.setMatrixAt(i,temp.matrix)
    }
    drops.instanceMatrix.needsUpdate=ripple.instanceMatrix.needsUpdate=true
  }
}
