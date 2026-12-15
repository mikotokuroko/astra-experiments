import {V,TAU,clamp,mix,bell,smooth,colour} from './mesh.js'

// The two main horns share a growth curve. The older break runs across
// the left horn at an angle, leaving a jagged lip around the darker core.
export function crownHorn(work,side) {
  const broken=side<0,s=work.surface('horn')
  const centre=t=>V(side*(.344+.442*t+.112*Math.sin(4.41*t)+.022*Math.sin(8.2*t)),
    .231+.488*t+.127*Math.sin(5.46*t)+.321*t**4,-.411+1.71*t**1.12)
  const facets=40,layers=broken?77:93
  const start=s.positions.length/3
  const fringe=[]
  const dir=V(),across=V(),up=V()
  function crack(a){
    const chip=bell(14*Math.sin(.5*(a-.76)))+.78*bell(22*Math.sin(.5*(a-4.62)))
    const lip=bell(12*Math.sin(.5*(a-2.53)))+.73*bell(18*Math.sin(.5*(a-.19)))
    return .737+.024*Math.cos(a+.7)+.013*Math.sin(5*a)+.006*Math.cos(13*a)+.053*lip-.034*chip
  }
  const weather=colour(0x887359),pale=colour(0xe1c498)
  s.grid(facets,layers,(u,v,i,j)=>{
    const a=u*TAU,edge=broken?crack(a):1
    const t=v*mix(broken?.737:1,edge,smooth(.66,1,v))
    const p=centre(t)
    dir.subVectors(centre(t+.002),centre(Math.max(0,t-.002))).normalize()
    across.set(dir.z,0,-dir.x).normalize()
    up.crossVectors(dir,across)
    const flute=a+side*(.694*t+.092*Math.sin(5.7*t))
    const stripe=Math.cos(6*flute)+.52*Math.sin(11*flute-.35)+.19*Math.cos(15*flute)
    const wave=TAU*(t*12.25+.143*Math.sin(t*16.1)-.15*Math.cos(a+.28)+.04*stripe)
    const growth=(.5+.5*Math.cos(wave))**4
    const welt=(.5+.5*Math.cos(wave-1.57))**2
    const fold=(.5+.5*Math.sin(6*flute+1.25))**5
    const chip=broken?bell((a-2.33-.104*Math.sin(15*v))/.17)*smooth(.59,.78,t):0
    const scale=.199*(1-t)**.845+.0021
    const r=scale*(1.02+.061*stripe+.055*welt-.104*growth-.044*fold-.137*chip)
    p.addScaledVector(across,Math.cos(a)*r).addScaledVector(up,Math.sin(a)*r*1.054)
    const fade=smooth(.094,1,t)
    const tint=colour(0x25232a).lerp(weather,fade**1.91)
    const abrasion=broken?smooth(.9,.99,v):smooth(.874,1,v)
    tint.lerp(pale,.26*abrasion).multiplyScalar(
      (.91+.16*stripe+.14*welt-.43*growth-.32*fold-.36*chip)*(.72+.28*smooth(0,.13,v)))
    s.vert(p,tint,u*2,t*3.18)
    if(j===layers)fringe.push(p)
  },false,true)
  const cap=s.vert(centre(0),colour(0x2c2931),.5,.5)
  for(let i=0;i<facets;i++)s.idx.push(cap,start+i+1,start+i)
  if(!broken){
    const tip=s.vert(centre(1.002),colour(0xb4a38e),.5,3.19)
    const row=start+layers*(facets+1)
    for(let i=0;i<facets;i++)s.idx.push(tip,row+i,row+i+1)
    return
  }
  // Keep the cut on its own smoothing group. Nested fracture rings
  // taper into a dark axial fissure. All rim vertices meet the shell.
  const rows=[[1,0,0x65503a],[.88,.002,0xbaa47f],[.73,-.003,0x907958],
    [.655,-.005,0xc2ab82],[.49,-.014,0x5b4b3e],[.34,-.017,0x7d674a],[.13,-.028,0x3b3028]]
  const origin=centre(.734),end=s.positions.length/3
  dir.subVectors(centre(.75),centre(.72)).normalize()
  s.grid(facets,rows.length-1,(u,v,i,j)=>{
    const [r,depth,base]=rows[j],a=u*TAU
    const grain=.79+.18*Math.sin(14*a-2*v)+.17*Math.cos(9*a+1.7*v)+.158*Math.cos(5*a)
    const p=origin.clone().lerp(fringe[i],r)
    p.addScaledVector(dir,depth+.009*Math.sin(4.2*v)*Math.cos(8*a)*v)
    const light=1-.49*bell(17*Math.sin(.5*(a-.76)))
    s.vert(p,colour(base,clamp(grain*light,.22,1.3)),.5+.44*r*Math.cos(a),.5+.44*r*Math.sin(a))
  },false,true)
  const core=s.vert(origin.addScaledVector(dir,-.036),colour(0x241d1a),.5,.5)
  const lip=end+(rows.length-1)*(facets+1)
  for(let i=0;i<facets;i++)s.idx.push(core,lip+i,lip+i+1)
}
