import * as THREE from 'three'
import {Mason,cos,sin,tau} from './masonry.js'

// First eight onsets in score.js. At 10.61 the empty crown answers the buried bell.
const onsets=[4.93,6.08,2.38,3.59,.12,1.26,7.24,8.57]
function swing(t,k){
  if(t<-.51||t>=5.4)return 0
  if(t<0)return .5+.5*cos(t*6.16)
  return Math.exp(-.78*t)*cos(t*(3.93+k*.045))
}

export function peal(root,bells,materials){
  const prototype=new THREE.Group()
  const b=new Mason(prototype,materials)
  b.lathe('bell',0,-1.78,0,[[.25,.51,.47],[.071,.87,.69],[0,1,.75],[.07,1.045,1.17],[.135,1.04,.93],[.185,.97,.74],[.22,.92],[.28,.88],[.33,.89,1.11],[.37,.815],[.57,.718],[.78,.65],[1.13,.59],[1.19,.62,1.06],[1.25,.6],[1.3,.56],[1.41,.49],[1.48,.25],[1.52,.17],[1.69,.125]],24,1,Math.PI,true)
  // Raised division marks follow the actual bell profile rather than a flat badge.
  const badge=(a,r)=>{
    const x=r*sin(a),y=.864+r*cos(a)
    const shell=(y<.78?.65+(.78-y)*.325:.65-(y-.78)*.1714)+.018
    return [x,y-1.78,Math.sqrt(shell*shell-x*x)]
  }
  for(let k=1;k<9;k++)for(let j=0;j<3;j++){
    const a=tau*k/9-.283+j*.189
    b.face('bell',badge(a,.201),badge(a+.189,.201),badge(a+.189,.255),badge(a,.255),1.38,1.27)
  }
  b.rod('bell',badge(0,.139),badge(Math.PI,.139),.019,1.19,7,.006)
  b.lathe('iron',0,-1.78,0,[[-.36,.034],[-.22,.145],[-.064,.126],[.01,.064],[1.47,.057]],9,.87,0,true)
  b.flush()
  const rig=new THREE.Group()
  rig.name='The eight bells of Orrel'
  const parts=prototype.children[0].children.map(({geometry,material},idx)=>{
    const mesh=new THREE.InstancedMesh(geometry,material,bells.length)
    mesh.name=idx===0?'Bells • chased bronze':'Bells • iron clappers'
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.castShadow=mesh.receiveShadow=true
    rig.add(mesh)
    return mesh
  })
  root.add(rig)
  const node=new THREE.Object3D()
  function pose(mode,time){
    for(let j=0;j<bells.length;j++){
      const {p,s,yaw}=bells[j]
      const t=mode==='ending'?time-onsets[j]:mode==='intro'&&j===4?time:10
      const scale=s*(1-.011*(j%4))
      node.position.fromArray(p)
      node.scale.setScalar(scale)
      node.rotation.set(.286*swing(t,j),yaw,0,'YXZ')
      node.updateMatrix()
      parts[0].setMatrixAt(j,node.matrix)
      node.rotation.x=.411*swing(t+.128,j)
      node.updateMatrix()
      parts[1].setMatrixAt(j,node.matrix)
    }
    for(const m of parts)m.instanceMatrix.needsUpdate=true
  }
  pose('',0)
  for(const m of parts){
    m.computeBoundingSphere()
    m.boundingSphere.radius+=2.47
  }
  let moving=false
  return (frame,d)=>{
    rig.visible=d<1070
    const active=frame.mode==='ending'||frame.mode==='intro'
    if(active||moving)pose(frame.mode,frame.elapsed||0)
    moving=active
    const t=frame.mode==='ending'?frame.elapsed-10.61:6
    return t>-.27&&t<5.62?Math.exp(-Math.abs(t)*1.16)*Math.min(1,(t+.27)*4.47):0
  }
}
