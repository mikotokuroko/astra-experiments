import {pi,sin,cos,random} from './masonry.js'
import {windowBay} from './ornament.js'

const both=[-1,1]

// The east ranges were domestic rooms added to an older fortified tower.
// The roof apertures are housed in stone with projecting hoods and dormers.
// All distances are local to one side of the tower. Positive Z faces out.
function dormer(b,x,y,z,w,h,warm,metal){
  const top=y+h*.674,d=w*.88
  b.box('darkStone',x,y+h*.323,z-d*.5,w,h*.69,d,.48,.87)
  b.box('ashlar',x,y+.039,z-.22,w+.25,.29,.68,.79,1.12)
  b.face('stone',[x-w*.5,top,z],[x+w*.5,top,z],[x,y+h,z],null,.76,.99)
  b.taper(metal,x,top,z-d*.5,w+.31,d+.44,h*.356,.04,d+.34,.63,.86)
  for(const s of both){
    b.rod('ashlar',[x+s*(w*.5+.14),top-.04,z+.21],[x,y+h*1.043,z+.21],.119,.98,5,.09)
  }
  windowBay(b,x,y+.25,z+.02,w*.556,h*.627,1,warm?.61:[.032,.044,.052])
  b.lathe('brass',x,y+h,z+.14,[[0,.081],[.29,.14],[.79,.011]],5,.88)
}

// A short slope sheds snow into the gutter before a steep slate needle.
// Four lead hips carry the material changes across the corners.
export function needle(b,w,t,h,broad){
  const rings=broad?
    [[0,w+1.13],[.21,w*.777],[.365,w*.627],[.47,w*.615],[.485,w*.691],[.84,w*.165],[1,.18]]:
    [[0,w+1.14],[.083,w*.769],[.29,w*.693],[.352,w*.588],[.728,w*.242],[1,.145]]
  for(let k=1;k<rings.length;k++){
    const [p,r]=rings[k-1], [q,s]=rings[k]
    const material=broad&&k===3?'stone':broad&&k===4?'ashlar':'roof'
    b.taper(material,0,t+p*h,0,r,r,(q-p)*h,s,s,.69,k===4?.94:1.09)
    if(material==='stone')continue
    for(const u of both)for(const v of both){
      b.rod('iron',[u*r/2,t+p*h,v*r/2],[u*s/2,t+q*h,v*s/2],.084,.96,5)
    }
  }
  b.lathe('brass',0,t+h-.47,0,[[0,.14],[.1,.31],[.39,.26],[.51,.12],[1.46,.059]],6)
  for(let i=0;i<4;i++){
    const a=pi*i*.5
    b.at(0,t,0,a,()=>{
      if(broad){
        for(const s of both)dormer(b,s*.175*w,.044*h,.512*w,w*.19,h*.18,i===2&&s>0,'roof')
        for(let j=-1;j<=1;j++)windowBay(b,w*.166*j,h*.377,w*.317,w*.078,h*.074,0,
          j===0&&i%2===0?.42:[.022,.032,.043])
      }else{
        dormer(b,0,.044*h,.481*w,w*.317,h*.194,i===1,'verdigris')
        for(const s of both){
          const eave=s*w*.272
          b.rod('iron',[eave,-.26,.493*w],[eave,.185*h,.358*w],.082,.98,6)
        }
      }
    })
  }
}

// Belfry-side stair, east prospect and the two towers over the valley.
// Weathered to different ages. No new supports enter the open flight lane.
export function stoneFaces(b,x,z,w,t,style){
  const watch=x===97, prospect=x===54&&z<0, stairs=x===20||x===-35, north=x===91||x===-70
  if(!(watch||prospect||stairs||north))return
  const state=b.rand
  b.rand=random(398477+x*801+z)
  const rows=Math.floor(t/13.2)
  const h=Math.min(t/rows*.633,w*.94), sill=t-2.84-h
  const pilaster=w*.357
  for(let i=0;i<4;i++){
    const angle=i*pi*.5
    const principal=i===2||i===1&&x>0||i===3&&x<0
    b.at(sin(angle)*w*.5,0,cos(angle)*w*.5,angle,()=>{
      if(principal){
        for(const side of both){
          // Projected jambs and water tables carry the weight of the eaves.
          const px=side*pilaster
          b.taper('stone',px,3.5,.17,w*.084,.78,t-5.26,w*.055,.37,.47,.98,0,-.023)
          b.taper('ashlar',px,t-3.17,.27,w*.069,.56,1.64,w*.104,1.059,.73,1.01,0,.16)
          b.box('ashlar',px,t-1.42,.43,w*.11,.35,1.167,.91,1.18)
          if(watch||north){
            b.rod('darkStone',[px,t-1.4,.82],[px,t-1.69,1.886],.224,.89,5,.143)
            b.box('ashlar',px,sill-.516,.433,w*.138,.533,1.016,.72,1.07)
          }
        }
        for(let j=0;j<(watch?4:north?3:2);j++){
          if(sill-j*t/rows<1)continue
          const y=sill-j*t/rows
          const width=w*.666
          b.box('darkStone',0,y-.36,.207,width,.447,.75,.46,.77)
          b.box('ashlar',0,y-.126,.276,width+.54,.219,.911,.73,1.09)
          if(j===0||watch&&j===2){
            const stem=h-Math.min(h*.475,w*.205*.68)
            for(const s of both){
              const cx=w*.173*s
              if(w<=8)break
              const r=w*.111
              b.arch('ashlar',cx,y+stem,.201,r,w*.148,.137,.287,1.1,4)
              for(const u of both)b.box('ashlar',cx+u*(r+.065),y+stem*.5,.168,.14,stem,.294,.7,.99)
              b.panel('brass',cx,y+stem*.438,.14,.068,stem*.896,.75)
            }
          }
        }
        if(watch||prospect){
          // Thin openings under the parapet and their separate corbels.
          const span=w*.635
          for(let k=-3;k<=3;k++){
            const cx=k*span/7
            b.taper('ashlar',cx,t-2.41,.076,.452,.464,.988,.59,1.084,.61,.94,0,.282)
          }
          b.box('ashlar',0,t-1.27,.614,span+.62,.24,.676,1.03)
          for(const s of both)b.box('brass',s*pilaster,t-2.63,.72,.33,.21,.267,.76)
        }
      }
      if(style===1&&(i===2||watch))dormer(b,0,t+.021,w*.036,w*.243,Math.min(5.8,w*.516),watch&&i===2,'verdigris')
    })
  }
  b.rand=state
}

