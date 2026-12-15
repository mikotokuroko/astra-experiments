// Original fir silhouettes and radial boughs. The atlas stores local light,
// hue variation, a bark mask and coverage, all as linear data.
import { savePNG } from './terrain/png.mjs'
import { randomSource,clamp } from '../src/world/terrain/geography.js'
const rand=randomSource(0xad81c3d1)
const height=1536,side=2304,cell=384,crown=1088
const image=new Uint8Array(side*height*4)
let lower=0,upper=side,top=0,bottom=crown
function stroke(x,y,u,v,r,lum,hue,wood){
  const xMin=Math.max(lower,Math.floor(Math.min(x,u)-r-1))
  const xMax=Math.min(upper-1,Math.ceil(Math.max(x,u)+r+1))
  const yMin=Math.max(top,Math.floor(Math.min(y,v)-r-1))
  const yMax=Math.min(bottom-1,Math.ceil(Math.max(y,v)+r+1))
  const dx=u-x,dy=v-y,inv=1/Math.max(.001,dx*dx+dy*dy)
  for(let j=yMin;j<=yMax;j++)for(let i=xMin;i<=xMax;i++){
    const t=clamp(((i-x)*dx+(j-y)*dy)*inv)
    const a=i-x-t*dx,b=j-y-t*dy
    const opacity=clamp(r+.56-Math.sqrt(a*a+b*b))
    if(opacity<=0)continue
    const idx=(j*side+i)*4
    const alpha=image[idx+3]/255
    const w=opacity+alpha*(1-opacity)
    const f=opacity/w
    image[idx]=Math.round(image[idx]*(1-f)+255*clamp(lum)*f)
    image[idx+1]=Math.round(image[idx+1]*(1-f)+255*clamp(hue)*f)
    image[idx+2]=Math.round(image[idx+2]*(1-f)+255*wood*f)
    image[idx+3]=Math.round(w*255)
  }
}

function tuft(x,y,ang,length,brightness,wind) {
  const hue=rand(),dy=Math.sin(ang),dx=Math.cos(ang)
  const endX=x+dx*length,endY=y+dy*length
  stroke(x,y,endX,endY,1.25,brightness*.79,hue,0)
  for(let k=0;k<length*.77+3;k++){
    const t=rand(),l=(.38+.91*rand())*(5.3+wind*4.1)*(1-.46*t)
    const a=ang+(k%2===0?1:-1)*(.45+rand()*.82)
    const u=x+dx*length*t,v=y+dy*length*t
    stroke(u,v,u+l*Math.cos(a),v+l*Math.sin(a),.66+.45*rand(),brightness*(.68+.46*rand()),hue,0)
  }
}

function profile(type) {
  lower=type*cell+7
  upper=(type+1)*cell-7
  const center=type*cell+cell*.5
  const stemX=t=>center+Math.sin(t*7+type)*3+t*t*(type-1.5)*8
  for(let k=0;k<100;k++){
    const t=k*.01
    stroke(stemX(t),11+t*1061,stemX(t+.01),11+(t+.01)*1061,1.4+t*8,.235+.035*rand(),rand(),1)
  }
  const whorls=[22,25,20][type]
  const skirt=[.82,.85,.82,.74][type]
  for(let w=whorls;w>=0;w--){
    const h=w/whorls
    const y0=41+h*skirt*1020
    const radius=(5+163*Math.pow(h,type===0?.83:1.04))*(.74+.26*rand())*(type===2?.88:1)
    const count=3+Math.floor(rand()*4)
    for(let j=0;j<count;j++){
      const angle=j*2*Math.PI/count+w*2.399+.3*rand()
      const sign=Math.cos(angle)>0?1:-1
      const reach=radius*(.75+.25*rand())*Math.cos(angle)
      const bg=.088+rand()*.27+.16*(1-h)+.14*Math.sin(angle)
      const drop=(.21+.37*rand()+.21*Math.sin(angle))*radius+2
      const y=y0+rand()*28-14
      const x=stemX(y/1061)
      const bare=h>.63&&rand()>.9
      const endLuma=.12+.16*rand()
      for(let k=0;k<14;k++){
        const t=k/14,b=(k+1)/14
        const at=t=>y+t*drop+Math.sin(t*3.14159)*radius*.12
        stroke(x+t*reach,at(t),x+b*reach,at(b),2.67*(1-t)+.4,endLuma,.51,1)
        if(bare||t<.03)continue
        const tufts=1+(rand()>.82?1:0)
        for(let m=0;m<tufts;m++) {
          const z=t+rand()/14
          const a=sign>0?.43+rand()*1.76:1.23+rand()*1.56
          const len=(.35+.65*rand())*(6+12*h+radius*.08)*(1.19-.43*t)
          tuft(x+reach*z,at(z),a,len,bg+.22*t+.12*rand(),.31)
        }
        if(rand()>.18)tuft(x+reach*t,at(t),-1.56+1.8*sign*rand(),8+rand()*18,bg+.38*rand(),.09)
      }
      if(!bare)tuft(x+reach,y+drop,sign>0?-.29:3.54,9+rand()*13,bg+.37,.2)
    }
  }
  for(let j=0;j<18;j++){
    const a=j/22
    tuft(stemX(a*.05),21+a*49,-1.58+(j%2===0?-1:1)*(.43+rand()*.85),6+rand()*8,.65+rand()*.23,.15)
  }
}

// The sprays are drawn from their woody heels to their leading shoots.
// Keep air between pairs of twigs, so overlapping branches stay porous.
function spray(type) {
  lower=type*cell+8
  upper=(type+1)*cell-8
  top=crown+7
  bottom=height-7
  const cx=type*cell+cell*.5,base=height-9
  const curve=t=>cx+Math.sin(t*Math.PI)*(type%2===1?21:-13)
  for(let k=0;k<40;k++){
    const t=k/40,b=(k+1)/40
    stroke(curve(t),base-404*t,curve(b),base-404*b,6*(1-t)+.7,.24+.14*t,.5,1)
  }
  for(let k=0;k<15;k++)for(const dir of [-1,1]){
    const t=.048+(k+rand())*.056
    const x=curve(t),y=base-404*t
    const span=(1-Math.pow(t,1.39))*(73+rand()*89)*(type===1?.83:1)
    const lean=span*(.48+.59*rand())
    const light=.08+.26*rand()+.29*t
    const tip=r=>y-r*lean-.15*span*Math.sin(r*2.85)
    const n=5+Math.floor(span/28)
    for(let j=0;j<n;j++){
      const r=j/n,b=(j+1)/n
      const px=x+dir*r*span,py=tip(r)
      stroke(px,py,x+dir*b*span,tip(b),2.71*(1-r)+.56,.21,.46,1)
      const a=-1.57+dir*(.47+rand()*.96)
      const l=(.52+.72*rand())*(32-13*r)
      tuft(px,py,a,l,light+.25*r,.73)
      if(j%2)tuft(px,py,a-1.1*dir,l*.82,light+.39*r,.68)
    }
    tuft(x+dir*span,tip(1),-1.5+dir*.73,13+rand()*8,light+.34,.72)
  }
  for(let k=0;k<31;k++)tuft(curve(k/31),base-403*k/31,-.79-rand()*1.42,12+rand()*15,.29+.43*rand(),.61)
}
// Bare upper snags stand above the living forest. Boughs split under
// snow load and end in a spray of fine branchlets.
function snag(type){
  lower=type*cell+8
  upper=(type+1)*cell-8
  const cx=type*cell+cell*.5
  const trunk=t=>cx-27+47*t+Math.sin(14.1*t)*8
  for(let j=0;j<100;j++){
    const h=j/100
    stroke(trunk(h),1065-1022*h,trunk(h+.01),1065-1022*(h+.01),12-9.4*h,.57,.4,1)
  }
  for(let b=0;b<51;b++){
    const h=.23+rand()*.73,x=trunk(h),y=1065-1022*h
    const side=rand()<.5?1:-1
    const reach=side*(33+rand()*122)*(1.27-h)
    let px=x,py=y
    for(let j=1;j<=5;j++){
      const t=j/5
      const u=x+reach*t+rand()*7,v=y+(t*(.52-h)*134+Math.sin(t*2.9)*18)+rand()*17
      stroke(px,py,u,v,4.1*(1-t)+1.1,.52,.4,1)
      if(j>1)stroke(px,py,px+side*rand()*41,py-23+rand()*58,1.18,.59,.38,1)
      px=u;py=v
    }
  }
}

function leaves(x,y,w,h,lum){
  const buds=6+Math.floor(rand()*9)
  for(let j=0;j<buds;j++){
    const a=rand()*Math.PI*2,r=Math.sqrt(rand())
    const u=x+Math.cos(a)*w*r,v=y+Math.sin(a)*h*r
    const tone=lum*(.79+.38*rand())
    for(let i=0;i<33;i++){
      const r=rand()*11,a=rand()*Math.PI*2
      const x=u+Math.cos(a)*r,y=v+Math.sin(a)*r*1.42
      stroke(x,y,x+rand()*4-2,y+1+rand()*3,1.02+rand()*.64,tone*(.69+.5*rand()),rand(),0)
    }
  }
}

// A few pale birches along the tarn, sheltered from the exposed treeline.
// Recursive limbs divide and carry separate sprays of small leaves.
function birch(type){
  lower=type*cell+8
  upper=(type+1)*cell-8
  const cx=type*cell+cell*.5
  const trunk=t=>cx+Math.sin(6.7*t)*14+t*25*(type===4?1:-1)
  const bark=(x,y,u,v,r)=>stroke(x,y,u,v,r,.46+rand()*.31,.37+rand()*.47,1)
  const crown=[]
  function fork(x,y,dx,dy,depth,light){
    // Roll the outer forks inward before adding their leaves. The air
    // around each crown keeps neighbouring silhouettes out of its mipmaps.
    const offset=x+dx-cx
    const u=Math.abs(offset)>101?cx+Math.sign(offset)*(101+37*Math.tanh((Math.abs(offset)-101)/37)):x+dx
    const v=y+dy<116?116-41*Math.tanh((116-y-dy)/41):y+dy
    bark(x,y,u,v,depth*1.25+.61)
    if(!depth){
      crown.push([u,v,15+rand()*16,19+rand()*27,light])
      return
    }
    fork(u,v,dx*.58+rand()*30-14,dy*(.55+rand()*.27),depth-1,light+.07)
    fork(u,v,dx*.31+rand()*54-27,dy*(.25+rand()*.42)-14,depth-1,light+.05)
  }
  for(let j=0;j<100;j++){
    const h=j/100
    bark(trunk(h),1062-940*h,trunk(h+.01),1062-940*(h+.01),10.6-9.4*h)
  }
  for(let b=0;b<37;b++){
    const h=.27+.67*rand(),x=trunk(h),y=1062-940*h
    const spread=(.45+rand()*.56)*(56+Math.sin((h-.2)*4.2)*52)
    const dx=spread*Math.cos(b*2.3999)
    fork(x,y,dx*.71,-18-rand()*63,2,.21+rand()*.28+.17*h)
  }
  for(const [x,y,w,h,light] of crown)leaves(x,y,w,h,light)
}

function broadSpray(type){
  const bare=type===3
  lower=type*cell+8
  upper=type*cell+(bare?187:376)
  top=crown+8
  bottom=height-8
  const cx=type*cell+(bare?96:192)
  const stem=t=>cx+Math.sin(t*5.1)*(bare?8:13)
  const base=height-9
  for(let j=0;j<21;j++){
    const t=j/21,r=(j+1)/21
    stroke(stem(t),base-391*t,stem(r),base-391*r,(bare?4.1:6.6)*(1.-t)+.8,.31+.26*t,.55,1)
  }
  for(let j=0;j<(bare?9:24);j++){
    const t=(j+.81*rand()+.11)/(bare?9:24)
    const x=stem(t),y=base-t*381
    const sign=j%2?1:-1
    const span=sign*(.24+Math.sin(t*2.82)*.74)*(.49+.51*rand())*(bare?77:125)
    const u=x+span,v=Math.max(bare?1101:1164,y-16-rand()*63)
    const s=x+span*.43,q=y+.35*(v-y)+rand()*24-13
    stroke(x,y,s,q,3.2-1.01*t,.37,.52,1)
    stroke(s,q,u,v,2.17-1.31*t,.37,.52,1)
    if(bare)stroke(s,q,s+span*.32,q-35*rand(),1.27,.4,.52,1)
    else{
      leaves(u,v,15+rand()*23,20+rand()*21,.22+.42*rand()+.19*t)
      if(j%3===0)leaves(s,q,27,28,.18+.27*rand()+.21*t)
    }
  }
}

// The last half of the snag cell carries a seamless strip of ridged bark.
// This reuses the atlas and texture sample already needed by the branches.
function bark() {
  const w=160,h=412
  const channel=(nx,ny)=>{
    const grid=Float32Array.from({length:nx*ny},rand)
    return (x,y)=>{
      const u=x*nx/w,v=y*ny/h,i=Math.floor(u),j=Math.floor(v)
      const f=u-i,g=v-j
      const a=(i%nx+nx)%nx,b=(a+1)%nx
      const c=(j%ny+ny)%ny*nx,d=(c+nx)%(ny*nx)
      return (grid[c+a]*(1-f)+grid[c+b]*f)*(1-g)+(grid[d+a]*(1-f)+grid[d+b]*f)*g
    }
  }
  const warp=channel(5,6),ridges=channel(24,8),plates=channel(31,26)
  const splits=channel(53,31),moss=channel(9,11),lenticels=channel(6,69)
  for(let j=-9;j<h+9;j++)for(let i=-9;i<w+9;i++){
    const x=i+10.3*warp(i,j)+2.54*moss(i,j)+.57*rand()
    const key=4*(side*(crown+18+j)+3*cell+208+i)
    const grain=ridges(x,j), split=splits(x,j),plate=plates(x,j)
    const crease=clamp((.34-split)*5)+clamp((.31-grain)*3.4)
    const shade=.12+.32*grain+.36*plate+.12*split+.18*rand()-.23*crease
    image[key]=clamp(shade)*255
    image[key+1]=clamp(.67*moss(x,j)+.33*plate)*255
    image[key+2]=clamp(lenticels(i,j+7.5*warp(i,j))+.22*(rand()-.5))*255
    image[key+3]=255
  }
}

for(let i=0;i<3;i++)profile(i)
snag(3)
birch(4)
birch(5)
for(let i=0;i<3;i++)spray(i)
for(let i=3;i<6;i++)broadSpray(i)
bark()
// Expand the edge colours without changing coverage, avoiding dark mip edges.
const filled=new Uint8Array(side*height)
for(let i=0;i<filled.length;i++)if(image[i*4+3]>0)filled[i]=1
for(let pass=1;pass<5;pass++){
  for(let i=side+1;i<filled.length-side-1;i++){
    if(filled[i])continue
    for(const offset of [1,-1,side,-side]){
      const v=filled[i+offset]
      if(v&&v<=pass) {
        filled[i]=pass+1
        for(let c=0;c<3;c++)image[4*i+c]=image[4*(i+offset)+c]
        break
      }
    }
  }
}
savePNG('public/assets/textures/terrain/firs.png',side,height,image)
