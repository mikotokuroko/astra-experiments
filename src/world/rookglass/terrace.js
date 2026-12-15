import {pi,tau,sin,cos,mul,tint,archLine} from './masonry.js'
import {escritoire} from './escritoire.js'
import {flier} from './marches.js'
import {archway,pinnacle,balustrade,windowBay,seal,rose} from './ornament.js'

const both=[-1,1]
const warm=tint(0xffaf56,1.86)

export function lantern(b,props,x,y,z,h=1.4,s=1,post=true){
  const base=y+h
  if(post) {
    b.lathe('iron',x,y,z,[[0,s*.291],[.11*s,.27*s],[.2*s,.184*s],[.31*s,.151*s],[.43*s,.083*s],[h-.25*s,.062*s],[h-.18*s,.118*s],[h-.13*s,.09*s],[h,.2*s]],8,.91)
    b.lathe('brass',x,y,z,[[h-.26*s,.085*s],[h-.15*s,.119*s],[h-.11*s,.091*s]],8,.94)
  }
  b.box('iron',x,base,z,.48*s,.092*s,.48*s,.91)
  b.taper('light',x,base+s*.026,z,.325*s,.325*s,s*.574,s*.413,s*.413,mul(warm,.52),warm)
  for(const a of both)for(const k of both) {
    b.rod('iron',[x+a*.174*s,base,z+k*.174*s],[x+a*.212*s,base+s*.615,z+k*.212*s],.029*s,1.08,5)
  }
  for(let j=0;j<4;j++)b.at(x,base,z,pi*.5*j,()=>{
    for(const a of both){
      b.rod('iron',[a*.172*s,.082*s,.174*s],[0,.296*s,.193*s],.0091*s,.83,4)
      b.rod('iron',[a*.193*s,.531*s,.215*s],[0,.296*s,.193*s],.0091*s,.91,4)
    }
    b.box('brass',0,.113*s,.178*s,.359*s,.023*s,.017*s,.58)
    b.box('iron',0,.486*s,.21*s,.426*s,.026*s,.023*s,.98)
    b.rod('brass',[0,.295*s,.19*s],[0,.295*s,.212*s],.036*s,.79,8,.027*s)
  })
  b.box('iron',x,base+s*.591,z,.553*s,.08*s,.553*s,.97)
  b.box('brass',x,base+s*.649,z,.512*s,.034*s,.512*s,1.05)
  b.taper('iron',x,base+s*.664,z,.56*s,.56*s,s*.252,.113*s,.113*s,.8,1.05)
  b.lathe('brass',x,base+s*.9,z,[[0,.088*s],[.041*s,.086*s],[.078*s,.04*s],[.122*s,.023*s]],9,1.08)
  b.ring('iron',x,base+s*1.095,z,.071*s,.017*s,.023*s,1.03,12)
  props.lamps.push({p:b.xyz(x,base+s*.3,z),s})
  if(h<3.5 && post)b.tile('pool',x,y+.025,z,5.3*s,5.3*s,1,0,true)
}

function towerPair(b,props) {
  for(const sign of both) {
    const x=sign*20.19,z=-22.11,w=8.27,d=7.38,h=sign===1?39.6:33.53
    b.taper('darkStone',x,-55,z,w+2.84,d+4.39,52.75,w+.54,d+.47,.39,.69)
    b.taper('ashlar',x,-6.1,z,w+.65,d+.68,5.98,w+.91,d+1.01,.53,.9)
    b.box('stone',x,h/2,z,w,h,d,.62,.94)
    for (const level of [.66,2.64,14.52,18.48,26.76,h-.42]) {
      b.box('ashlar',x,level,z,w+.72,level===18.48?.87:.49,d+.77,.77,1.07)
      b.box('ashlar',x,level-.4,z,w+.32,.17,d+.34,.59,.79)
    }
    for(const sx of both) for(const sz of both) {
      const ax=x+sx*(w/2-.42),az=z+sz*(d/2-.39)
      b.taper('stone',ax,-2,az,1.47,1.47,h+2,1.16,1.16,.57,.93)
      for(const y of [2.43,14.5,18.58,26.6,h-.42])b.box('ashlar',ax,y,az,1.69,.48,1.69,.92,1.07)
      pinnacle(b,ax,h-.23,az,1.5,8.82,2)
    }
    for(const facing of both) b.at(x,0,z+facing*(d*.5+.046),facing===1?0:pi,()=>{
      for (const side of both) {
        windowBay(b,side*1.22,4.09,.0,1.8,8.85,2,side===sign?.46:.14)
        b.shaft('ashlar',side*2.68,3.33,.22,.19,10.88,.89,8)
        b.box('ashlar',side*2.68,14.05,.22,.71,.46,.73,1.03)
      }
      windowBay(b,0,20.04,0,3.65,5.75,2,.39)
      if(h>37)windowBay(b,0,28.17,0,2.51,8.24,2,.56)
      else rose(b,0,30.19,.09,1.82,.62,false)
      b.box('ashlar',0,2.65,0,5.05,.34,2.44,.75,1.13)
      balustrade(b,0,2.81,1.1,5.11,1.17,true)
      for(const side of both) {
        b.at(side*2.555,2.81,.55,side*pi*.5,()=>balustrade(b,0,0,0,1.1,1.17,true,false))
        b.taper('ashlar',side*1.77,1.09,0,.38,.35,1.42,.78,1.98,.58,.95,0,.23)
      }
      b.rod('brass',[-2.47,14.26,1.69],[2.47,14.26,1.69],.079,.95,8)
      for(const side of both)b.rod('iron',[side*1.96,13.35,-.18],[side*1.96,14.26,1.69],.071,.83,6)
      props.flags.push({p:b.xyz(0,14.2,1.69),yaw:facing===1?0:pi,width:3.31,height:9.77})
      if(facing===1){
        for(const side of both) {
          b.tile('contact',side*1.6,.034,1.13,4.11,3.6,.83,0,true)
          lantern(b,props,side*2.16,.01,1.65,1.18,1.21)
        }
      }
    })
    for(const side of both) b.at(x+side*(w/2+.03),0,z,side*pi/2,()=>{
      windowBay(b,0,5.63,.07,2.43,6.91,2,.31)
      windowBay(b,0,20.01,.07,2.85,5.79,1,.36)
      if(h>37)windowBay(b,0,28.51,.07,2.75,7.73,1,.71)
    })
    b.taper(sign===1?'verdigris':'roof',x,h-.38,z,w+.4,d+.37,sign===1?16.7:12.89,.24,.24,.59,1.02)
    const peak=h+(sign===1?16.7:12.89)
    b.lathe('brass',x,peak-.51,z,[[0,.14],[.66,.16],[1.12,.36],[1.57,.13],[4.07,.033]],8,1.07)
    for(const sx of both)for(const sz of both)b.rod('iron',[x+sx*(w*.5+.17),h-.34,z+sz*(d*.5+.17)],[x,peak-.33,z],.11,.96,6,.054)
    props.air.push([x-4.88,x+4.88,z-4.49,z+4.49,-25,h+1],[x-3.52,x+3.52,z-3.26,z+3.26,h,peak])
    props.solids.push([x-5.2,x+5.2,z-4.32,z+6.23])
  }
}

function launchFrame(b,props) {
  b.chunk('Gate of names • twin oriels and ribbed vault')
  towerPair(b,props)
  const spring=18.9,r=15.52,peak=18.8,z=-22.12
  archway(b,0,0,z,r,spring,peak,3.14,5.34,true)
  b.arch('roof',0,spring,z,r+3.14,peak+3.14,.67,6.32,.81,21)
  b.arch('brass',0,spring,z,r+3.27,peak+3.27,.11,6.58,1,21)
  // The rib network is visible from a low position under the arch.
  for(const offset of [-1.94,-.72,.72,1.94]){
    b.arch('ashlar',0,spring,z+offset,r-.17,peak-.17,.36,.36,1.08,15)
    for(const sign of both)b.shaft('ashlar',sign*r,0,z+offset,.238,spring,1.03,8)
  }
  const top=archLine(0,spring,r+3.48,peak+3.48,12)
  for(let i=1;i<top.length-1;i++) {
    const [px,py]=top[i],h=i===12?9.21:i%3===0?4.81:1.19
    for(const sign of both) {
      if(i%3===0)pinnacle(b,px,py-.17,z+sign*2.31,i===12?1.45:.89,h,i===12?2:1)
      else b.lathe('brass',px,py-.29,z+sign*2.54,[[0,.22],[.7,.17],[.98,.27],[1.63,.012]],5,.91)
    }
  }
  for(const sign of both) {
    b.at(0,spring+peak+1.36,z+sign*3.077,sign===1?0:pi,()=>{
      b.ring('ashlar',0,0,-.11,1.67,.32,.79,1.12,36)
      b.ring('darkStone',0,0,-.21,.001,1.695,.41,.69,36)
      seal(b,0,0,.068,1.53,'gold',true)
    })
    // Stepped flying buttresses between the gate and the western and eastern ranges.
    flier(b,[sign*23.69,18.33,-19.27],[sign*24.82,11.22,-5.4],.93)
    b.at(sign*20.29,0,-17.23,pi/2,()=>{
      b.taper('stone',-11.83,-16.5,sign*4.53,4.73,5.32,28.44,2.23,2.86,.46,.91)
      b.box('ashlar',-11.83,11.39,sign*4.53,3.21,1.27,3.37,.79,1.02)
      pinnacle(b,-11.83,12.03,sign*4.53,2.32,9.9,2)
    })
  }
  const slices=archLine(0,spring,r,peak,4)
  for (let i=0;i<slices.length-1;i++) {
    const [a,ya]=slices[i],[c,yc]=slices[i+1]
    props.air.push([a,c,z-3.35,z+3.35,Math.min(ya,yc)-.12,Math.max(ya,yc)+4.87])
  }
  props.air.push([-2,2,z-3,z+3,38.12,50.3])
}

// The older undercroft drains to the north. Its sloping foot courses run
// into the rock and four iron strainers sit below the lancets of the hall.
function footings(b,props){
  const pitch=7.43
  b.at(0,0,-25.18,pi,()=>{
    b.taper('darkStone',0,-37,.1,35.8,4.62,18.97,33.02,2.06,.26,.65,0,-.52)
    b.box('ashlar',0,-17.94,-.137,33.42,.56,2.06,.42,.76)
    b.taper('stone',0,-17.71,-.14,33.11,1.94,.86,32.5,1.16,.62,.54,0,-.29)
    b.box('ashlar',0,-16.93,-.26,32.54,.245,1.62,.68,.88)
    for(let j=-2;j<=2;j++){
      const x=j*pitch
      b.taper('darkStone',x,-32,.92,5.28,6.84,11.16,3.68,4.16,.29,.56,0,-.42)
      b.box('ashlar',x,-20.75,.583,3.81,.53,4.28,.41,.65)
      b.taper('stone',x,-20.53,.53,3.67,4.09,2.86,2.91,2.95,.56,.7,0,-.66)
      b.box('ashlar',x,-17.71,-.07,3.06,.47,3.28,.54,.73)
      b.taper('ashlar',x,-17.49,-.088,3,3.24,1.86,2.28,2.67,.81,.63,0,-.5)
      b.box('stone',x,-15.6,-.32,2.71,.31,2.91,.68,.89)
      if(j===2)continue
      const bay=x+pitch*.5
      b.box('darkStone',bay,-20.46,.51,3.19,4.82,1.27,.28,.59)
      b.lancet('darkStone',bay,-21.7,1.153,.893,1.958,1.243,.031,.044,4)
      b.arch('stone',bay,-19.743,1.08,.882,1.226,.359,.859,.69,6,.21)
      for(const d of both)b.box('stone',bay+d*1.059,-20.813,1.071,.359,2.147,.88,.46,.69)
      for(let k=-3;k<=3;k++){
        const h=3.17-Math.abs(k)*.21-.049*k*k
        b.box('iron',bay+k*.239,-21.7+h*.5,1.262,.083,h,.112,.49,.89)
      }
      for(const y of [-20.85,-19.89])b.box('iron',bay,y,1.343,1.9,.11,.135,.68)
      b.box('stone',bay,-21.59,1.251,2.75,.43,1.36,.44,.53)
    }
    props.air.push([-16.65,16.65,-29.22,-25,-35,-16.7])
  })
}

function deck(b,props) {
  b.chunk('Dragon terrace • machicolations and flood channels')
  const low=Math.min(-64,props.ground(-23,-25)-11,props.ground(23,-25)-11)
  b.taper('darkStone',0,low,0,44.1,47.5,-low-6.73,45.45,49.11,.42,.82)
  b.taper('stone',0,-6.74,0,45.51,49.13,4.47,47.84,51.45,.51,.84)
  b.box('ashlar',0,-2.37,0,48.27,.56,51.88,.82,.98)
  b.box('stone',0,-1.31,0,47.75,1.69,51.38,.63,.89)
  b.box('paving',0,-.26,0,48.26,.48,51.79,.52,.59)
  props.air.push([-24.01,24.01,-25.87,25.87,low,-.006])
  for(let i=0;i<3;i++){
    const rot=i===0?pi:i===1?pi*.5:-pi*.5,offset=i===0?25.18:23.26
    b.at(sin(rot)*offset,0,cos(rot)*offset,rot,()=>{
      const count=i===0?6:7,step=i===0?7.43:7.03
      for(let j=0;j<=count;j++) {
        const x=step*(j-count/2)
        b.taper('stone',x,low,-.58,3.28,4.22,-low-4.83,2.26,2.73,.38,.88)
        b.taper('ashlar',x,-5.21,-.48,2.31,2.63,2.91,2.86,3.74,.58,1)
        b.box('ashlar',x,-4.92,-.26,2.84,.53,3.35,.75,.92)
        if(j<count) {
          b.arch('ashlar',x+step*.5,-12.11,-.48,step*.5-1.01,5.53,.84,2.03,.87,7,.17)
          const mid=x+step*.5
          // A thick reveal bridges the batter of the wall behind the glass.
          b.box('darkStone',mid,-13.47,-.746,1.79,6.66,1.117,.41,.59)
          b.arch('ashlar',mid,-11.22,-.201,.687,.94,.26,.61,.78,6,.14)
          for(const d of both)b.box('ashlar',mid+.817*d,-13.76,-.198,.26,5.08,.609,.48,.76)
          b.box('ashlar',mid,-16.413,-.22,2.025,.31,.953,.58,.75)
          windowBay(b,mid,-16.22,-.18,1.07,5.68,1,b.rand()*.46)
        }
      }
    })
  }
  for (const sign of both) {
    b.at(sign*23.78,0,0,sign*pi/2,()=>{
      b.box('stone',0,.322,0,49.94,.67,.86,.61,.82)
      b.box('ashlar',0,.714,0,50,.173,1.05,.92,1.12)
      b.box('iron',0,1.18,0,49.81,.077,.078,.92)
      for(let j=0;j<7;j++){
        const px=(j-3)*7.69
        b.box('stone',px,.541,0,1.09,1.089,1.12,.63,.93)
        b.box('ashlar',px,1.13,0,1.28,.21,1.3,1.03)
        if(j>0&&j<6&&j%2===1)lantern(b,props,px,1.23,0,.74,1.03)
        if(j<6)for(let i=1;i<16;i++)b.box('iron',px+i*7.69/16,.96,0,.037,.46,.037,.92)
      }
    })
    for(const level of [-24.67,-23.81])b.tile('inlay',sign*7.65,.014,level,15.25,.087,.74)
  }
}

function apron(b) {
  b.chunk('Landing stones • scored slate and the Orrel compass',400,false)
  // Unequal staggered courses. UVs remain in keeping with the masonry elsewhere.
  let z=-25.92
  while(z<25.88){
    const d=Math.min(25.88-z,1.29+b.rand()*.46)
    let x=-24.15
    while(x<24.13) {
      const width=Math.min(24.13-x,1.21+b.rand()*1.89)
      const color=.71+b.rand()*.27
      if(width>.03&&d>.03)b.tile('paving',x+width/2,-.0035+b.rand()*.004,z+d/2,width-.018,d-.018,[color*.988,color,color*1.02])
      x+=width
    }
    z+=d
  }
  const annulus=(r,t,a,e,m,c,segments=8)=>{
    for(let i=0;i<segments;i++) {
      const s=a+(e-a)*i/segments,u=s+(e-a)/segments
      const pt=(rr,ang)=>[sin(ang)*rr,.011,-7+cos(ang)*rr]
      b.face(m,pt(r,s),pt(r+t,s),pt(r+t,u),pt(r,u),c)
    }
  }
  for(let i=0;i<9;i++) {
    const a=tau*i/9+pi,half=pi/9
    const m=i?'inlay':'restored'
    annulus(10.03,.079,a-half+.006,a+half-.006,m,.75)
    annulus(10.28,.046,a-half+.006,a+half-.006,m,.81)
    annulus(9.49,.037,a-half+.002,a+half-.002,m,.72)
    annulus(9.47,.85,a-.005,a+.005,m,.78,1)
    annulus(8.76,.51,a-.005,a+.005,m,.78,1)
  }
  for(const side of both)for(const from of [-10.28,-6.21,-2.37]) {
    const x0=side*(1.69+b.rand()*1.06)
    for(let j=0;j<3;j++) {
      const x=x0+side*j*.17,y=.014,l=.76+b.rand()*.61
      const dx=.12*side+(.05-.08*b.rand())
      for(let k=0;k<6;k++){
        const at=(n,w)=>[x+dx*Math.sin(n/6*1.45)+w,y,from-l*n/6]
        const width=.013+.012*sin(pi*k/6),next=k===5?.002:width
        b.face('darkStone',at(k,-width),at(k,width),at(k+1,next),at(k+1,-next),.58)
        b.face('ashlar',at(k,-width-.009),at(k,-width),at(k+1,-next),at(k+1,-next-.004),.87)
      }
    }
  }

}

function moorings(b,props){
  b.chunk('Mooring iron • chased rings and chain',165)
  for(const side of both)for(const end of [-1,1]){
    const x=side*12.91,z=-6.49+end*8.54
    b.at(x,0,z,side*.24,()=>{
      b.tile('contact',0,.024,0,2.81,2.82,.9,0,true)
      b.lathe('iron',0,0,0,[[0,.52],[.086,.48],[.14,.398],[.154,.057]],12,.92)
      for(let i=0;i<6;i++)b.lathe('brass',.37*sin(i*tau/6),.098,.37*cos(i*tau/6),[[0,.061],[.071,.049],[.095,.018]],6,.97)
      b.box('iron',0,.21,0,.193,.237,.24,1.1)
      b.torus('brass',0,.494,0,.321,.051,.89,48,12)
      const amount=side===end?9:14
      for(let i=0;i<amount;i++){
        const zc=i*.157+.051,high=.279*Math.exp(-i*.814)+.084
        b.at(.21*sin(i*.33),high,zc,pi/2+.4*sin(i*.22),()=>{
          const outer=[],inner=[]
          for(let k=0;k<=9;k++){
            const a=tau*k/9
            outer.push([.135*sin(a),.083*cos(a)])
            inner.push([.096*sin(a),.047*cos(a)])
          }
          if(i%2)b.band('iron',outer,inner,0,.047,1.16)
          else {
            for(let k=0;k<9;k++){
              const [a,c]=outer[k],[d,e]=outer[k+1]
              b.rod('iron',[a,-.017,c],[d,-.017,e],.023,1.12,4)
            }
          }
        })
      }
    })
    props.solids.push([x-.47,x+.47,z-.47,z+.47])
  }
}

function deskSet(b){
  // The quill uses a bent midrib with separate vanes. The barbs and the
  // split in the plume come from the same cut-out and normal map.
  b.at(-.601,.961,.18,-.27,()=>{
    b.tile('contact',0,.002,0,.41,.367,.93,0,true)
    b.lathe('brass',0,0,0,[[0,.093],[.017,.098],[.036,.084],[.046,.072],[.117,.074],[.136,.066],[.159,.039],[.166,.058],[.182,.061],[.187,.033],[.163,.027]],16,.83,0,true)
    b.lathe('iron',0,.169,0,[[0,.031],[.001,.001]],12,.16)
    const at=(u,t)=>[-.133*t-.069*t*t+u*.105,.164+.388*t-.059*t*t+u*.052,.084*t-.034*t*t+u*.044+Math.abs(u)*.021+.009*sin(t*5.14)]
    for(let j=0;j<12;j++){
      const u=j/12,v=(j+1)/12
      for(const a of [-.5,0])b.face('quill',at(a,u),at(a+.5,u),at(a+.5,v),at(a,v),.93,1,a+.5,u,.5,1/12)
      if(j<5)b.rod('paper',at(0,u),at(0,v),.0021,.88,5,.002)
    }
  })
}

function wax(b){
  const count=67
  const ridge=(k,r,y,w=0)=>{
    const a=tau*k/count
    const radius=r+w*(.39*sin(9*a)+.57*cos(5*a)+.25*sin(3*a)+.17*cos(14*a)+.092*sin(19*a))
    const rise=w*(.19*sin(6*a)+.11*cos(13*a))
    return [sin(a)*radius,y+rise,.093+cos(a)*radius]
  }
  // A lip of wax squeezes out from beneath the die and cools unevenly.
  const edges=[[.057,.979,.006,.43],[.059,.984,.0067,.61],[.058,.988,.0063,.83],
    [.055,.991,.0057,.93],[.051,.992,.0042,1.03],[.048,.994,.0021,.79],[.044,.996,0,.73]]
  const mesh=b.block('wax')
  const start=mesh.reserve(edges.length*(count+1),count*(edges.length-1)*6)
  for(let i=0;i<edges.length;i++)for(let j=0;j<=count;j++){
    const point=ridge(j,...edges[i])
    const prev=ridge(j,...edges[Math.max(0,i-1)]),next=ridge(j,...edges[Math.min(i+1,edges.length-1)])
    const left=ridge(j-1,...edges[i]),right=ridge(j+1,...edges[i])
    const along=right.map((v,k)=>v-left[k]),up=next.map((v,k)=>v-prev[k])
    const normal=along.map((_,k)=>{
      const x=(k+1)%3,y=(k+2)%3
      return along[x]*up[y]-along[y]*up[x]
    })
    const scale=Math.hypot(...normal)||1
    mesh.vertex(b.f,...point,...normal.map(v=>v/scale),j/count,i*.021,edges[i][3])
    const t=start+i*(count+1)+j
    if(i&&j)mesh.quad(t-count-2,t-count-1,t,t-1)
  }
  b.lathe('wax',0,.988,.093,[[.008,.044],[.011,.042],[.012,.039],[.011,.037],[.007,.035],
    [.006,.034],[.006,.021],[.007,.019],[.006,.017],[.006,.0001]],64,.84,0,true)
  for(let i=0;i<9;i++) {
    const a=pi+i*tau/9
    const m=i?'wax':'restored'
    const point=(r,t,h=.997)=>[r*sin(t),h,.093+r*cos(t)]
    for(let j=0;j<5;j++){
      const t=a-.267+j*.1068,e=t+.1068
      b.face(m,point(.023,t),point(.032,t),point(.032,e),point(.023,e),1.29,1.12)
      b.face(m,point(.032,t,.994),point(.032,e,.994),point(.032,e),point(.032,t),.64,1.07)
      b.face(m,point(.023,e,.994),point(.023,t,.994),point(.023,t),point(.023,e),.71,1.16)
    }
    if(i)b.lathe('wax',.027*sin(a),.996,.093+.027*cos(a),[[0,.002],[.002,.0012],[.0026,.0001]],7,1.42)
  }
  b.face('wax',[0,.997,.11],[.005,.997,.093],[0,.997,.076],[-.005,.997,.093],1.47)
  b.tile('contact',0,.9816,.093,.175,.167,.88,0,true)
}

function writingTable(b,props) {
  b.chunk('The sealed letter • oak, silver and wax',176)
  b.at(-10,0,3,-pi*.5,()=>{
    escritoire(b)
    b.at(.155,-.005,.04,.14,()=>{
      b.tile('contact',0,.972,0,.89,.69,.94,0,true)
      b.box('paper',0,.976,0,.499,.008,.389,.69,1)
      b.tile('letter',0,.981,0,.49,.38,1,0,true)
      b.at(-.169,0,0,0,()=>{
        wax(b)
        b.box('cloth',0,.984,-.062,.053,.004,.257,.81)
        for(const i of both)b.box('brass',i*.023,.986,-.064,.0014,.001,.252,.86)
      })
    })
    // The scanned bindings face the returning player, with their backs against the inkwell.
    b.tile('contact',-.64,.962,-.192,.73,.57,.92,0,true)
    props.books.push([...b.xyz(-.63,.961,-.186),pi*.54,1.22])
    b.tile('contact',.739,.9619,-.26,.71,.69,1,0,true)
    lantern(b,props,.739,.969,-.26,0,.633,false)
    deskSet(b)
  })
  props.solids.push([-10.77,-9.23,1.801,4.199])
}

export function terrace(b,props) {
  props.solids.push([-23.5,-21.11,-2.32,25.83],[-25.5,-22.35,-7.9,-3.49],[22.35,25.5,-7.9,-3.49])
  deck(b,props)
  footings(b,props)
  launchFrame(b,props)
  apron(b)
  moorings(b,props)
  writingTable(b,props)
}
