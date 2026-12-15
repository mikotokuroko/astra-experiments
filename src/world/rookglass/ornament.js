// Repeated forms in the Orrel estate: cleft wheel, lancet, clustered shaft, crocketed finial.
import { pi,tau,sin,cos,archLine,mul,tint } from './masonry.js'

export const ochre=tint(0xb59768),cold=tint(0x9eafbc), oxide=tint(0x61837b)

export function seal(b,x,y,z,r,metal='gold',heavy=false) {
  const gap=.054,step=tau/9,d=heavy?r*.063:0
  for(let i=0;i<9;i++) {
    const t=i*step,a=t-step/2+gap,e=t+step/2-gap,m=i?metal:'restored'
    b.ring(m,x,y,z,r*.69,r*.18,d,.94,4,a,e)
    if(heavy) {
      b.ring(m,x,y,z,r*.94,r*.042,d*.7,1,4,a-.03,e+.03)
      const u=sin(t),v=cos(t),w=r*.055
      b.face(m,[x+r*.465*u,y+r*.465*v,z],[x+r*.675*u+w*v,y+r*.675*v-w*u,z],[x+r*.675*u-w*v,y+r*.675*v+w*u,z],null,.96)
      b.rod(m,[x+u*r*.76,y+v*r*.76,z],[x+u*r*.76,y+v*r*.76,z+d*.9],w,1,6,.001)
    }
  }
  if(heavy) {
    for(const s of [-1,1]){
      const pts=[[0,.53],[.08,.152],[.184,.019],[.283,.04],[.442,.212],[.376,.018],[.262,-.132],[.079,-.226],[0,-.536]]
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],c=pts[i]
        b.rod(metal,[x+r*s*a[0],y+r*a[1],z+d*.25],[x+r*s*c[0],y+r*c[1],z+d*.25],r*.018,1.08,4)
      }
    }
  }else b.ring(metal,x,y,z,r*.27,r*.038,d*.6,.78,20)
  b.face(metal,[x,y-r*.24,z],[x+r*.087,y,z],[x,y+r*.24,z],[x-r*.087,y,z],1)
}

// A rose made from nine paired ovals, petal tracery and hand-coloured fanlights.
// The pale metal inlay fills the north division after the release.
export function rose(b,x,y,z,r,lux=1,ornate=true) {
  const s=r/5,segments=ornate?72:36
  b.ring('ashlar',x,y,z,r,.105*r,.31*r,.82,segments)
  b.ring('ashlar',x,y,z+.14*r,r*1.06,.08*r,.065*r,1.12,segments)
  b.ring('brass',x,y,z+.08*r,r*.942,.042*r,.052*r,.88,segments)
  b.ring('ashlar',x,y,z+.08*r,r*.405,.047*r,.058*r,1,segments/2)
  const glassDepth=z+.015*s, edge=z+.048*r
  const rim=[]
  for(let i=0;i<segments;i++){
    const a=tau*i/segments
    rim.push([x+sin(a)*r,y+cos(a)*r])
  }
  b.pane(rim,x,y,glassDepth,2*r,2*r,lux*1.26,5)
  for(let j=0;j<9;j++) {
    const t=tau*j/9,u=sin(t),v=cos(t)
    const ox=x+u*r*.69,oy=y+v*r*.69
    const curveW=[],curveN=[]
    const count=ornate?18:12
    for(let i=0;i<=count;i++){
      const a=tau*i/count
      curveW.push([ox+r*(u*cos(a)*.269+v*sin(a)*.193),oy+r*(v*cos(a)*.269-u*sin(a)*.193)])
      curveN.push([ox+r*(u*cos(a)*.239+v*sin(a)*.164),oy+r*(v*cos(a)*.239-u*sin(a)*.164)])
    }
    b.band('ashlar',curveW,curveN,edge,.048*r,1)
    b.ring('brass',ox,oy,edge+.032*r,r*.082,r*.018,0,1,12)
    if(ornate){
      const theta=t+pi/9
      b.ring('ashlar',x+sin(theta)*r*.84,y+cos(theta)*r*.84,edge,r*.088,r*.022,.042*r,.9,12)
      for(const side of [-1,1]) {
        const a=t+side*.17
        b.rod('iron',[x+r*.17*u,y+r*.17*v,edge],[x+r*.932*sin(a),y+r*.932*cos(a),edge],r*.007,.83,4)
      }
    }
  }
  seal(b,x,y,z+.133*r,r*.409,'gold',true)
}

// Deep stone returns, a darker inner archivolt and a proud hood mould.
export function archway(b,x,y,z,r,spring,h,t,d,details=true) {
  const ends=[-1,1]
  for(const sign of ends) {
    const cx=x+sign*(r+t/2)
    b.box('stone',cx,y+spring/2,z,t,spring,d,.57,.92)
    b.box('ashlar',cx,y+.45*t,z,t*1.24,.9*t,d+.34*t,.63,.89)
    b.box('ashlar',cx,y+spring-.2*t,z,t*1.24,.4*t,d+.24*t,.79,1.08)
  }
  const n=details?15:8
  b.arch('ashlar',x,y+spring,z,r,h,t,d,.93,n,.21)
  for(const sign of ends) {
    const front=z+sign*(d*.5+.018*t)
    if(!details && sign<0) continue
    b.arch('ashlar',x,y+spring,front,r+.01*t,h+.01*t,t*.136,.19*t,1.05,n)
    b.arch('ashlar',x,y+spring,front,r+.823*t,h+.823*t,t*.22,.22*t,1.04,n)
    if(details){
      b.arch('darkStone',x,y+spring,front,r+.301*t,h+.301*t,t*.198,.06*t,.75,n)
      b.arch('ashlar',x,y+spring,front+.05*t*sign,r+.39*t,h+.39*t,t*.089,.124*t,1.18,n)
      b.arch('brass',x,y+spring,front+.018*t*sign,r+.685*t,h+.685*t,t*.051,.115*t,.84,n)
      const outside=archLine(x,y+spring,r+t*.82,h+t*.82,n)
      const inside=archLine(x,y+spring,r+t*.13,h+t*.13,n)
      for(let i=1;i<outside.length-1;i++) {
        b.rod('ashlar',[...inside[i],front],[...outside[i],front],.013*t,.38,4)
      }
      b.taper('ashlar',x,y+spring+h-t*.2,front,.42*t,.16*t,t*1.37,.7*t,.24*t,.76,1.17)
      for(const side of ends){
        for(const off of [.095,.42,.92]) {
          const px=x+side*(r+t*off),rad=t*(off===.42?.09:.135)
          b.shaft('ashlar',px,y+.65*t,front,rad,spring-1.02*t,.98,8)
          b.lathe('ashlar',px,y+spring-t*.66,front,[[0,rad],[.09*t,rad*1.4],[.21*t,rad*1.95],[.27*t,rad*1.89]],8,1.07)
        }
      }
    }
  }
}

export function pinnacle(b,x,y,z,s=1,h=8,style=1) {
  b.box('ashlar',x,y+s*.22,z,s*1.09,s*.44,s*1.09,.64,1.06)
  b.taper('stone',x,y+s*.44,z,s*.83,s*.83,h*.305,s*.76,s*.76,.7,.93)
  const t=y+s*.44+h*.305
  b.box('ashlar',x,t,z,s*.95,s*.232,s*.95,1.09)
  b.taper(style?'roof':'ashlar',x,t+s*.11,z,s*.91,s*.91,h*.594,.02,.02,.73,1.03)
  if(style>1){
    for(const dx of [-1,1]) for(const dz of [-1,1]){
      b.rod('ashlar',[x+dx*s*.415,t+s*.18,z+dz*s*.415],[x,t+h*.607,z],s*.045,1.11,4,s*.015)
      b.shaft('ashlar',x+dx*s*.36,y+s*.36,z+dz*s*.36,s*.089,h*.32,1.04,5)
    }
    b.lathe('gold',x,t+h*.545,z,[[0,s*.1],[s*.19,s*.088],[s*.32,s*.162],[s*.46,s*.073],[h*.183,.005]],7,1.15)
  }
}

// The four grades of tracery keep small high windows inexpensive.
export function windowBay(b,x,y,z,w,h,grade=1,illum=.38,frame='ashlar',scene=null) {
  const r=w/2,peak=Math.min(h*.475,w*.68),stem=h-peak,t=w*.087
  const n=grade<1?3:grade<2?5:9
  const [px,py,pz]=b.xyz(x,y,z)
  const hash=sin(px*3.713+py*8.161+pz*5.211)
  const lit=typeof illum==='number',colored=grade>2
  const cell=colored?(scene??(hash<0?3:4)):lit?(hash<.21?0:1):2
  const tint=colored?1.17+.19*hash:lit?(.34+1.32*illum)*(.94+.18*hash):.51+.19*hash
  const shape=[[x-r,y],...archLine(x,y+stem,r,peak,n),[x+r,y]]
  b.pane(shape,x,y+h/2,z+t*.11,w,h,tint,cell)
  const f=z+t*.36
  if(grade>0){
    b.arch(frame,x,y+stem,f,r,peak,t,t*1.25,.92,n,.16)
    b.box(frame,x,y,z+t*.37,w+t*3,t*1.12,t*2,.89,1.08)
    for(const sign of [-1,1]) {
      b.box(frame,x+sign*(r+t*.5),y+stem*.5,f,t,stem,t*1.25,.69,1.04)
    }
  }else {
    b.panel(frame,x,y,f,w+t*2,t,.87)
  }
  if(grade<2){
    if(grade>0) {
      b.panel('iron',x,y+(h-.25*t)*.5,z+t*.178,t*.52,h-.25*t,.86)
      b.panel('iron',x,y+stem*.63,z+t*.19,w,t*.42,.92)
    }
    return
  }
  const openings=grade>2?3:2,r2=r/openings
  for(let i=0;i<openings;i++) {
    const px=x-r+(i*2+1)*r2
    b.arch(frame,px,y+stem-t*.67,f,r2-.37*t,r2*1.21,t*.61,t*.72,.94,5)
    if(i>0)b.box(frame,px-r2,y+stem*.5,f,t*.69,stem,t*.86,.79,.98)
  }
  for(let j=1;j<4;j++) b.panel('iron',x,y+stem*j*.25,z+t*.184,w,t*.28,.86)
  b.ring(frame,x,y+stem+peak*.49,f,r*.21,r*.063,t*.72,.92,14)
  b.arch(frame,x,y+stem,z+t*1.12,r+t*.82,peak+t*.82,t*.47,t*.46,1.13,n)
  for(const side of [-1,1]){
    b.shaft(frame,x+side*(r+t*.7),y,f+t*.67,t*.47,stem,1,7)
    b.box(frame,x+side*(r+t*.7),y+stem,f+t*.67,t*1.86,t*.81,t*1.73,1.13)
  }
}

export function crenels(b,x,y,z,width,pitch=2.6,h=1.25,d=1.16,irregular=false) {
  const n=Math.max(1,Math.round(width/pitch)),step=width/n
  for(let i=0;i<n;i++){
    const cx=x+(i-(n-1)/2)*step,hi=irregular&&b.rand()<.12?h*.31:h
    b.box('stone',cx,y+hi/2,z,step*.585,hi,d,.68,.91)
    b.box('ashlar',cx,y+hi,z,step*.63,.16,d+.12,1.04)
  }
}
export function balustrade(b,x,y,z,w,h=1.22,detail=true,finials=true) {
  const n=Math.max(1,detail?Math.ceil(w/2.8):Math.round(w/2.8))
  b.box('iron',x,y+h,z,w,.085,.104,.93)
  b.box('brass',x,y+h+.05,z,w,.032,.096,1)
  b.box('iron',x,y+.19,z,w,.067,.079,.95)
  for(let i=0;i<=n;i++){
    const a=x-w/2+w*i/n
    b.box('iron',a,y+h/2,z,.103,h+.065,.103,1)
    if(!detail)continue
    if(finials)b.lathe('brass',a,y+h,z,[[0,.061],[.11,.108],[.239,.021]],6)
    if(!i)continue
    // Each curve springs from a picket. Hold its apex just under the
    // handrail even on short or narrow sections of the oriel.
    const bars=Math.max(3,Math.round(w/n/.434)),step=w/n/bars
    const rise=Math.min((h-.16)*.59,step*.72)
    const spring=h-rise-.044
    for(let k=0;k<bars;k++){
      const post=a-k*step
      if(k)b.box('iron',post,y+(h+.15)*.5,z,.043,h-.15,.041,.91)
      b.arch('iron',post-step*.5,y+spring,z,step*.5-.009,rise,.025,.039,.94,3)
    }
  }
}
