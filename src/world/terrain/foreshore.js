import {cascades,patch,randomSource} from './geography.js'

// Sample the actual shoreline of the eroded field. A ridge runs roughly
// parallel to the water, then breaks into tilted splinters at one end.
// Keep long stretches of sand between them for a readable lake contour.
export function buildShoals(height,place){
  const rand=randomSource(0x38b90172)
  const between=(a,b)=>a+rand()*(b-a)
  const ridges=[],bench=[]
  function clear(x,z,w){
    if(Math.abs(x)<25+w||Math.abs(z)<30+w&&Math.abs(x)<305)return false
    if(Math.abs(x)<73+w&&Math.abs(z+749)<66+w||z>493&&Math.abs(x)<185+w)return false
    if(Math.abs(z)<36+w&&Math.abs(x)<65+w)return false
    return !cascades.some(f=>Math.abs(x-f.x)<61+w&&Math.abs(z-f.z)<45+w)
  }
  function add(x,z,width,hero=false){
    if(!clear(x,z,width*.76)||Math.abs(height(x,z))>1.6)return
    const dx=height(x-4,z)-height(x+4,z),dz=height(x,z-4)-height(x,z+4)
    const grade=Math.hypot(dx,dz)/8
    if(grade<.086||grade>.83)return
    if(ridges.some(r=>(r.x-x)**2+(r.z-z)**2<(.86*(width+r.width)+6)**2))return
    ridges.push({x,z,width})
    const yaw=Math.atan2(dx,dz)+between(-.32,.32),s=Math.sin(yaw),c=Math.cos(yaw)
    if(hero)bench.push({x,z,width,yaw})
    const flow=rand()>.5?1:-1
    const heightRatio=between(.32,.66)
    const pieces=hero?10:6
    for(let i=0;i<pieces;i++){
      const size=width*(i===0?1:i<3?between(.49,.84):between(.13,.42))
      const u=width*flow*(i===0?0:i===1?.54:i===2?-.42:between(-.57,1.18))
      const v=width*(i===0?-.132:i===1?-.32:i===2?.11:between(-.41,.33))
      const rx=x+c*u+s*v,rz=z-s*u+c*v,y=height(rx,rz)
      const h=size*heightRatio*between(.78,1.28)
      if(y<-.34*h||y>7+size*.57||!clear(rx,rz,size*.7))continue
      const angle=yaw+between(-.44,.37)+.17*flow*i
      // Sink the core in the surveyed bank even at the low-detail level.
      // The little satellite stones sit nearer the water.
      place(rx,y-h*between(.048,.225),rz,size,h,size*between(.44,.87),angle,between(-.33,.19),hero)
    }
  }
  for(const [x,z,w] of [[66,-77,16],[90,-52,13],[-106,-63,18],[-132,-79,11],[-80,89,13],[107,75,15],[115,-114,16],[-206,-113,15],[111,164,15],[-87,205,13]]){
    add(x,z,w,true)
  }
  const step=9
  for(let z=-1100;z<512;z+=step){
    for(let x=-478;x<468;x+=step){
      const a=height(x,z)
      for(const along of [true,false]){
        const b=along?height(x+step,z):height(x,z+step)
        if((a>0)===(b>0)||rand()>.43)continue
        const d=step*a/(a-b)
        if(patch(.015*x,.012*z)<.32)continue
        add(x+(along?d:0),z+(along?0:d),between(6.7,16.2))
      }
    }
  }
  // On the turn under the bridge, the banks are within a wingspan of
  // the pilot. Fracture the exposed lip between the larger slabs.
  for(const {x,z,width,yaw} of bench){
    for(let i=0;i<44;i++){
      const u=between(-1.58,1.76)*width,s=Math.sin(yaw),c=Math.cos(yaw)
      let rx=x+c*u,rz=z-s*u
      const h0=height(rx,rz)
      const slope=(height(rx-4*s,rz-4*c)-height(rx+4*s,rz+4*c))/8
      if(slope<.1)continue
      const v=h0/slope+between(-5.2,2.7)
      if(Math.abs(v)>width*.75)continue
      rx+=s*v;rz+=c*v
      const y=height(rx,rz)
      const w=.52+rand()**2*3.9,h=w*between(.42,.86)
      if(y<-.33*h||y>2.6||!clear(rx,rz,w*.8))continue
      place(rx,y-h*.095,rz,w,h,w*between(.56,1.25),yaw+between(-.49,.87),between(-.39,.43),false,true)
    }
  }
}

// A low-frequency mask for the water pass. Project each tilted stone
// onto the lake plane and soften the axes by the reach of its short wake.
// The red channel still carries the unmodified bathymetry.
export function lakeBed(values,n,stones){
  const data=new Uint8Array(values.length*2)
  for(let i=0;i<values.length;i++)data[i*2]=255*Math.min(1,Math.max(0,(15-values[i])/48))
  for(const {matrix} of stones){
    const a=matrix.elements,x=a[12],y=a[13],z=a[14]
    const halfHeight=Math.hypot(a[1],a[5],a[9])*.47
    if(y>halfHeight+1.5||y< -halfHeight)continue
    const strength=Math.min(1,(halfHeight+y)*.62+.29)
    const rx=1.54+Math.hypot(a[0],a[2])*.48
    const rz=1.54+Math.hypot(a[8],a[10])*.48
    const yaw=Math.atan2(-a[2],a[0]),s=Math.sin(yaw),c=Math.cos(yaw)
    const reach=1.54*Math.max(rx,rz),k=(n-1)*.5
    for(let j=Math.ceil((z-reach)/3);j<=(z+reach)/3;j++){
      for(let i=Math.ceil((x-reach)/3);i<=(x+reach)/3;i++){
        const dx=i*3-x,dz=j*3-z
        const u=(dx*c-dz*s)/rx,v=(dx*s+dz*c)/rz
        const d=u*u+v*v
        const index=((j+k)*n+i+k)*2+1
        data[index]=Math.max(data[index],255*strength*Math.min(1,1.38-.68*d))
      }
    }
  }
  return data
}
