import { pi,tau,sin,cos,mul,tint,random } from './masonry.js'
import { needle,stoneFaces } from './roofline.js'
import { windowBay,pinnacle,crenels,balustrade,archway,seal,rose,oxide } from './ornament.js'

const dirs=[0,pi*.5,pi,pi*1.5]
const both=[-1,1]

function sides(b,w,d,fn) {
  for(let i=0;i<4;i++) {
    const width=i%2?d:w, offset=(i%2?w:d)*.5
    b.at(sin(dirs[i])*offset,0,cos(dirs[i])*offset,dirs[i],()=>fn(width,i))
  }
}
function lit(b,chance=.47) {
  return b.rand()<chance ? .28+.76*b.rand() : [.016,.026,.036]
}

function cornice(b,w,d,y,t=1) {
  b.box('ashlar',0,y,0,w+1.26*t,.53*t,d+1.26*t,.67,1.09)
  b.box('darkStone',0,y-.51*t,0,w+.53*t,.48*t,d+.53*t,.57,.84)
}
function gableRoof(b,w,d,y,h,type=0,material='roof') {
  const topWidth=type===0?.28:type===1?w*.52:w*.063
  const topDepth=type===0?d+.42:type===1?d*.53:.51
  b.taper(material,0,y,0,w+1.12,d+1.12,h,topWidth,topDepth,.63,1.1)
  // Heavy copper ridges and lead hips.
  const ridge=material==='verdigris'?'brass':'iron'
  for(const sx of both) for (const sz of both){
    b.rod(ridge,[sx*(w/2+.57),y,sz*(d/2+.57)],[sx*topWidth*.5,y+h,sz*topDepth*.5],.16,.84,5,.11)
  }
  if(type===0){
    b.box('iron',0,y+h,0,.4,.44,d+.92,1)
    for(const sign of both) {
      b.shaft('brass',0,y+h-.3,sign*(d*.5+.33),.18,2.45,.94,6,.065)
      b.lathe('gold',0,y+h+1.28,sign*(d*.5+.33),[[0,.12],[.34,.37],[.61,.173],[1.82,.01]],6)
      b.at(0,y,sign*(d*.5+.66),sign===1?0:pi,()=>{
        b.face('stone',[-w*.495,0,0],[w*.495,0,0],[0,h,0],null,.68,1)
        for (const j of both) {
          b.rod('ashlar',[j*(w*.51+.48),-.33,.18],[0,h+.19,.18],.37,1.02,6,.27)
        }
        windowBay(b,0,h*.12,.1,Math.min(3.5,w*.202),h*.519,1,lit(b))
      })
    }
  }
  if(type===1) {
    b.box('iron',0,y+h,0,topWidth+.57,.51,topDepth+.57,1)
    for (const side of both) for(const end of both) {
      b.shaft('iron',side*topWidth*.5,y+h,end*topDepth*.5,.22,3.4,1,6,.048)
    }
  }
}

function chimney(b,x,y,z,height,smoke) {
  b.box('darkStone',x,y+height/2,z,1.22,height,1.75,.73,1.12)
  b.box('ashlar',x,y+height-.87,z,1.45,.48,1.96,.95)
  b.box('ashlar',x,y+height,z,1.67,.39,2.12,1.06)
  for(const sign of both) {
    b.lathe('darkStone',x,y+height,z+.435*sign,[[0,.32],[.96,.27],[1.09,.36],[1.29,.35]],8)
  }
  if(smoke) smoke.push(b.xyz(x,y+height+1.21,z))
}

function oriel(b,x,y,z,w,h,grade=1) {
  b.taper('ashlar',x,y-2.3,z,.6,.56,2.32,w+.48,w*.6,.52,.93,0,w*.211)
  b.box('stone',x,y+h/2,z+w*.2,w,h,w*.54,.66,.92)
  b.box('ashlar',x,y+h,z+w*.2,w+.6,.44,w*.7,1.01)
  windowBay(b,x,y+.52,z+w*.471,w*.692,h-1,grade,lit(b,.69))
  b.taper('roof',x,y+h+.18,z+w*.17,w+.73,w*.74,w*.98,.15,.12,.68,1.05,0,-w*.13)
}

// The lower east tower faces the dragon apron. An observatory oriel
// occupies the gap between its original, widely spaced slit windows.
// It projects just short of two metres. Three stepped corbels carry the
// sill, with a lead roof and a channel under each rain spout.
function eastOriel(b,air){
  b.at(26.695,0,6,-pi*.5,()=>{
    for(const x of [-1.47,0,1.47]){
      b.taper('ashlar',x,3.06,.06,.28,.31,1.07,.53,1.52,.65,1.12,0,.62)
      for(const [y,d,w] of [[3.15,.39,.37],[3.68,1.07,.492],[3.97,1.44,.593]]){
        b.box('ashlar',x,y,d*.5-.012,w,.121,d,.63,1.16)
      }
      b.rod('darkStone',[x,3.26,.27],[x,4.07,1.47],.122,.91,8,.179)
    }
    b.box('ashlar',0,4.21,.67,4.26,.32,1.81,.74,1.12)
    b.box('darkStone',0,4.428,.68,4.11,.135,1.71,.84)
    b.box('brass',0,4.52,.71,4.18,.048,1.72,.78)
    b.box('stone',0,6.93,.64,3.91,4.89,1.54,.67,1.08)
    windowBay(b,0,4.87,1.426,2.83,4.03,3,.69,'ashlar',3)
    for(const side of both){
      b.at(side*1.965,0,.75,side*pi*.5,()=>windowBay(b,0,4.973,0,.744,3.96,1,.37))
      b.lathe('ashlar',side*1.849,4.48,1.411,
        [[0,.222],[.19,.246],[.27,.179],[.4,.132],[4.23,.132],[4.32,.198],[4.45,.237],[4.87,.26]],8,.93,pi/8)
      b.shaft('iron',side*1.855,4.82,1.544,.038,3.82,.91,6)
      b.rod('verdigris',[side*1.716,9.44,1.28],[side*1.971,9.32,1.947],.102,.92,7,.068)
      b.rod('brass',[side*1.93,9.339,1.84],[side*1.958,9.331,1.918],.086,.79,7,.086)
    }
    b.box('ashlar',0,9.248,.684,4.26,.24,1.836,.866,1.14)
    b.box('verdigris',0,9.427,.723,4.37,.139,1.913,.93)
    b.taper('verdigris',0,9.487,.708,4.283,1.84,1.374,3.78,.164,.85,1.26,0,-.691)
    for(let i=-3;i<=3;i++){
      b.rod('iron',[i*.707,9.49,1.633],[i*.628,10.869,.102],.031,.73,5)
    }
    b.box('iron',0,10.872,.053,3.93,.114,.201,.94)
    balustrade(b,0,4.306,1.749,4.13,.797,true)
    for(const side of both)b.at(side*2.06,4.306,.846,side*pi*.5,
      ()=>balustrade(b,0,0,0,1.81,.797,true,false))
    b.box('ashlar',0,4.25,1.6,4.41,.155,.452,.813,1.093)
    seal(b,0,4.838,1.834,.415,'brass',true)
  })
  air.push([24.61,26.71,3.66,8.34,2.94,11.03])
}

function wing(b,x,z,w,d,h,type,smoke,flags,style=0) {
  b.at(x,0,z,0,()=>{
    b.box('stone',0,h/2-12,0,w,h+24,d,.42,.97)
    cornice(b,w,d,1.48)
    cornice(b,w,d,h-1.18,1.14)
    const n=Math.max(1,Math.round((h-5)/8.6))
    const step=(h-4)/n
    for(let j=1;j<n;j++) {
      if(j%2===1)b.box('ashlar',0,3+j*step,0,w+.62,.42,d+.62,.86)
    }
    sides(b,w,d,(wide,index)=>{
      const count=Math.max(1,Math.floor(wide/5.8)),sp=(wide-1.83)/count
      const ornate=style>0 && index===2
      for(let i=0;i<count;i++) {
        const cx=(i-(count-1)/2)*sp
        if(ornate && i%3===1) {
          oriel(b,cx,3+(n-1)*step,.12,sp*.56,step*.82,2)
        }
        for(let j=0;j<n;j++) {
          if(ornate&&i%3===1&&j===n-1)continue
          const width=Math.min(sp*.48,step*.37)
          const gallery=x===43&&index===3
          windowBay(b,cx,3.4+j*step,.026,width,step*.69,gallery?2:ornate||j===n-1?1:0,lit(b,.49))
        }
        if(i<count-1) {
          const bx=cx+sp*.5
          b.taper('stone',bx,-7,.56,1.52,2.08,h+6,.84,1.07,.52,.95,0,-.31)
          b.box('ashlar',bx,h-1,.43,1.42,.69,1.57,1.04)
          if(ornate) pinnacle(b,bx,h+.05,.82,1.18,5.4,1)
        }
      }
      if(ornate && flags) {
        for(const sign of both) {
          const px=sign*wide*.393
          // The survey turret projects three metres beyond the east facade.
          const bracket=x===36?5.17:2.23
          b.rod('iron',[px,h-2,-.33],[px,h-2,bracket+.72],.147,.92,7)
          b.rod('iron',[px-1.65,h-2,bracket],[px+1.65,h-2,bracket],.069,.84,6)
          flags.push({p:b.xyz(px,h-2,bracket),yaw:pi,width:2.74,height:11.8})
        }
      }
    })
    const rh=type===1?Math.min(w*.53,14):Math.min(w*.86,23)
    gableRoof(b,w,d,h-.98,rh,type,style===2?'verdigris':'roof')
    if(type!==2){
      for(let j=0;j<3;j++){
        chimney(b,(j===0?-1:1)*w*.32,h-2,(j-1)*d*.367,rh*(type===1?1.12:.664)+3.21,j===0?smoke:null)
      }
    }
  })
}

function turret(b,x,z,w,y,t,rise,style=0,quality=0) {
  b.at(x,y,z,0,()=>{
    b.box('stone',0,t*.5,0,w,t,w,.54,.94)
    cornice(b,w,w,t-1,.78)
    if(t>24)cornice(b,w,w,t*.56,.55)
    const count=Math.max(1,Math.floor(t/13.2))
    sides(b,w,w,(wide,idx)=>{
      const main=idx===2 || idx===3
      const bothWindows=wide>8
      for(let i=0;i<count;i++){
        const h=Math.min(t/count*.633,w*.94)
        const pos=t-2.84-(count-i-1)*t/count-h
        if(!main && i<count-1&&quality<1) continue
        const tracery=x===30&&z===6&&main?2:main&&i===count-1?1:0
        if(bothWindows) {
          for(const a of both)windowBay(b,a*w*.173,pos,.028,w*.205,h,tracery,lit(b))
        } else windowBay(b,0,pos,.028,w*.343,h,tracery,lit(b))
      }
      if(quality||main) {
        b.taper('ashlar',-wide*.46,-.21,.17,wide*.15,wide*.19,t-1,wide*.105,wide*.094,.47,.9,0,-.06)
      }
      if(style===2)crenels(b,0,t-.32,0,w,2.18,1.25,.91,idx===2)
    })
    if(style===2)return
    stoneFaces(b,x,z,w,t,style)
    if(style===1) {
      // A separately supported octagonal lantern with an ogee cap.
      b.taper('verdigris',0,t-.42,0,w+1.02,w+1.02,rise*.27,w*.46,w*.46,.64,1.03)
      const high=t+rise*.27-.46,R=w*.239
      b.lathe('ashlar',0,high,0,[[0,R*1.29],[.72,R],[rise*.18,R],[rise*.18+.4,R*1.22]],8,.89,pi*.125)
      for(let i=0;i<8;i++){
        const a=tau*i/8
        b.at(R*.945*sin(a),high,R*.945*cos(a),a,()=>windowBay(b,0,.58,.052,R*.489,rise*.125,0,lit(b,.58)))
      }
      b.lathe('verdigris',0,high+rise*.18+.26,0,[[0,R*1.44],[rise*.072,R*1.04],[rise*.123,R*1.08],[rise*.16,R*.8],[rise*.239,R*.41],[rise*.38,R*.139],[rise*.464,.079]],8,.97,pi*.125,true)
    } else if(x===91||x===54&&z<0||x===-70){
      const previous=b.rand
      b.rand=random(692938+z)
      needle(b,w,t-.61,rise,x!==54)
      b.rand=previous
    } else {
      gableRoof(b,w,w,t-.61,rise,2,'roof')
    }
    if(quality>0) {
      for(const a of both)for(const h of both) {
        pinnacle(b,a*w*.465,t-.78,h*w*.465,w*.169,rise*.39,quality)
      }
    }
    b.shaft('brass',0,t+rise*(style===1?.904:1)-.72,0,.148,rise*.132+1.63,.93,6,.018)
  })
}

// A long bridge on pointed limestone arches projects from the occupied range.
function link(b,x,z,w,d,floor,windows,base=-34) {
  b.at(x,0,z,0,()=>{
    const n=Math.max(1,Math.floor(w/14.25)),step=w/n
    const h=Math.min(15,step*.65),spring=floor-h-2.75
    b.box('darkStone',0,floor-1.08,0,w,2.31,d,.48,.8)
    b.box('ashlar',0,floor-.18,0,w,.86,d+1.23,1.04)
    for (let i=0;i<n;i++) {
      const cx=step*(i-(n-1)/2)
      const r=step*.419
      // Deliberate hollow spandrels leave sky visible past the arch.
      b.arch('ashlar',cx,spring,0,r,h,1.66,d-.26,.86,9,.24)
      for(const sign of both){
        b.arch('ashlar',cx,spring,sign*(d*.5-.05),r-.08,h-.08,.45,.47,1.02,9)
      }
      if(i===0)b.taper('stone',cx-step*.5,base,0,4.7,d+3.11,floor-base,2.45,d,.45,.92)
      b.taper('stone',cx+step*.5,base,0,4.7,d+3.11,floor-base,2.45,d,.45,.92)
      b.box('ashlar',cx+step*.5,spring,0,3.86,.87,d+1.86,.88)
      if(windows) {
        for(const s of both) {
          const front=s*d*.5
          b.box('stone',cx+step*.5,floor+3.75,front,1.14,7.45,1.28,.55,.94)
          b.arch('ashlar',cx,floor+3,front,step*.5-.5,3.8,.86,.94,.92,7)
          balustrade(b,cx,floor,front,step,1.34,false)
        }
      }
    }
    if(windows) {
      b.box('ashlar',0,floor+7.38,0,w,.71,d+.93,.92)
      b.taper('roof',0,floor+7.65,0,w+.66,d+1.69,4.23,w-.15,.21,.72,.96)
    }
  })
}

// Eight bells occupy a broken crown. There is deliberately no ninth bell at the apex.
function belfry(b,air,flags,bells) {
  b.at(35,0,53,0,()=>{
    const w=19,d=19
    b.box('stone',0,66,0,w,82,d,.52,.92)
    for(const y of [58,81,93,105,108]) cornice(b,w,d,y,y===105?1.66:1.13)
    sides(b,w,d,(width,index)=>{
      for(const sign of both) {
        b.taper('ashlar',7.34*sign,43,.61,2.82,3.43,61.52,1.86,1.57,.48,.94,0,-.32)
        b.box('ashlar',7.34*sign,81,1.12,2.63,.91,2.76,1.06)
        windowBay(b,sign*2.44,62.67,.12,3.61,15.62,index===2?2:1,lit(b,.76))
        windowBay(b,sign*2.44,83,.12,2.9,7.21,1,lit(b,.62))
      }
      rose(b,0,99,.13,4.27,1.15,false)
      // This seal sits forward of the rose hood so it is visible from below.
      // Three gold bands trace the cut, including the missing upper wedge.
      for(let k=0;k<9;k++){
        const a=k*tau/9
        b.ring('aureole',0,99,1.227,4.64,k===0?.384:.127,.123,k===0?1.18:.71,5,a-.301,a+.301)
        b.ring('brass',0,99,1.132,4.56,.171,.18,.81,5,a-.313,a+.313)
      }
      b.ring('aureole',0,99,1.19,2.82,.47,.12,.86,5,-.284,.284)
      for(const a of [-.276,.276]){
        b.rod('aureole',[sin(a)*2.97,99+cos(a)*2.97,1.22],[sin(a)*4.71,99+cos(a)*4.71,1.22],.086,.97,6,.136)
      }
      for(const a of both){
        b.rod('brass',[7.34*a,84.92,1.46],[7.34*a,105.02,1.46],.151,.63,6)
        b.rod('aureole',[7.34*a,92.86,1.532],[7.34*a,104.99,1.532],.109,.77,6)
      }
      b.box('aureole',0,108.39,.651,w+.97,.154,.126,.75)
      if(index===2||index===3) {
        for(const s of both) {
          const px=s*6.73
          b.rod('iron',[px,92.9,0],[px,92.9,3.11],.15,.92)
          flags.push({p:b.xyz(px,92.9,2.8),yaw:dirs[index],width:2.3,height:13.77})
        }
      }
      for(const s of both) {
        const cx=s*4.18
        archway(b,cx,108.1,-1.04,3.29,7.4,5.17,1.21,2.12,false)
        b.box('wood',cx,115.28,-1.18,7.29,.58,.67,.76)
        for(const a of both){
          b.box('iron',cx+a*.84,115.284,-1.198,.108,.741,.783,.87)
          b.rod('iron',[cx+a*1.57,115.37,-1.18],[cx+a*3.44,117.63,-1.18],.142,.71,5)
          b.rod('brass',[cx+a*.84,115.27,-.819],[cx+a*.84,115.27,-.706],.081,1.06,6,.063)
        }
        balustrade(b,cx,108.33,.032,6.56,1.36,false)
        for(let j=-5;j<=5;j++){
          b.shaft('iron',cx+j*.531,108.49,.032,.042,1.17,.88,5)
          if(!(j%2))b.shaft('brass',cx+j*.531,109.66,.032,.076,.238,1.03,5,.018)
        }
        bells.push({p:b.xyz(cx,115.28,-1.2),yaw:dirs[index],s:2.17})
      }
      b.box('ashlar',0,121.46,-1.02,19.39,.92,2.62,.84,1.04)
      b.box('brass',0,122.05,-1.02,19.62,.34,2.77,1.08)
      // Openwork crown. North bay is truncated where the missing portion once sat.
      for (let i=-1;i<=1;i++) {
        const px=i*5.2
        if(index===2&&i===0) {
          for(const s of both)b.taper('ashlar',s*2,122.05,-1.08,1.35,1.49,s>0?1.93:1.05,.8,.94,.74,.92,.28*s)
          b.arch('aureole',0,122.3,-1.11,2.19,4.12,.36,.55,1,10)
        } else {
          b.arch('ashlar',px,122.21,-1.1,2.24,4.16,.69,1.29,.92,7)
          b.arch('gold',px,122.21,-.41,2.66,4.58,.14,.24,1,7)
          pinnacle(b,px,126.57,-1.18,1.12,4.72,2)
        }
      }
    })
    for(const sx of both)for(const sz of both) {
      const x=sx*9.19,z=sz*9.19
      b.box('stone',x,76.4,z,3.68,91,3.68,.65,.87)
      for(const y of [57,80,105,109,121]) b.box('ashlar',x,y,z,4.23,.87,4.23,.78,.98)
      pinnacle(b,x,121.43,z,3.68,sx===1&&sz===-1?12.3:18.42,2)
      for(const [u,v] of [[2.016*sx,1.22*sz],[1.22*sx,2.016*sz]]){
        b.shaft('ashlar',x+u,109.26,z+v,.319,11.41,.84,7,.261)
        b.lathe('ashlar',x+u,120.16,z+v,[[0,.268],[.402,.431],[.83,.487]],7,.87)
      }
      b.rod('brass',[x,123.85,z],[x*.62,129.39,z*.62],.146,.97)
      b.rod('brass',[x*.62,129.39,z*.62],[0,126.77,0],.162,.94)
    }
    b.lathe('verdigris',0,108,0,[[0,4.47],[4.11,3.43],[10.38,3.72],[12.77,3.86],[17.91,1.53],[19.42,.85]],12,.95)
    // The restored crown completes the eighth open armature with a ninth flame.
    b.lathe('brass',0,126.33,0,[[0,1.36],[.91,1.33],[1.24,1.49],[1.52,1.16]],9,.83)
    for(let i=0;i<9;i++){
      const a=tau*i/9+pi
      const m=i?'brass':'aureole'
      const at=(r,y)=>[sin(a)*r,y,cos(a)*r]
      b.rod(m,at(1.18,127.23),at(1.74,129.46),.167,.96,6,.107)
      b.rod(m,at(1.74,129.46),at(.093,134.38),.103,1.1,6,.027)
      b.lathe(m,1.74*sin(a),129.16,1.74*cos(a),[[0,.11],[.33,.25],[.86,.055]],6,.93)
    }
    b.lathe('aureole',0,127.36,0,[[0,.41],[1.89,.79],[3.64,.34],[6.65,.042]],9,.82)
  })
  air.push([23.1,47.4,41.1,65.1,20,141])
}

function glasshouse(b,x,z,w,d,y) {
  b.at(x,y,z,0,()=>{
    b.box('stone',0,-2,0,w+1.08,4,d+1.15,.59,.91)
    b.box('ashlar',0,0,0,w+1.88,.74,d+1.84,1.03)
    b.box('glass',0,3.2,0,w,6.03,d,.78,.96)
    b.box('verdigris',0,6.33,0,w+.47,.52,d+.55,1.03)
    b.taper('glass',0,6.62,0,w,d,4.55,.12,d,.76,1.05)
    b.box('brass',0,11.17,0,.33,.37,d+.59,.96)
    for(const sign of both){
      for(let i=0;i<=13;i++) {
        const pos=d*(i/13-.5)
        b.box('iron',sign*(w/2+.07),3.23,pos,.19,6.39,.15,1)
        b.rod('iron',[sign*(w/2+.12),6.53,pos],[0,11.32,pos],.118,.89,5)
      }
      for(let i=0;i<=7;i++){
        const px=w*(i/7-.5),high=6.6+4.55*(1-Math.abs(px)*2/w)
        b.box('iron',px,high/2,sign*(d/2+.063),.15,high,.16,1)
      }
      for(const high of [2.89,5.18,8.25,9.82]){
        const px=w*.5*(high<6.6?1:1-(high-6.6)/4.55)
        b.box('iron',sign*(px+.087),high,0,.126,.127,d+.45,.94)
      }
    }
  })
}

export function estate(b,props) {
  const {air,flags,smoke,ground}=props
  b.chunk('Upper ward • keystone and east ranges')
  const wings=[
    // plan centre, frontage, depth, eaves, roof type, style
    [36,55,38,40,46,1,1],[75,55,31,27,31,0,0],
    [28,86,35,26,29,0,1],[-8,77,37,30,31,1,0],
    [-29,46,27,34,24,0,1],[43,15,25,32,23,1,2],
    [78,22,20,23,18,0,0]
  ]
  // The accessible hall has its own shell. Its roof and nave are built separately.
  for(const [x,z,w,d,h,t,s] of wings){
    wing(b,x,z,w,d,h,t,smoke,flags,s)
    air.push([x-w/2-1,x+w/2+1,z-d/2-1,z+d/2+1,-59,h+Math.min(t===1?w*.59:w*.86,24)+1])
  }
  b.section('Turrets • flèches and lanterns')
  const towers=[
    [20,37,9.7,-12,77,26,0,2],[52,36,10.54,-14,70,23.24,1,1],
    [54,72,10.7,-20,81,32,0,1],[17,71,9.3,-13,70,29.57,0,1],
    [69,39,8.3,-15,62,23.88,1,1],[91,67,12.64,-23,77,27,0,1],
    [4,89,12.7,-18,74,24,1,1],[-23,70,9,-16,56,22,0,1],
    [-35,30,8,-18,57,24,1,2],[-43,55,10.6,-21,57,24,2,0],
    [54,-2,8.25,-27,68,29,0,1],[30,6,6.61,-9,44,17.43,0,1],
    [79,8,8.42,-24,54,16.8,2,0],[97,9,13.3,-52,94.3,24,1,1],
    [-70,43,13.5,-62,92,21,0,1],[-77,48,6.45,-58,82,21,1,0],
    [-60,44,7.35,-42,62,13.82,2,0],[89,84,8.9,-28,61,24,1,0]
  ]
  for(const row of towers){
    const [x,z,w,y,t,rise,style]=row
    turret(b,...row)
    const size=w*.55
    air.push([x-size,x+size,z-size,z+size,y,y+t+(style===2?1.8:rise)])
  }
  eastOriel(b,air)
  b.chunk('Belfry • the eight voices')
  belfry(b,air,flags,props.bells)
  b.chunk('Curtain • battered walls, winter garden and bridges')
  link(b,-53.73,43,25.57,6.3,11.17,true,-58)
  link(b,74.19,8,37.62,5.4,14.43,true,-42)
  link(b,78.1,71.3,42.69,5.3,7.91,false,-33)
  glasshouse(b,-29,12,14.2,26,6.73)
  b.box('stone',-29,-7.86,12,15.44,26.76,27.44,.48,.87)
  air.push([-67,-40.4,39.22,46.86,-59,23.18],[55.3,94.53,4.62,11.5,-42,26.3],[-37,-21.2,-2,25.76,-35,18.51])
  const bases=[
    [15,57,122,66,-2],[58,46,71,66,-4],[42,15,39,38,-4],
    [-22,21,37,44,-5],[32,87,63,26,-8],[82,54,32,55,-7],
    [-70,44,16.84,17.23,-8],[97,9,16.36,17.1,-12]
  ]
  for(const [x,z,w,d,high] of bases) {
    const low=Math.min(-38,ground(x-w/2,z-d/2)-7,ground(x+w/2,z-d/2)-7,ground(x+w/2,z+d/2)-7,ground(x-w/2,z+d/2)-7)
    b.taper('darkStone',x,low,z,w+3.07,d+3.07,high-low,w,d,.44,.87)
    b.box('ashlar',x,high,z,w+1.54,.83,d+1.54,.83,1.02)
    b.box('stone',x,high-2.12,z,w+.89,1.33,d+.89,.78,.94)
    air.push([x-w/2,x+w/2,z-d/2,z+d/2,low,high+.65])
  }
  for(const [x,z,w,y,rot] of [[-30,-.22,14,-4,pi],[59.8,13.1,54,-3,pi],[97.12,54,53.58,-6,pi/2],[-45.78,58.2,61,-2,-pi/2],[25,99.4,68,-7,0]]) {
    b.at(x,y,z,rot,()=>{
      b.box('stone',0,-1.61,0,w,7.37,2.34,.58,.94)
      b.box('ashlar',0,2.08,0,w,.45,2.97,1.06)
      crenels(b,0,2.26,0,w,3.1,1.73,1.41,true)
      const n=Math.floor(w/9)
      for(let i=0;i<n;i++){
        const p=(i-(n-1)/2)*w/n
        b.taper('stone',p,-34,1.75,3.66,5.62,35.74,2.2,2.56,.52,.92,0,-.64)
        b.box('ashlar',p,-4.32,1.61,3.43,.88,3.42,.92)
      }
    })
  }
}
