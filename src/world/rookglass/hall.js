import {pi,tau,sin,cos,mul,tint,archLine} from './masonry.js'
import {archway,pinnacle,windowBay,rose,seal,balustrade} from './ornament.js'
import {lantern} from './terrace.js'

const both=[-1,1]
const bookColors=[0x392126,0x563a32,0x613225,0x203331,0x765f4a,0x314653,0x403136].map(v=>tint(v,10.7))

function portal(b,props) {
  b.at(0,0,25.4,pi,()=>{
    archway(b,0,0,0,4.02,6.77,5.51,1.61,2.37,true)
    b.box('stone',0,19.32,0,26.5,12.61,1.78,.71,.95)
    // Close the vault haunches behind the archivolts on both sides of the gate.
    const curve=archLine(0,6.77,5.32,6.81,15)
    for (let j=0;j<curve.length-1;j++) {
      const [x0,y0]=curve[j],[x1,y1]=curve[j+1]
      b.face('stone',[x0,y0,.862],[x1,y1,.862],[x1,14.03,.862],[x0,14.03,.862],.73,.9)
      b.face('stone',[x1,y1,-.862],[x0,y0,-.862],[x0,14.03,-.862],[x1,14.03,-.862],.71,.85)
    }
    for(const s of both)b.box('stone',5.52*s,9.81,0,.49,6.71,1.71,.68,.88)
    for(const sign of both){
      b.box('stone',sign*9.45,6.52,0,7.6,13.04,1.82,.57,.85)
      b.box('ashlar',sign*9.46,.73,0,7.84,1.47,2.32,.51,.87)
      b.box('ashlar',sign*9.46,1.53,0,7.93,.32,2.61,.85,1.12)
      b.box('ashlar',sign*9.46,13.04,0,8.13,.54,2.57,.87,1.1)
      for(const j of both)windowBay(b,sign*9+j*1.34,2.62,.94,1.95,8.74,3,.84)
      windowBay(b,sign*9.23,14.43,.93,3.21,8.63,2,.63)
      b.taper('ashlar',sign*6.21,-.19,1.51,1.88,2.44,25.7,1.04,.84,.56,1,0,-.46)
      for(const high of [1.71,5.16,12.98,20.84,25.32]) {
        const size=high>13?1.41:2.12
        b.box('ashlar',sign*6.21,high,high>13?1.21:1.42,size,.41,size+.47,.74,1.08)
      }
      pinnacle(b,sign*6.23,25.44,1.08,1.62,7.54,2)
      lantern(b,props,sign*5.63,0,3.19,1.74,1.32)
      // Heavy opened oak leaves flank a camera-safe passage.
      props.solids.push([sign*4.54-.56,sign*4.54+.56,25.75,29.72])
      b.at(sign*4.16,0,-.37,sign*pi*.438,()=>{
        b.box('wood',sign*1.96,3.13,0,3.92,6.26,.23,.64,.97)
        for(let j=0;j<9;j++){
          b.box('wood',sign*(j+.5)*.429,3.11,.121,.402,6.09,.073,.65+b.rand()*.27,.96)
        }
        for(const y of [.26,1.66,4.69,5.97]){
          b.box('iron',sign*1.94,y,.17,3.82,.163,.068,.92)
          for(let i=0;i<6;i++)b.rod('brass',[sign*(.32+.66*i),y,.201],[sign*(.32+.66*i),y,.267],.047,.97,6,.02)
        }
        b.ring('brass',sign*3.56,1.31,.278,.143,.043,.061,.93,12)
        seal(b,sign*1.93,3.17,.21,.95,'brass',true)
        b.at(sign*1.96,0,-.118,pi,()=>{
          for(let j=0;j<9;j++)b.box('wood',(j-4)*.428,3.11,.01,.403,6.09,.054,.72+b.rand()*.24,.94)
          for(const high of [.37,1.66,4.69,5.91]){
            b.box('iron',0,high,.073,3.84,.157,.068,.94)
            for(let k=0;k<6;k++)b.rod('brass',[(k-2.5)*.651,high,.107],[(k-2.5)*.651,high,.156],.057,1.08,6,.026)
          }
          for(const x of [-1.84,1.84])b.box('iron',x,3.12,.071,.13,6.07,.055,.95)
          b.ring('brass',-sign*1.48,1.29,.15,.153,.048,.066,1.13,15)
          seal(b,0,3.18,.13,1.18,'brass',true)
        })
      })
    }
    rose(b,0,19.18,.99,4.81,.94,true)
    b.ring('ashlar',0,19.18,1.04,5.53,.212,.89,.91,48)
    b.box('ashlar',0,25.41,0,27.64,.78,2.33,.8,1.13)
    b.box('brass',0,25.94,0,27.76,.12,2.49,.98)
    b.face('stone',[-13.24,25.59,1.21],[13.24,25.59,1.21],[0,43.82,1.21],null,.67,.99)
    for(const sign of both){
      b.rod('ashlar',[sign*13.73,25.57,.96],[0,44.17,.96],.48,1.06,7,.29)
      b.rod('brass',[sign*13.41,25.22,1.19],[0,43.19,1.19],.097,.98)
      for(let j=0;j<5;j++){
        const t=.186*j+.07
        pinnacle(b,sign*13.55*(1-t),25.71+18.39*t,.97,.61,2.61,1)
      }
    }
    for(let j=-2;j<=2;j++)windowBay(b,j*2.21,27.42,1.29,1.64,10.22-Math.abs(j)*2.13,1,.39)
    pinnacle(b,0,43.59,.99,1.38,7.08,2)
  })
  // A low portico joins the hall to both wings and frames the edge of the terrace.
  for(const sign of both) {
    const x=sign*13.28
    b.box('stone',x,12.31,25.24,3.71,24.62,4.82,.59,.91)
    for(const y of [1.07,6.94,12.72,22.73,24.47])b.box('ashlar',x,y,25.24,4.22,.57,5.39,.78,1.09)
    b.at(x,0,22.79,pi,()=>{
      windowBay(b,0,2.27,0,2.12,4.1,2,.41)
      windowBay(b,0,7.72,0,2.17,4.16,2,.28)
      windowBay(b,0,14.11,0,2.19,7.69,2,.79)
      b.rod('iron',[-1.92,21.64,1.05],[1.92,21.64,1.05],.088,.86)
      for(const k of both)b.rod('iron',[k*1.15,20.94,-.21],[k*1.15,21.64,1.05],.091,.93)
      props.flags.push({p:b.xyz(0,21.48,1.05),yaw:pi,width:2.91,height:12.68})
    })
    pinnacle(b,x,24.73,25.24,3.65,17.14,2)
    b.box('stone',sign*19.41,6.31,25.91,8.61,12.62,3.54,.55,.91)
    b.box('ashlar',sign*19.41,12.67,25.91,8.94,.68,4.02,.82,1.05)
    b.at(sign*19.41,0,24.08,pi,()=>{
      archway(b,0,0,.18,2.91,6.4,3.85,.73,1.01,false)
      windowBay(b,0,1.1,.14,5.21,8.51,3,.41)
    })
    balustrade(b,sign*19.41,13.01,23.91,8.74,1.44,false)
    props.solids.push([Math.min(x-2.02,x+2.02),Math.max(x-2.02,x+2.02),22.47,28.02])
    props.solids.push([sign*5.89-1.63,sign*5.89+1.63,21.47,26.2])
  }
}

function shell(b,props) {
  b.chunk('Ancestral hall • nave and aisles')
  b.box('darkStone',0,-2.27,40.67,26.34,4.49,31.77,.62,.78)
  b.box('flagstone',0,-.143,40.19,24.57,.285,32.09,.81)
  for (const sign of both) {
    b.box('stone',sign*12.31,12.73,40.81,1.94,25.57,31.77,.49,.88)
    b.box('ashlar',sign*12.31,25.62,40.81,2.61,.68,32.81,.81,1.04)
    b.box('ashlar',sign*12.31,2.62,40.81,2.67,.38,32.12,.74,.98)
    for(let i=0;i<5;i++){
      const z=28.67+i*6.18
      b.at(sign*13.32,0,z,sign*pi*.5,()=>{
        windowBay(b,0,6.43,0,3.71,16.82,2,.37+b.rand()*.57)
        b.taper('ashlar',-2.9,0,.72,1.19,1.86,24.82,.87,1.22,.65,.95,0,-.27)
        pinnacle(b,-2.91,24.73,.72,1.13,6.44,1)
      })
    }
  }
  b.box('stone',0,12.71,55.89,23.12,25.57,1.81,.61,.88)
  b.box('ashlar',0,25.44,55.89,27.41,.77,2.71,.79,1.08)
  b.taper('roof',0,25.59,40.67,27.74,32.25,18.34,.29,32.25,.67,1.01)
  b.box('brass',0,44.07,40.67,.42,.51,33.78,.94)
  for(let i=0;i<8;i++){
    for (const sign of both)b.rod('iron',[sign*13.79,25.71,26.34+i*4.31],[0,44.11,26.34+i*4.31],.092,.84,6)
  }
  b.lathe('verdigris',0,43.63,42.77,[[0,2.45],[2.41,1.41],[6.12,1.31],[6.47,1.58],[7.51,1.66],[8.64,.75],[15.06,.08]],8)
  for(let i=0;i<8;i++){
    const t=tau*i/8
    b.at(1.29*sin(t),0,42.77+1.29*cos(t),t,()=>windowBay(b,0,46.51,.09,.54,2.84,0,.74))
  }
  portal(b,props)
  props.solids.push([-23.35,-3.89,23.84,26.81],[3.89,23.35,23.84,26.81])
  props.air.push([-15.4,15.4,22.55,57.33,-22,26.82],[-10.91,10.91,23.73,57.32,26.75,37.97],[-5,5,23.74,57.32,37.88,45.22],[-2.23,2.23,40.26,45.27,44.27,58.63])
}

function vaults(b,props) {
  b.chunk('Hall • carved oak gallery and fan vaults',125)
  for(const sign of both){
    b.at(sign*11.28,0,40.58,-sign*pi*.5,()=>{
      b.box('wood',0,1.19,.11,28.42,2.38,.29,.53,.86)
      b.box('wood',0,2.39,.22,28.66,.22,.42,.93)
      b.box('brass',0,2.43,.447,28.72,.069,.042,.94)
      b.box('wood',0,.13,.22,28.51,.26,.41,.61)
      for(let i=0;i<20;i++) {
        const x=(i-9.5)*1.405
        b.box('wood',x,1.22,.264,1.22,1.72,.13,.81)
        b.box('wood',x,1.23,.337,.95,1.43,.074,.72,.92)
      }
      b.box('wood',0,7.61,1.44,28.66,.5,3.01,.67,.93)
      b.box('brass',0,7.77,2.954,28.71,.067,.061,.98)
      balustrade(b,0,7.88,2.73,28.52,1.37,true)
      for(let i=0;i<4;i++){
        const cx=(i-1.5)*7.09
        windowBay(b,cx,9.68,.01,4.55,11.6,3,.84,'ashlar',sign<0?3:4)
        b.arch('ashlar',cx,4.31,2.47,3.21,2.48,.68,.69,.92,8)
        b.box('ashlar',cx,7.25,2.36,7.03,.58,.94,.78,1.04)
        for(const s of both)b.rod('wood',[cx+s*3,4.11,.19],[cx+s*3,7.5,2.86],.159,.93)
      }
    })
  }
  for(let i=0;i<=4;i++){
    const z=26.41+7.09*i
    for(const sign of both) {
      const x=sign*8.72
      b.lathe('ashlar',x,0,z,[[0,.78],[.18,.78],[.28,.69],[.58,.69],[.73,.53],[.91,.49],[4,.43],[4.13,.64],[4.42,.66],[4.56,.434],[7.49,.47],[7.83,.76],[8.18,.64],[13.13,.48],[13.41,.66],[13.81,.73]],10,.93,0,true)
      for(const o of [-1,1])b.shaft('ashlar',x+o*.34,.73,z,.163,12.57,.94,7)
      b.box('ashlar',x,13.89,z,1.67,.64,1.71,.79,1.07)
      b.tile('contact',x,.029,z,3.45,3.35,1,0,true)
      props.solids.push([x-.82,x+.82,z-.82,z+.82])
    }
    b.arch('ashlar',0,14.13,z,8.3,8.22,.79,.86,.92,11,.13)
    b.arch('wood',0,14.13,z,8.17,8.09,.22,.43,.82,11)
    if(i<4) {
      for(const sign of both)b.at(0,0,z+3.545,sign*.387,()=>{
        b.arch('ashlar',0,14.1,0,9.22,8.49,.345,.35,.86,10)
      })
    }
  }
  b.box('darkStone',0,23.84,40.58,23.13,1.42,29.21,.72)
  b.at(0,0,54.92,pi,()=>{
    b.box('wood',0,3.51,.077,21.94,7.02,.25,.51,.94)
    b.box('wood',0,7.07,.16,22.13,.38,.42,.84)
    b.box('brass',0,7.24,.37,22.1,.071,.061,1)
    for(const sign of both){
      windowBay(b,sign*6.1,8.49,.04,3.62,11.24,3,.91)
      if(sign<0)windowBay(b,sign*4.77,2.17,.26,2.69,4.11,3,.62)
      else {
        b.box('wood',4.79,2.74,.37,2.58,3.18,.31,.75)
        b.box('gold',4.79,2.74,.566,2.48,3.09,.144,1.05)
        b.box('wood',4.79,2.74,.672,2.28,2.91,.098,.91)
        b.panel('unsigned',4.79,2.74,.738,2.08,2.67,1.12,1.06,true)
        for(const a of both){
          b.box('gold',4.79+a*1.065,2.74,.745,.047,2.75,.051,1.19)
          b.box('gold',4.79,2.74+a*1.36,.745,2.14,.049,.052,1.19)
        }
        b.box('brass',4.79,1.289,.788,.711,.176,.071,1.05)
        b.box('wood',4.79,1.29,.833,.52,.067,.013,.47)
        lantern(b,props,3.21,.012,.989,1.39,.78)
      }
    }
    rose(b,0,14.71,.115,4.12,.92,true)
    b.ring('darkStone',0,4.26,.33,.001,2.33,.098,.53,36)
    b.ring('brass',0,4.26,.43,2.36,.13,.11,1.06,36)
    seal(b,0,4.26,.56,2.16,'gold',true)
  })
  b.at(0,0,26.46,0,()=>{
    rose(b,0,19.18,.16,4.76,.95,false)
    for(const sign of both)windowBay(b,sign*7.35,7.86,.04,2.48,5.54,2,.54)
  })
}

function candles(b,props,x,y,z,s=1){
  props.candles.push([...b.xyz(x,y,z),Math.atan2(b.f.s,b.f.c),s])
  props.lamps.push({p:b.xyz(x,y+.85*s,z),s:s*.48})
}

function bookcase(b,x,y,z,angle,width=3.09) {
  b.at(x,y,z,angle,()=>{
    b.box('wood',0,1.79,0,width,3.58,.46,.43,.61)
    b.box('wood',0,3.64,.04,width+.26,.23,.69,.81,.99)
    b.box('brass',0,3.66,.394,width+.29,.05,.046,1.05)
    b.box('wood',0,.16,.04,width+.19,.32,.67,.63,.84)
    for(const s of both)b.box('wood',s*(width/2-.071),1.7,.14,.154,3.49,.56,.6,.93)
    for(let i=0;i<6;i++) {
      const y=.42+i*.508
      b.box('wood',0,y,.244,width,.081,.43,.73,.91)
      let cx=-width/2+.171
      while(cx<width/2-.24){
        const w=.056+b.rand()*.123,h=.231+b.rand()*.18
        const color=bookColors[Math.floor(b.rand()*bookColors.length)]
        b.box('leather',cx+w/2,y+.043+h/2,.316,w-.009,h,.23+b.rand()*.067,mul(color,.77),color)
        if(b.rand()>.47)b.panel('brass',cx+w*.5,y+h*.79,.473,w*.77,.019,.96)
        cx+=w
      }
    }
  })
}

function vellum(b,s) {
  const n=18,depth=.733,mid=.181
  const point=(a,z,t=1)=>{
    const u=s>0?a:1-a
    const x=.006+.544*u
    const curl=.054*(1-Math.exp(-8.3*u))-.028*u-.009*u*u*u+.004*u*sin(12*u)
    const bound=.023*Math.exp(-16*u)
    return [x*s,1.043+.067*t+curl*(.41+.59*t)-bound*t,z]
  }
  const f=mid+depth*.5,d=mid-depth*.5
  for(let i=0;i<n;i++){
    const p=i/n,q=(i+1)/n
    const edge=s>0?p:1-q
    const shade=.97-.34*Math.exp(-26*edge)
    b.face(s>0?'register':'oath',point(p,f),point(q,f),point(q,d),point(p,d),shade,shade,p,0,1/n,1)
    for(const z of [d,f]) {
      const u=z===f?p:q,v=z===f?q:p
      const a=point(u,z,0),c=point(v,z,0)
      a[1]=c[1]=1.038
      b.face('paper',a,c,point(v,z),point(u,z),.62,.97)
      for(let j=1;j<8;j++) {
        const t=j/8
        const offset=z+(z===f?1:-1)*(.0026+.0018*sin(7*j))
        b.face('paper',point(u,offset,t-.041),point(v,offset,t-.041),point(v,offset,t),point(u,offset,t),.41+.13*(j%3),.89)
      }
    }
  }
  const end=s>0?1:0
  const z=s>0?f:d,op=s>0?d:f
  const a=point(end,z,0),c=point(end,op,0)
  a[1]=c[1]=1.039
  b.face('paper',a,c,point(end,op),point(end,z),.63,.98)
  b.box('brass',s*.558,1.047,.182,.022,.032,.761,.89)
  b.box('leather',s*.284,1.018,.183,.568,.055,.79,.71,.85)
}

function register(b,props) {
  b.at(0,0,47,pi,()=>{
    b.tile('contact',0,.026,0,6.17,3.43,.96,0,true)
    b.box('wood',0,.914,0,3.75,.158,1.64,.74,1.04)
    b.box('brass',0,.89,0,3.78,.029,1.68,.91)
    b.box('wood',0,.711,0,3.38,.29,1.38,.61,.84)
    for(const s of both) {
      b.box('wood',s*1.26,.429,0,.77,.856,1.34,.63,.79)
      b.box('wood',s*1.26,.117,0,.96,.226,1.46,.76)
      b.box('wood',s*1.26,.453,.684,.57,.476,.05,.92)
      for(const k of both)b.shaft('brass',s*1.26+k*.32,.21,.665,.047,.62,1.05,7)
      candles(b,props,s*1.33,1.007,-.223,.91)
      vellum(b,s)
      b.tile('contact',s*1.33,.995,-.223,.72,.58,.92,0,true)
    }
    b.tile('contact',0,.996,.181,1.95,1.32,.97,0,true)
    b.tile('contact',-.873,.996,.132,.78,.57,.97,0,true)
    b.tile('contact',.779,.996,.12,.39,.35,.94,0,true)
    // Bookmark is tucked into the fold, leaving names and dates unobscured.
    b.rod('leather',[0,1.035,-.213],[0,1.035,.579],.045,.76,9)
    b.box('cloth',0,1.084,.188,.026,.007,.738,.83)
    b.face('cloth',[-.021,1.003,.595],[.016,1.003,.595],[.013,1.089,.542],[-.014,1.089,.542],.84,.92)
    b.tile('cloth',-.004,1.003,.665,.036,.151,.89)
    b.box('gold',-.004,1.005,.724,.039,.006,.006,.89)
    props.books.push([...b.xyz(-.873,1.001,.132),pi*.98,.98])
    b.lathe('brass',.779,.996,.12,[[0,.096],[.026,.11],[.05,.082],[.144,.069],[.152,.049],[.174,.082],[.187,.077],[.19,.046],[.148,.038]],18,.87,0,true)
    b.lathe('iron',.779,1.156,.12,[[0,.041],[.002,.001]],12,.14)
    b.ring('brass',0,.725,.727,.074,.018,.034,1.11,12)
  })
  props.solids.push([-1.97,1.97,46.08,47.92])
}

function furnishings(b,props) {
  b.chunk('The family register • study',92)
  b.tile('rug',0,.018,40.5,5.73,24.61,.91,0,true)
  for(const side of both) {
    for (const z of [37.04]) {
      b.at(side*10.78,0,z,-side*pi*.5,()=>{
        const y=5.276
        b.box('wood',0,y,.336,2.62,3.18,.23,.87)
        b.box('gold',0,y,.476,2.49,3.05,.113,.93)
        b.box('wood',0,y,.544,2.24,2.81,.058,.71)
        b.panel(side>0?'portraitA':'portraitB',0,y,.579,2.13,2.7,.93,.97,true)
        for(const s of both){
          b.box('brass',s*1.068,y,.595,.039,2.76,.047,1.03)
          b.box('brass',0,y+s*1.36,.595,2.151,.048,.048,1.07)
        }
      })
    }
    bookcase(b,side*10.33,0,30.01,-side*pi*.5,4.76)
    bookcase(b,side*10.33,0,44.1,-side*pi*.5,4.78)
    bookcase(b,side*8.44,0,54.36,pi,3.93)
    props.solids.push([side*10.41-.87,side*10.41+.87,27.46,51.63])
    props.solids.push([side*8.44-2.09,side*8.44+2.09,53.62,55.31])
    for(const z of [32.28,40.27,47.72]){
      const x=side*6.87
      b.tile('contact',x,.028,z,2.14,2.14,1,0,true)
      b.lathe('brass',x,0,z,[[0,.43],[.11,.41],[.29,.24],[.43,.12],[1.01,.083],[1.17,.209],[1.22,.181]],8,.92)
      candles(b,props,x,1.24,z,1.14)
      props.solids.push([x-.35,x+.35,z-.35,z+.35])
    }
    b.tile('contact',side*4.89,.022,50.64,4.5,3.82,.94,0,true)
    b.box('wood',side*4.89,.534,50.64,2.95,1.09,1.46,.61,.94)
    b.box('wood',side*4.89,1.1,50.64,3.11,.119,1.59,.86,1.04)
    for (let j=0;j<3;j++){
      b.box('wood',side*4.89,.229+.32*j,49.897,2.67,.279,.084,.84)
      for(const sign of both)b.box('brass',side*4.89+sign*.72,.234+.32*j,49.834,.25,.063,.042,1.08)
    }
    lantern(b,props,side*5.78,1.164,50.51,0,.93,false)
    props.books.push([side*4.18,1.163,50.43,-pi+.28*side,1.36])
    props.solids.push([side*4.89-1.62,side*4.89+1.62,49.73,51.52])
  }
  register(b,props)
  for(const z of [31.26,39.66,48.46]){
    b.rod('iron',[0,8.2,z],[0,23.44,z],.054,.83,6)
    props.lamps.push({p:[0,6.97,z],s:1.41})
    b.tile('pool',0,.04,z,10.72,10.74,.86,0,true)
  }
  // Suspended glass and brass are separate scans, hung from these chains.
  for(const side of both) {
    b.tile('contact',side*4.68,.027,35.96,2.94,3.72,.9,0,true)
    b.lathe('wood',side*4.68,0,35.96,[[0,.523],[.118,.52],[.22,.263],[.39,.109],[.587,.145],[.661,.467],[.733,.773],[.809,.77],[.815,0]],14,.93,0,true)
    candles(b,props,side*4.68,.819,35.96,.82)
    props.solids.push([side*4.68-.92,side*4.68+.92,35.02,36.89])
    for(const k of both) {
      b.tile('contact',side*4.68,.026,35.96+k*1.53,1.83,2.11,.91,0,true)
      props.solids.push([side*4.68-.63,side*4.68+.63,35.96+k*1.53-.61,35.96+k*1.53+.61])
    }
  }
}

export function hall(b,props) {
  shell(b,props)
  vaults(b,props)
  furnishings(b,props)
}
