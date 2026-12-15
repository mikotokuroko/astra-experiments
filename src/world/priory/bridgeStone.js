import {TAU,circle,offset,lerp,dice,lancet} from './masonry.js'
import {lantern,ivy} from './motifs.js'
import {stud} from './fittings.js'

// Changes of stone, runoff from the parapet, old lime and a dark lichen
// line at the lake. A second pair of readings of the same local rock scan
// break up the regular three-metre repeat on the faces of the large piers.
export function bridgeWeather(p){
  const scan=p.stone.map
  if(!scan)return
  for(const m of [p.darkStone,p.stone,p.ashlar,p.lightStone,p.paving]){
    m.onBeforeCompile=shader=>{
      shader.uniforms.bridgeScan={value:scan}
      shader.vertexShader='varying vec3 bridgePosition;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nbridgePosition=position;')
      shader.fragmentShader='varying vec3 bridgePosition; uniform sampler2D bridgeScan;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          #include <map_fragment>
          vec3 bp=bridgePosition;
          vec2 slab=vec2(bp.x+.31*bp.z-.21*bp.y,.83*bp.y-.43*bp.z+.08*bp.x);
          vec3 damage=texture2D(bridgeScan,slab*.021).rgb;
          float salt=smoothstep(.14,.4,damage.g);
          vec2 run=vec2(.133*bp.x+.111*bp.z,.012*bp.y+.017*bp.x);
          float rainBand=smoothstep(.137,.389,texture2D(bridgeScan,run+.024*salt).g);
          float sill=min(abs(105.2-bp.y),abs(114.62-bp.y));
          float drip=(.24+.76*smoothstep(68.,98.,bp.y))*(1.-smoothstep(114.6,115.3,bp.y));
          float crust=1.-smoothstep(1.22,3.17,bp.y+1.48*rainBand+1.05*salt);
          float tide=1.-smoothstep(1.8,6.4,bp.y+1.96*salt-1.31*rainBand);
          float shadowLine=1.-smoothstep(.15,3.9,sill);
          float stain=clamp(drip*(.31*shadowLine+.52*rainBand)+.62*tide,0.,1.);
          diffuseColor.rgb*=mix(vec3(.66,.65,.59),vec3(1.17,1.15,1.12),salt);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.563,.55),stain);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.51,.69,.41),crust);
          float wetLane=0.;
          if(bp.y>114.97&&bp.y<115.1){
            float lane=abs(bp.z);
            vec2 road=bp.xz;
            float grain=texture2D(bridgeScan,road*.266).r;
            float track=abs(abs(bp.z+.18*sin(bp.x*.149))-.943+.079*grain+.1*rainBand);
            float worn=1.-smoothstep(.091,.45,track);
            float rut=1.-smoothstep(.025,.142+.054*salt,track);
            float drain=1.-smoothstep(.016,.134,abs(lane-5.063+.01*grain));
            float damp=smoothstep(3.56,6.,lane+.29*grain+.56*salt);
            float organic=smoothstep(4.95,6.6,lane+.56*grain+.86*salt);
            vec2 bond=abs(fract((road+vec2(.009*grain,.007*salt))/vec2(1.47,.942))-.5);
            float mortar=max(smoothstep(.487,.5,bond.x),smoothstep(.479,.5,bond.y));
            mortar*=1.-smoothstep(12.,42.,length(bp-cameraPosition));
            wetLane=clamp(damp*.61+drain*.34+rut*.58,0.,.95);
            diffuseColor.rgb*=(1.+.28*worn-.64*rut-.42*damp-.23*drain-.3*mortar);
            diffuseColor.rgb*=mix(vec3(1.),vec3(.4,.6,.27),organic);
            // Shallow contact shadows remain as moving sunlight clears
            // the towers and as the dynamic shadow volume passes this span.
            if(abs(bp.x-38.)<5.5){
              vec2 axle=mat2(.97524,-.22116,.22116,.97524)*(road-vec2(37.04,3.50));
              vec2 underside=max(abs(axle-vec2(.91,0.))-vec2(1.16,.71),vec2(0.));
              vec2 rear=vec2(axle.x,abs(axle.y)-.968);
              vec2 front=vec2(axle.x-1.953,max(0.,abs(axle.y)-.96));
              vec2 loose=(road-vec2(39.819,2.269));
              float ao=.49*exp(-3.2*dot(underside,underside))
                       +.58*exp(-31.*dot(rear,rear))+.51*exp(-32.*dot(front,front))
                       +.45*exp(-2.59*dot(loose,loose));
              diffuseColor.rgb*=1.-min(.86,ao);
            }
          }else if(bp.y>=116.&&bp.y<117.1){
            diffuseColor.rgb*=mix(.8,1.,rainBand);
          }else if(bp.y<10.){
            diffuseColor.rgb*=mix(vec3(1.),vec3(.43,.57,.34),tide*salt);
          }
        `)
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.34,clamp(.64*tide+.13*stain+.75*wetLane,0.,1.));
        `)
    }
    m.customProgramCacheKey=()=> 'Rookglass bridge weather'
  }
}

// The darker mortar is carried by the continuous arch underneath. Individual
// stones are tapered to its curve. A separate arris catches the early sun.
export function archivolts(d,path){
  const rng=dice(7736),last=path.length-1
  const section=(p,i,o)=>[lerp(p[i][0],p[i+1][0],o),lerp(p[i][1],p[i+1][1],o)]
  for(const [inner,outer,depth,tint]of [[-.22,1.61,7.47,.81],[2.62,4.03,7.17,.74]]){
    const lower=offset(path,inner),upper=offset(path,outer),lip=offset(path,outer+.13)
    for(let j=0;j<last;j++){
      const broad=j===last/2-1||j===last/2||j%8===0
      for(let k=0;k<(broad?1:2);k++){
        const a=(broad?0:k*.5)+.008+rng()*.012
        const b=(broad?1:.5+k*.5)-.009-rng()*.012
        const lo=[section(lower,j,a),section(lower,j,b)]
        const hi=[section(upper,j,a),section(upper,j,b)]
        const cap=[section(lip,j,a+.019),section(lip,j,b-.019)]
        const z=depth+(broad?.21:.025+.13*rng())
        const ash=.71+.35*rng()
        const mat=rng()>.85?'stone':broad?'lightStone':'ashlar'
        for(const s of [-1,1]){
          d.strip(mat,lo,hi,(z-.218)*s,.436,tint*ash)
          d.strip('lightStone',hi,cap,(z-.066)*s,.152,tint*ash)
        }
      }
    }
  }
  // The brick barrel has three sets of individual ribs between its four
  // longitudinal mouldings. The highest point of the arch remains clear.
  const soffit=offset(path,-.145),joint=offset(path,-.239)
  for(let j=0;j<last;j++){
    const p=[section(soffit,j,.012),section(soffit,j,.988)]
    const seam=[section(joint,j,.969),section(joint,j,1)]
    for(const z of [-3.91,0,3.91]){
      const h=z===0?3.43:3.11
      const depth=(rng()-.5)*.071
      const pts=p.map(([x,y])=>[x,y+depth])
      d.strip('ashlar',pts,[path[j],path[j+1]],z,h,.53+rng()*.24)
      d.strip('darkStone',seam,[section(soffit,j,.966),section(soffit,j,1)],z,h,.43)
    }
  }
}

// Hooks are carried by a diagonal wrought stay. The hanging lamp stays
// above the intrados. Wear on the wall beneath follows the same downspout.
function beacon(b,lights,x,y,z,size,drop){
  const width=2.24*size
  b.block('iron',x,y-size*.62,z,.32*size,1.68*size,.33*size,.73)
  b.pole('iron',[x,y,z],[x,y,z+width],.078*size,.78,6)
  b.pole('iron',[x,y-size*1.35,z],[x,y,z+width*.72],.07*size,.71,6)
  b.pole('brass',[x,y+.105*size,z+width],[x,y-.32*size,z+width],.13*size,.83,9,.075*size)
  for(const v of [.04,1.3])stud(b,x,y-v*size,z+.177*size,.093*size,'brass')
  const inset=size*.31
  for(let i=0;i<5;i++){
    const v=(i+1)/5
    b.pole('iron',[x,y-drop*v,z+width],[x,y-drop*v+.13*size,z+width],.065*size,.84,5)
  }
  lantern(b,lights,x,y-drop-.59*size,z+width,size,drop,.84)
  const base=y-drop-.485*size
  b.turn('brass',x,z+width,[[base-inset*1.33,inset],[base-inset*1.09,inset]],8,.86)
}

export function bridgeCrown(b,d,ninth,lamps){
  const y=100.7
  for(const s of [-1,1]){
    const rot=s<0?Math.PI:0
    b.at(0,0,6.47*s,rot,()=>{
      const plaque=circle(0,y,4.02,45).slice(0,-1)
      b.band('ashlar',circle(0,y,4.12,45),1.45,.487,.69,.91)
      b.sheet('darkStone',plaque,1.605,.48)
      b.band('brass',circle(0,y,3.81,45),1.677,.2,.294,.94)
      b.band('trim',circle(0,y,2.46,45),1.663,.094,.224,.77)
      // A flared drip catches light under each projecting balcony.
      for(let i=-8;i<=8;i++)if(Math.abs(i)>0){
        const x=7.885*i
        b.cut('ashlar',x,103.68,.694,1.24,.82,1.66,.16,.82)
        b.cut('darkStone',x,102.83,.24,.844,.949,1.08,.203,.68)
      }
    })
    const nails=(m,start,end)=>m.at(0,0,6.47*s,rot,()=>{
      for(let j=start;j<end;j++){
        const a=j*TAU/9,u=Math.sin(a),v=Math.cos(a)
        stud(m,3.134*u,y+3.134*v,1.852,.184,'brass')
        const angle=Math.PI/2-a
        for(const radius of [2.85,3.39]){
          m.band('brass',circle(0,y,radius,6,angle-.24,angle+.24),1.838,.073,.064,.78)
        }
      }
    })
    nails(d,1,9);nails(ninth,0,1)
    d.at(0,0,6.5*s,rot,()=>{
      for(const k of [-1,1]){
        const x=50.1*k
        d.cut('lightStone',x,82.4,.161,1.234,39.83,.865,.29,.77)
        for(const [v,w] of [[63.7,1.66],[77.82,1.52],[81.07,1.54],[99,1.62],[101.7,1.85]]){
          d.cut('ashlar',x,v,.37,w,.48,1.407,.197,.83)
        }
        beacon(d,lamps,x,80.14,.65,2.48,6.27)
      }
    })
  }
}

// Above water the original construction is visible below later buttresses.
// The low broken stones remain within the edge of the cutwater clearance.
export function foundations(b,d,air,lamps){
  const rng=dice(1194)
  for(const x of [-76,76]) {
    air.push([x-11.74,x+11.74,-21.84,21.84,-9,8.56])
    air.push([x-3,x+3,-20.74,20.74,14.4,23.57])
    b.cut('darkStone',x,.34,0,21.16,2.28,19.96,2.31,.68)
    b.cut('ashlar',x,1.73,0,20.63,.51,19.51,2.28,.67)
    b.cut('stone',x,2.68,0,19.45,1.43,18.78,2.17,.66)
    b.cut('darkStone',x,4.83,0,19.15,2.93,18.56,2.11,.74)
    b.cut('ashlar',x,6.46,0,19.69,.35,19.08,2.13,.8)
    b.cut('stone',x,7.23,0,18.92,1.26,18.61,1.92,.89)
    for(const s of [-1,1]){
      b.at(x,0,s*9,s>0?0:Math.PI,()=>{
        const a=Math.PI/2
        b.turn('darkStone',0,0,[[-1,10.73,12.75],[1.09,10.45,12.68],[1.27,10.31,12.51],
          [1.57,10.2,12.42],[2.32,9.73,12.24],[3.44,8.96,11.03]],6,.75,a)
        b.turn('ashlar',0,0,[[1.34,10.45,12.66],[1.74,10.4,12.61],[1.91,10.08,12.41]],6,.82,a)
        b.turn('stone',0,0,[[3.08,9.51,11.37],[3.62,9.25,11.22],[5.41,8.32,10.06]],6,.68,a)
        b.turn('darkStone',0,0,[[5.29,8.54,10.2],[5.83,8.53,10.18],[6.35,8.15,9.77],
          [8.3,8.12,9.51],[9.48,7.23,8.296],[12.34,6.54,7.4]],6,.72,a)
        for(const [y,w]of [[5.34,8.6],[8.05,8.3],[12.04,7.2],[22.16,6.62],[42.56,6.04],[67.3,5.28]]){
          b.turn('ashlar',0,0,[[y-.31,w*.95,w*1.083],[y-.23,w,w*1.19],[y+.24,w,w*1.19],[y+.44,w*.91,w*1.036]],6,.81,a)
        }
      })
      d.at(x,0,s*9,s>0?0:Math.PI,()=>{
        beacon(d,lamps,0,21.48,6.914,1.87,3.97)
        for(const sign of [-1,1]){
          const u=sign*4.62
          for(let j=0;j<5;j++) {
            // Smaller stones along the base have settled at slightly different levels.
            const h=.52+1.09*rng(),dx=sign*(5.71+2.27*rng()),z=8.97-1.419*j
            d.at(dx,-.28,z,rng()*.8,()=>d.fragment(j%2===0?'stone':'darkStone',0,0,0,
              1.03+2.039*rng(),h,1.19+1.32*rng(),.68+rng()*.15))
          }
          // Root both sprigs in the projecting coping. Follow the six-sided
          // pier instead of placing stems at the corners of its extents.
          ivy(d,u,22.19,4.33,6.31,.46,14)
          ivy(d,sign*4.984,12.16,4.76,4.13,.46,12)
        }
      })
    }
  }
}

// Scaled once during construction so both the export and the shader respect
// larger stones in the load-bearing piers, and finer blocks in the trim.
export function bridgeScale(batch){
  for(const [key,factor] of Object.entries({darkStone:.384,stone:.597,ashlar:.763,lightStone:.81})){
    const uv=batch.parts[key]?.uv
    if(uv)for(let i=0;i<uv.length;i++)uv[i]*=factor
  }
}

export function tollDoor(b,z,broken){
  const head=lancet(0,2.875,1.022,1.483,7)
  const line=[[-1.022,.48],...head,[1.022,.48]]
  b.sheet('darkStone',line.slice().reverse(),z+.03,.33)
  b.band('ashlar',offset(line,.144),z+.182,.348,.49,.73)
  b.band('darkStone',offset(line,.39),z+.064,.122,.268,.61)
  b.band('lightStone',offset(line,.252),z+.24,.079,.424,.82)
  for(let i=-5;i<=5;i++){
    const x=i*.169
    if(broken&&i===2)continue
    const h=3.55-Math.abs(x)*1.07-(broken&&i>0?b.rand()*.923:0)
    b.block('wood',x,.48+h*.5,z+.104,.162,h,.105,.34+.28*b.rand())
  }
  for(const s of [-1,1]){
    b.cut('ashlar',s*1.254,.736,z+.184,.502,.564,.59,.102,.7)
    b.cut('lightStone',s*1.254,2.86,z+.184,.571,.192,.674,.107,.82)
    for(const y of [1.23,2.65]){
      if(broken&&s===1&&y>2)continue
      b.block('iron',s*.54,y,z+.169,1.057,.112,.098,.67)
      for(let n=0;n<4;n++)stud(b,s*(.23+n*.192),y,z+.224,.039,'brass')
    }
    b.band('brass',circle(s*.19,1.68,.079,11),z+.204,.033,.052,.72)
  }
  for(let i=0;i<3;i++)b.cut('ashlar',0,.082+.16*i,z+1.371-.456*i,3.11-.16*i,.181,1.027,.127,.63+b.rand()*.14)
  b.cut('lightStone',0,4.63,z+.156,.328,.708,.715,.06,.88)
  if(broken)ivy(b,-1.165,2.912,z+.501,2.06,.64,13)
}

export function oldRoad(d){
  const rng=dice(6649)
  damagedRoad(d)
  wayCart(d)
  for(const side of [-1,1]){
    for(let i=-68;i<68;i++){
      const x=i*3.94+1.97
      if(Math.abs(Math.abs(x)-76)<3)continue
      d.cut('stone',x,115.032,side*5.31,3.925,.132,.277,.057,.58+.27*rng())
      if(rng()<.377){
        const px=x+2.08*(rng()-.5)
        d.block('iron',px,115.026,side*5.632,.91,.053,.29,.28)
        for(let j=0;j<6;j++)d.block('iron',px+(j-2.5)*.156,115.08,side*5.632,.067,.066,.456,.73)
      }
    }
  }
}

// Clumps of windblown grass in the damaged curbs. The displaced tips inherit
// a little gust movement from the vine shader. All stems begin in a joint.
function damagedRoad(d){
  const rand=dice(793)
  for(const [start,z,length] of [[25,5.34,27],[176,-5.31,26],[-207,5.49,22],[-206,-5.53,20],[-44,5.79,5]]){
    const dir=Math.sign(z)
    for(let i=0;i<length*.83;i++){
      const x=start+rand()*length,v=z+dir*(rand()-.42)*.89
      const h=.24+.69*rand()**2
      for(let j=0;j<12;j++){
        const a=rand()*TAU,r=.22*rand(),w=.053+.128*rand(),y=h*(.64+rand()*.56)
        const [s,c]=[Math.sin(a),Math.cos(a)]
        const u=x+c*r,b=v+s*r
        const mid=[u+c*r*.61+.131*y,114.986+y*.54,b+s*r*.61]
        const tip=[u+c*r*1.37+.265*y,114.99+y,b+s*r*1.49]
        const foot=[u,114.981,b]
        const l=(p,w)=>[p[0]-w*s,p[1],p[2]+w*c]
        const g=.57+rand()*.69,tone=[g*1.18,g,g*.61]
        d.face('ivy',l(foot,-w),l(foot,w),l(mid,.7*w),l(mid,-.7*w),tone,[[0,1],[1,1],[1,.48],[0,.48]])
        d.face('ivy',l(mid,-.7*w),l(mid,.7*w),l(tip,.043*w),l(tip,-.043*w),tone,[[0,.48],[1,.48],[1,0],[0,0]])
      }
      if(i%4===0)d.at(x,115.24,dir*6,dir>0?Math.PI:0,()=>ivy(d,0,0,0,.38+rand()*.61,.74,6))
    }
  }
}

// On the broken southern parapet a freight cart has lost its front axle.
// A rigid basis about the remaining axle keeps the wheels planted as the
// frame tips forward. The loose wheel lies face up in the wet wheel ruts.
function wayCart(d){
  const rand=dice(4383)
  const tipped=(basis,point)=>{
    const mesh=Object.create(basis)
    mesh.face=(m,a,b,c,e,t,uv)=>basis.face(m,point(a),point(b),point(c),e?point(e):null,
      m==='wood'?[.62*t,.94*t,t]:t,uv)
    return mesh
  }
  const wheel=(b,z,half=false)=>{
    const rim=circle(0,0,.701,23,0,TAU*(half?.806:1))
    b.band('wood',rim,z,.122,.138,.41)
    b.band('iron',circle(0,0,.767,23,0,TAU*(half?.816:1)),z,.029,.159,.67)
    for(let i=0;i<12;i++){
      const a=i*TAU/12,r=half&&i>9?.31:.684
      b.pole('wood',[0,0,z],[r*Math.cos(a),r*Math.sin(a),z],.059,.47+.31*rand(),5,.033)
    }
    b.pole('wood',[0,0,z-.133],[0,0,z+.134],.141,.65,10)
    b.pole('iron',[0,0,z-.164],[0,0,z+.17],.094,.74,9)
  }
  d.at(37.04,115.782,3.50,-.223,()=>{
    for(const dir of [-1,1])wheel(d,dir*.968)
    d.pole('iron',[0,0,-1.16],[0,0,1.16],.073,.84,8)
    const s=.323,c=Math.sqrt(1-s*s)
    const b=tipped(d,([x,y,z])=>[c*x+s*y,c*y-s*x,z])
    for(const k of [-1,1]){
      b.block('wood',.842,.105,k*.628,2.796,.213,.156,.43)
      b.block('iron',.842,.195,k*.62,2.776,.072,.168,.71)
      for(let j=0;j<4;j++){
        const x=-.476+j*.886,h=(k===1&&j>1?.176:.758)+.147*rand()
        b.block('wood',x,.28+h*.5,k*.764,.104,h,.087,.55)
        b.block('iron',x,.36,k*.813,.122,.34,.062,.61)
      }
      for(let j=0;j<3;j++) {
        const width=k===-1?2.81:1.571-j*.33
        b.block('wood',width*.5-.563,.47+j*.217,k*.723,width,.185,.066,.26+.29*rand())
      }
    }
    b.block('wood',2.063,-.001,0,.229,.224,1.892,.38)
    for(let i=-3;i<=3;i++)b.block('wood',.868,.264,i*.213,2.866,.129,.207,.416+.23*rand())
    for(let i=0;i<3;i++)b.block('wood',-.502,.466+i*.213,0,.046,.188,1.42,.34+rand()*.21)
    b.block('iron',-.476,1.021,0,.121,.08,1.532,.58)
    // A broken crate wedged in the surviving end.
    b.block('wood',.092,.641,-.119,.974,.596,.89,.36)
    for(const x of [-.301,.464])b.block('iron',x,.646,-.119,.082,.613,.918,.67)
  })
  d.at(39.819,115.165,2.269,-.348,()=>{
    wheel(tipped(d,([x,y,z])=>[x,z,-y]),0,true)
  })
  for(let i=0;i<6;i++){
    const x=40.22+rand()*3.352,z=2.962+rand()*1.641
    d.at(x,115.025,z,rand()*2.44,()=>d.block('wood',0,0,0,.269+rand()*.844,.067,.097+rand()*.07,.27+rand()*.29))
  }
}
