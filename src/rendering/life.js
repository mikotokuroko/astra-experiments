import * as T from 'three'
import {PLACES} from '../core/layout.js'
import {sin,cos,PI,TAU,clamp,mix,smooth,randomSource,hypot} from '../core/math.js'
import {pawContact} from '../dragon/legs.js'

// Contact darkening follows each articulated ankle and fades with weight.
// Rendered in the same linear colour space as the stones underneath.
function contactShadows(hero,root){
  const surface=new T.PlaneGeometry(1,1).rotateX(-PI/2)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`varying vec2 coord;varying float alpha;
    void main(){coord=uv*2.-1.;alpha=instanceColor.r;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;varying float alpha;
    void main(){float r=dot(coord,coord);float shade=(exp(-r*3.14)-.043)*(1.-smoothstep(.27,1.,r));
       gl_FragColor=vec4(.0012,.0015,.003,max(0.,shade)*alpha);}`
  })
  // Overall body, palm, four digit pads and four short claw shadows. All
  // pieces and the extra tread slices share one draw and use no maps.
  const pads=(hero.dragonFeet||[]).map(foot=>({
    foot, toes:[-1.5,-.5,.5,1.5].map(a=>pawContact(foot.name.startsWith('Hind'),a))
  }))
  const mesh=new T.InstancedMesh(surface,mat,10+pads.length*9),dummy=new T.Object3D()
  mesh.frustumCulled=false;mesh.name='Ankles • local occlusion';mesh.renderOrder=3;root.add(mesh)
  const tint=new T.Color(),p=new T.Vector3()
  let i=0
  function drop(x,y,z,w,h,alpha,yaw=0){
    if(alpha<.008)return
    dummy.position.set(x,y,z);dummy.rotation.y=yaw;dummy.scale.set(w,1,h)
    dummy.updateMatrix()
    mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,tint.setScalar(alpha));i++
  }
  function update(f){
    i=0
    const moving=f.mode==='descent'||f.mode==='ascent'
    const y=moving?f.player.y:PLACES[f.site].y
    const wt=(1-f.mount)*(1-smooth(0,.91,f.jump))
    if(wt>.05&&f.mode!=='reading'){
      const ground=f.heightAt
      const {x,z}=f.player
      const level=ground?.(x,z,true)??y
      const steps=ground&&x>24.54&&z> -740.57&&z< -732.08
      for(const foot of hero.heirFeet||[]){
        foot.getWorldPosition(p)
        const height=ground?.(p.x,p.z,true)??y
        const k=1-smooth(.1,.34,p.y-height)
        if(steps)drop(p.x,height+.021,p.z,.537,.371,.89*k*wt)
        else drop(p.x-.055*sin(f.actorYaw),height+.024,p.z-.055*cos(f.actorYaw),.54,.82,.91*k*wt,f.actorYaw)
      }
      if(steps){
        const nearest=-740.15+Math.round((z+740.15)/.32)*.32
        for(let j=-2;j<=2;j++){
          const u=nearest+.32*j
          const a=.535*wt*Math.exp(-7*(z-u)**2)
          drop(x,ground(x,u,true)+.019,u,1.59,.525,a)
        }
      }else drop(x,level+.022,z,1.87,1.35,.59*wt,f.actorYaw)
    }
    if(f.site!=='crypt'&&f.indoors<.001&&f.flight<.94){
      const w=1-smooth(.12,3.6,f.dragon.y-y)
      for(const {foot,toes} of pads){
        foot.getWorldPosition(p)
        const height=p.y-y,matrix=foot.matrixWorld,axis=matrix.elements
        const weight=w*(1-smooth(.2,.83,height))
        if(weight<.02)continue
        const yaw=Math.atan2(axis[8],axis[10])
        p.set(0,-.186,-.069).applyMatrix4(matrix)
        drop(p.x,y+.012,p.z,1.78,1.71,.98*weight,yaw)
        const contact=weight*(1-smooth(.195,.388,height))
        if(contact<.02)continue
        for(const [x,z,tipX,tipZ] of toes){
          const toeYaw=yaw-.89*x
          p.set(x,-.137,z).applyMatrix4(matrix)
          drop(p.x,y+.011,p.z,.411,.798,.83*contact,toeYaw)
          p.set(tipX,-.164,tipZ+.045).applyMatrix4(matrix)
          drop(p.x,y+.01,p.z,.217,.381,.79*contact,toeYaw)
        }
      }
      drop(f.dragon.x,y+.024,f.dragon.z,7.27,11.25,.72*w,f.yaw)
    }
    mesh.count=i;mesh.visible=i>0
    if(i){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
  }
  return update
}

// A flock of rooks with independently timed primary / secondary strokes.
function flock(root){
  const count=39,rng=randomSource(3105),attributes=[],indices=[]
  const g=new T.BufferGeometry(),p=[]
  for(let i=0;i<count;i++){
    const flock=i<24?0:1
    const bx=flock?-.93:1,offs=(i%24)*.45
    const seed=rng(),size=.7+.52*rng()
    function vertex(x,y,z,kind){
      p.push(x*size,y*size,z*size)
      attributes.push(seed,offs,bx,kind)
      return p.length/3-1
    }
    const beak=vertex(0,.01,-.34,0),tail=vertex(0,-.056,.39,0)
    for(const side of [-1,1]){
      const chest=vertex(side*.089,.018,-.045,0),back=vertex(side*.08,-.02,.19,0)
      const elbow=vertex(side*.36,.085,-.115,1),wrist=vertex(side*.38,.08,.139,1)
      const finger=vertex(side*.74,.06,.16,2),hind=vertex(side*.133,-.08,.37,0)
      indices.push(beak,chest,tail,chest,back,tail,back,hind,tail,chest,elbow,back,back,elbow,wrist,wrist,elbow,finger)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('bird',new T.Float32BufferAttribute(attributes,4));g.setIndex(indices)
  const material=new T.ShaderMaterial({
    uniforms:{time:{value:0},lift:{value:0}},side:T.DoubleSide,
    vertexShader:`attribute vec4 bird;uniform float time,lift;varying float depth;
    void main(){
      float seed=bird.x, a=time*(.109+.041*seed)+seed*.84+bird.y*.035;
      float h=seed*TAU2+bird.y*2.2;
      vec3 roost=bird.z>0.?vec3(45.,303.,638.):vec3(-87.,134.,-85.);
      float radius=(bird.z>0.?93.:113.)+seed*18.+bird.y*1.65;
      vec3 center=roost+vec3(sin(a)*radius+sin(h)*7.,sin(h)*4.3+seed*11.+8.*sin(a*3.)+lift*11.,cos(a)*radius+cos(h)*9.);
      vec3 off=position;
      float cycle=time*(14.+seed*4.6)+seed*74.;
      off.y+=bird.w*(.115*sin(cycle-bird.w*.79)*(.49+.51*sin(time*.9+seed))+.066);
      off.x*=1.-.07*bird.w*abs(cos(cycle));
      off.xz=mat2(sin(a),cos(a),-cos(a),sin(a))*off.xz;
      gl_Position=projectionMatrix*viewMatrix*vec4(center+off,1.);
      depth=gl_Position.w;
    }`.replace('TAU2','6.2831853'),
    fragmentShader:`varying float depth;
    void main(){gl_FragColor=vec4(mix(vec3(.027,.026,.036),vec3(.34,.41,.52),smoothstep(80.,1340.,depth)),1.);}`
  })
  const birds=new T.Mesh(g,material)
  birds.name='Rooks • two flocks';birds.frustumCulled=false;root.add(birds)
  return f=>{
    birds.visible=f.indoors<.01
    material.uniforms.time.value=f.time
    material.uniforms.lift.value=f.mode==='intro'?smooth(.15,.36,f.transition):0
  }
}
export function life(ctx,hero){
  const root=new T.Group()
  root.name='The living valley'
  const tracks=contactShadows(hero,root),rooks=flock(root)
  const fill=new T.PointLight(0xcaddff,0,14.3,1.85)
  fill.name='Cloud bounce';root.add(fill)
  const v=new T.Vector3()
  function update(f){
    tracks(f);rooks(f)
    const rider=f.mounted||f.mount>.18
    const anchor=rider?f.dragon:f.player
    v.copy(f.camera.position).sub(anchor).setY(0)
    v.normalize().multiplyScalar(rider?4.65:2.57)
    fill.position.copy(anchor).add(v)
    fill.position.y+=rider?7.1:3.32
    const bright=f.indoors>.1?1.26:rider?29:10.34
    fill.intensity=bright*(1-smooth(18,58,f.camera.position.distanceTo(anchor)))
  }
  return {root,update}
}
