import {clamp, ease, lerp, offset, TAU} from './masonry.js'
import {stud} from './fittings.js'

// The register is an openwork casting. Store its occlusion on the masonry
// while the branches are built, so the painted shadows follow every fork,
// survive the Blender export and add no per-frame lighting or draw calls.
export function reliefStone(b,z){
  const width=15,height=10.94,nx=192,ny=140,x0=-width/2,y0=.42
  const sx=width/nx,sy=height/ny,stride=nx+1
  const contact=new Float32Array(stride*(ny+1))
  function shadow(x,y,u,v,density,blur=.22){
    const left=Math.max(0,Math.floor((x-u-blur-x0)/sx))
    const right=Math.min(nx,Math.ceil((x+u+blur-x0)/sx))
    const bottom=Math.max(0,Math.floor((y-v-blur-y0)/sy))
    const top=Math.min(ny,Math.ceil((y+v+blur-y0)/sy))
    for(let i=left;i<=right;i++){
      const dx=Math.max(0,Math.abs(x0+i*sx-x)-u)
      for(let j=bottom;j<=top;j++){
        const dy=Math.max(0,Math.abs(y0+j*sy-y)-v)
        const amount=density*(1-ease(Math.sqrt(dx*dx+dy*dy)/blur))
        const idx=j*stride+i
        contact[idx]=Math.max(contact[idx],amount)
      }
    }
  }
  function cast(points,start,end){
    const n=points.length-1
    for(let i=0;i<n;i++){
      const a=points[i],c=points[i+1]
      const m=Math.ceil(Math.hypot(c.x-a.x,c.y-a.y)/sx)
      for(let j=0;j<m;j++){
        const k=j/m,r=lerp(start,end,(i+k)/n)
        const t=clamp(r/.19)
        shadow(lerp(a.x,c.x,k)+.044,lerp(a.y,c.y,k)+.083,0,0,.226+.504*t,.159+r*2.12)
      }
    }
  }
  function finish(){
    // Shared vertices hold continuous colour across the courses. The
    // mortar and broken stone faces are in the photographed surface.
    const field=b.parts.stone
    const first=field.verts.length/3
    for(let j=0;j<=ny;j++){
      const y=y0+j*sy
      for(let i=0;i<=nx;i++){
        const x=x0+i*sx
        const idx=j*stride+i
        const halo=Math.abs(Math.hypot(x,y-5.622)-4.38)
        const arch=1-.482*ease((Math.abs(x)-5.9)/.94)
        const tint=.591*arch*(1-.341*ease(1-halo/.237))*(1-contact[idx])
        field.verts.push(x,y,z)
        field.normals.push(0,0,1)
        field.uv.push(x/3,y/3)
        field.colors.push(tint,tint*(1-.085*contact[idx]),tint*(1-.158*contact[idx]))
        if(i&&j){
          const c=first+idx,a=c-1-stride
          field.faces.push(a,a+1,c,a,c,c-1)
        }
      }
    }
  }
  return {cast,shadow,finish,z}
}

// A projecting frame with a recessed tablet, an incised fillet and a
// raised lip. The outer chamfer is burnished while the step beneath has
// a deep bronze patina. The fixings pass through the wood to the wall.
export function tablet(b,relief,x,y,z,w,h,erased=false){
  const u=w/2,v=h/2,e=v*.4
  const path=[[-u+e,-v],[u-e,-v],[u,-v+e],[u,v-e],[u-e,v],[-u+e,v],[-u,v-e],[-u,-v+e],[-u+e,-v]]
  const p=path.map(([a,c])=>[a+x,c+y])
  const casing=[
    [-.096,-.147,'iron',.58],[-.096,-.074,'iron',.59],
    [-.08,-.049,'brass',.91],[-.059,-.046,'patina',.94],
    [-.045,-.038,'patina',.43],[-.037,.013,'brass',.67],
    [-.018,.047,'nacre',.81],[-.005,.048,'nacre',1.11],
    [.005,.034,'brass',.57],[.021,.038,'patina',.78],
    [.035,.017,'nacre',.91],[.035,-.011,'patina',.41]
  ]
  let last,prev
  for(const [d,k,m,c] of casing){
    const line=offset(p,d)
    if(last)for(let i=0;i<line.length-1;i++){
      b.face(m,[...last[i],z+prev],[...last[i+1],z+prev],[...line[i+1],z+k],[...line[i],z+k],c)
    }
    last=line;prev=k
  }
  b.sheet('iron',p,z,.57)
  relief.shadow(x+.035,y+.048,u+.011,v+.024,.647,.411)
  // Hand-chased scrolls grow from a pair of dark stone cabochons.
  for(const s of [-1,1]){
    const root=x+s*(u+.083)
    b.pole('iron',[root,y,relief.z-.038],[root,y,z+.009],.096,.54,9,.067)
    b.pole('patina',[root,y,z],[root,y,z+.036],.107,.87,12,.084)
    b.pole('nacre',[root,y,z+.037],[root,y,z+.044],.086,.91,12,.077)
    b.pole('iron',[root,y,z+.044],[root,y,z+.082],.071,.97,10,.046)
    b.pole('brass',[root,y,z+.082],[root,y,z+.099],.046,.79,10,0)
    for(const top of [-1,1]){
      const a=x+s*(u-e*.514),c=y+top*(v-e*.556)
      stud(b,a,c,z+.047,.027,'nacre')
      const side=top*s
      const cx=root+.123*s,cy=y+top*.167
      let prior=[root,y+top*.061,z+.002]
      for(let i=0;i<=12;i++){
        const t=i/12,angle=side*(t*TAU*1.049-1.57)
        const radius=.139-.119*t
        const next=[cx+radius*Math.cos(angle)*s,cy+radius*Math.sin(angle)*s,z-.025+.058*t]
        b.pole(i<6?'brass':'nacre',prior,next,.024-.011*t,.85,5)
        prior=next
      }
      const foot=[cx,y+top*.03,z-.016]
      const mid=[cx+.106*s,y+top*.055,z+.044]
      const tip=[cx+.294*s,y,z+.008]
      const inner=[cx+.122*s,y,z+.074]
      b.tri('nacre',foot,side<0?mid:inner,side<0?inner:mid,.76)
      b.tri('nacre',inner,side<0?mid:tip,side<0?tip:mid,1.19)
    }
    relief.shadow(root+s*.083,y+.064,.081,.131,.52,.244)
  }
  if(erased)for(let i=0;i<28;i++){
    const a=x-1.16+b.rand()*2.05,c=y-.192+b.rand()*.274
    b.pole('patina',[a,c,z+.002],[a+.121+b.rand()*.142,c+.071+b.rand()*.04,z+.002],.003,.42,3,.0004)
  }
}


// Hammered flutes twist the polished bark into the hollows of the roots.
// The small twigs share the plain, fine round profile from the masonry kit.
export function bough(b,points,start,end){
  if(start<.09){b.stem('nacre',points,start,end,.83,6);return}
  const count=start>.17?42:24
  const ribs=count/6
  const length=points.length-1
  let last,walk=0
  const phase=points[0].y*.631+points[0].x*4.7
  for(let i=0;i<=length;i++){
    const p=points[i],a=points[Math.max(0,i-1)],d=points[Math.min(length,i+1)]
    const dx=d.x-a.x,dy=d.y-a.y,m=1/(Math.hypot(dx,dy)||1)
    const u=i/length,r=lerp(start,end,u)
    walk+=p.distanceTo(a)
    const twist=phase+walk*1.37+.57*Math.cos(4*u+phase)
    const ring=[]
    for(let k=0;k<count;k++){
      const angle=k*TAU/count
      const vein=ribs*angle+twist
      const groove=(.5+.5*Math.sin(vein))**2
      const ridged=r*(1.033-.176*groove+.041*Math.sin(3*angle+walk*2.11+phase))
      const off=Math.cos(angle)*ridged
      const tip=[p.x-dy*m*off,p.y+dx*m*off,p.z+Math.sin(angle)*ridged]
      const shade=.935-.486*groove+.081*Math.sin(.83+angle*11+walk*7)
      ring.push({tip,shade})
    }
    if(last){
      for(let k=0;k<count;k++){
        const j=(k+1)%count
        const shade=.5*(ring[k].shade+last[j].shade)
        b.face('nacre',last[k].tip,last[j].tip,ring[j].tip,ring[k].tip,[shade,.98*shade,.93*shade+.027])
      }
    }
    last=ring
  }
}

// A shallow fold down the centre, a tapering tang at the stem and a tip
// turned out of plane. Both halves of the blade face into the chamber.
export function leaf(b,root,angle,length,width,turn){
  const c=Math.cos(angle),s=Math.sin(angle)
  let last
  for(let i=0;i<=6;i++){
    const t=i/6,bulge=Math.sin(t*Math.PI)**.85
    const f=length*t,w=width*bulge*(.54+.85*t)
    const bend=turn*length*t*t*.182
    const x=root.x+c*f-s*bend,y=root.y+s*f+c*bend
    const z=root.z+length*(.194*bulge+.224*t)
    const ridge=z+bulge*width*.615
    const blade=[[x+s*w,y-c*w,z-.176*w*turn],[x,y,ridge],[x-s*w,y+c*w,z+.176*w*turn]]
    if(last)for(let j=0;j<2;j++){
      const tone=(j===1?.957:.734)*(.76+.28*t)
      if(i===1)b.tri('nacre',last[j],blade[j],blade[j+1],tone)
      else if(i===6)b.tri('nacre',last[j],blade[j],last[j+1],tone)
      else b.face('nacre',last[j],blade[j],blade[j+1],last[j+1],tone)
    }
    last=blade
  }
}
