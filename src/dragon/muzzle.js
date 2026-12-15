import {V,colour,mix,smooth,bell,randomStream} from './mesh.js'

// Labial scales follow two different bones. Their edge turns right around
// the premaxilla, so a frontal view and a profile meet without a joint.
export function muzzle(face,jaw,surface){
  const rand=randomStream(9728)
  function skin(s,elevation,lower){
    const d=Math.abs(s),sign=s<0?-1:1
    const elbow=.353
    let p
    if(d<elbow){
      const angle=d*Math.PI*.5/elbow
      const plane=Math.cos(elevation)
      const z=-1.79-(lower?.113:.168)*plane*Math.cos(angle)
      const a=Math.atan2(Math.sin(elevation),Math.sin(angle)*plane)
      p=surface(z,a,lower)
    }else p=surface(-1.79+d-elbow,elevation,lower)
    p.x*=sign
    return p
  }
  function plate(lower,start,end,j,rank){
    const upper=!lower
    const top=rank>0
    const s=(lower?jaw:face).surface('plates')
    const centre=(start+end)*.5,span=end-start
    const frontal=1-smooth(.24,.41,Math.abs(centre))
    const main=j===0
    const bias=(rand()-.5)*.08,tilt=.055+.135*rand()
    const depth=(.77+rand()*.46)*(main?.017:top?.006:lower?.008:.012)
    const mood=rand(),seed=.06+.89*rand()
    const base=upper?colour(0x323644).lerp(colour(0x56504b),.02+.34*mood):
      colour(0x423c40).lerp(colour(0x786c66),.18+.29*mood)
    const count=main?10:top?4:6
    const strength=[-.31,.48,.83,.95,.97,.8,.39,-.67]
    const spread=[.29,.44,.52,.55,.54,.48,.36,.29]
    s.grid(count,7,(u,v,i,k)=>{
      const edge=u*2-1,w=Math.abs(edge)
      const skew=main?0:Math.sign(centre)*(tilt+.16+.16*(1-frontal))
      const t=centre+span*(edge*spread[k]+(skew+bias)*(v-.38))
      const tooth=upper?-.92:.96
      const root=upper?.014:-1.21
      const nick=bell((t+.113)/.016)
      const roughness=.048*Math.sin(3.54+seed*31+w*4+v*8)+.031*Math.sin(t*273+v*4.22)
      const corner=main?.14:.078
      const f=v-.08+roughness*.62-corner*w*w*v
      let a=top?mix(.694,-.16,f):mix(root,tooth,f)
      a+=(upper?-1:1)*(.041*Math.sin(t*25)+.04*Math.cos(t*54)+bias)
      if(main&&upper)a-=.23*bell(edge/.44)*v
      if(!top&&upper)a+=.19*nick*v*v
      const p=skin(t,a,lower)
      const along=skin(t+.0009,a,lower).sub(skin(t-.0009,a,lower)).normalize()
      const up=skin(t,a+.003,lower).sub(skin(t,a-.003,lower)).normalize()
      const n=V().crossVectors(up,along).normalize()
      const height=strength[k]*(1+.13*bell(edge/.22))-.93*w**4+roughness
      const rise=(1+.22*frontal)*depth*height
      p.addScaledVector(n,rise)
      if(!top&&upper){
        // A small worn beak and the chipped rim to its left.
        p.y-=.01*height*v+.018*bell(t/.04)*v
        p.z-=.009*height*frontal*v
        const e=(1-.87*frontal)*smooth(.08,.92,v)
        p.x*=1+.22*e
        p.y-=(.027+.014*Math.sin(seed*15))*e
      }else if(lower){
        p.y+=.013*height*v
      }
      const worn=.08*bell((v-.76)/.065)+.24*nick*v*v
      const tint=base.clone().multiplyScalar(.75+.29*height+roughness*1.25+worn)
      const idx=s.vert(p,tint,.38*u+seed,.58*v+seed,null,.87*smooth(.44,-.12,height))
      s.grown(idx,u,v,seed)
    },lower)
  }
  for(const lower of [false,true]){
    const w=lower?.04:.05
    plate(lower,-w,w,0,0)
    for(const sign of [-1,1]){
      let pos=w
      for(let j=1;pos<(lower?1.67:1.21);j++){
        const len=(.047+.037*rand())*(lower?.91:1.15)*(1+smooth(.32,1,pos)*.62)
        const start=pos-.006,end=pos+len+.006
        plate(lower,sign<0?-end:start,sign<0?-start:end,j,0)
        pos+=len
      }
      // Leave the delicate lining of either nostril uncovered.
      if(lower)continue
      let t=0
      for(let j=1;t<.323;j++){
        const end=t+.044+rand()*.029
        plate(lower,sign<0?-end:t,sign<0?-t:end,j,1)
        t=end-.006
      }
    }
  }
}


// The cheek overlaps the hinge at full gape. The folds beneath the row
// of horn bases gather at the corner of the mouth, behind the last tooth.
export function cheek(work,side){
  const skin=work.surface('plates')
  function mass(v,a){
    const c=Math.cos(a),s=Math.sin(a)
    const blend=smooth(.02,.56,v)
    const y=-.206+.128*blend
    const sweep=Math.sin(Math.PI*v)**.61
    const ridge=Math.sin(12*a-.78*Math.sin(3*a)-3.61*v)
    const fold=.015*ridge*smooth(.1,.7,c)*smooth(.86,.59,v)
    const width=(.082+.129*blend+fold)*sweep
    const height=(.092+.198*blend)*sweep
    const centre=.239+.204*smooth(0,.48,v)
    return V(side*(centre+width*c),y+height*s,-.971+1.047*v)
  }
  skin.grid(26,24,(u,v)=>{
    const a=u*Math.PI*2
    const p=mass(v,a)
    const lower=smooth(.32,-.9,Math.sin(a))
    const tint=colour(0x34333a).lerp(colour(0x645351),lower)
    const out=smooth(.16,.46,v)*smooth(.93,.65,v)*smooth(-.5,.69,Math.cos(a))
    skin.vert(p,tint.multiplyScalar(.38+.53*out),1.26*u,v,null,.55-.34*out)
  },side<0,true)
  const rand=randomStream(9947+side)
  for(let j=0;j<5;j++){
    for(let i=0;i<4;i++){
      const v=.28+.097*i+.032*(j%2)
      const a=-.9+.34*j+.1*rand()-.29*v
      if(v<.39&&a>.1)continue
      const p=mass(v,a)
      const along=mass(v+.004,a).sub(mass(v-.004,a)).normalize()
      const up=mass(v,a+.01).sub(mass(v,a-.01))
      const n=up.cross(along).multiplyScalar(side).normalize()
      const tint=colour(j<2?0x61524b:0x3e3e47,.67+.42*rand())
      along.y+=.14*(j-2)
      work.plate('plates',p,n,along,.109+.022*rand(),.16+.044*rand(),.036+.012*rand(),tint)
    }
  }
}

