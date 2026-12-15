import {TAU, circle, dice, lancet, lerp, offset} from './masonry.js'
import {ivy, lancetPanel} from './motifs.js'

// The western wall was propped up when the water rose. The two flying
// arches bear against the old square turrets. Only one is still complete.
const westZ=-14.73
const wheelY=19.74
function shore(b,d,sign) {
  const intact=sign<0
  const run=()=>{
    const head=18.23, length=8.26
    const arc=[]
    for(let k=0;k<=16;k++) {
      const t=k/16*Math.PI*.5
      arc.push([9.97+length*Math.sin(t),12.24+6.06*Math.cos(t)])
    }
    const pieces=intact?[arc]:[arc.slice(0,5),arc.slice(11)]
    for(const p of pieces) {
      b.band('lightStone',p,0,1.01,1.24,.78)
      for(const side of [-1,1]) {
        b.band('ashlar',offset(p,-.39),side*.577,.215,.341,.99)
        b.band('ashlar',offset(p,.399),side*.597,.223,.42,1.04)
      }
      const low=offset(p,-.246),high=offset(p,.254)
      for(let k=0;k+1<p.length;k++) {
        const a=.77+.12*Math.sin(k*31.773)
        const gap=(u,i,j)=>u[i].map((x,n)=>lerp(x,u[j][n],.02))
        d.strip('ashlar',[gap(low,k,k+1),gap(low,k+1,k)],[gap(high,k,k+1),gap(high,k+1,k)],0,1.324,a)
      }
    }
    if(intact){
      const line=[[9.92,22.06],[head+.82,14.06]]
      b.band('ashlar',line,0,.567,1.63,.99)
      b.band('darkStone',offset(line,.354),0,.193,1.68,.8)
      // A row of braces descends with the leaded cap. The voids between
      // the braces stay open to the sky and the lake behind the church.
      for(const x of [10.76,11.81,12.74,13.47,16.83,17.64,18.37]) {
        const hi=21.93-(x-9.92)*.875
        const low=12.24+Math.sqrt(1-Math.min(1,((x-9.97)/length)**2))*6.06
        if(hi>low)b.cut('lightStone',x,(hi+low)/2,0,.368,hi-low+.35,.833,.069,.81)
      }
    }
    const h=intact?16.31:13.55
    b.cut('lightStone',19.41,(11.35+h)/2,0,2.63,h-11.35,2.35,.356,.79)
    b.cut('darkStone',19.41,h-.254,0,2.73,.237,2.69,.337,.67)
    b.cut('ashlar',19.41,h,0,2.97,.311,2.871,.336,1.1)
    if(intact) {
      b.turn('ashlar',19.41,0,[[h+.12,1.61],[h+.85,1.17],[h+1.06,1.31],[h+4.39,.122],[h+4.62,0]],4,.89,Math.PI/4)
      for(const s of [-1,1])lancetPanel(d,19.41+.49*s,12.11,1.186,.664,3.14,false,.8,false)
    } else {
      // Chipped bed joints remain where the upper arch came down.
      for(const [x,y,z,w,h,l] of [[12.92,17.96,-.14,.916,.542,.882],
        [12.72,17.59,.371,.792,.33,.503],[12.52,18.307,.213,.62,.308,.722],
        [17.097,15.394,.042,.983,.738,.953],[17.253,15.846,-.251,.597,.628,.745]]){
        d.fragment('ashlar',x,y,z,w,h,l,.831)
      }
      ivy(d,12.461,18.438,.739,3.38,.912,16)
      ivy(d,17.424,15.845,.712,2.192,.592,13)
      b.cut('stone',18.94,h+.44,0,1.58,.65,1.92,.16,.73)
      d.fragment('ashlar',19.44,h+.23,.41,1.18,.56,.72,.69)
    }
    // Dripstones sit under the ends of the arched ribs.
    for(const s of [-1,1]) {
      b.cut('ashlar',head+.117,11.75,.69*s,1.603,.59,1.36,.174,.92)
      b.turn('ashlar',head+.117,.69*s,[[10.28,.244],[11.04,.631],[11.38,.686],[11.49,.813]],6,.88)
    }
  }
  b.at(0,0,westZ,intact?Math.PI:0,()=>d.at(0,0,westZ,intact?Math.PI:0,run))
}

function windowMouldings(b,d,side) {
  // Limestone ring in independently tinted voussoirs. The rear is flatter
  // than the inner chevet, which still carries an undamaged undercut.
  const noise=dice(side<0?88:777)
  const front=side===1
  const l=54
  const ring=(radius,a=0,z=TAU,n=l)=>circle(0,wheelY,radius,n,a,z)
  const edge=front?2.139:1.203
  b.band('darkStone',ring(7.51),1.019,.908,.381,.49)
  b.band('ashlar',ring(7.853),1.016,.158,.44,1.1)
  if(front){
    b.band('darkStone',ring(6.902),2.047,.156,.221,.7)
    b.band('ashlar',ring(7.09),2.115,.129,.21,1.14)
    b.band('ashlar',ring(6.533),1.922,.11,.323,1.06)
  }else{
    b.band('lightStone',ring(7.018),.936,.537,.491,.847)
    b.band('ashlar',ring(6.877),1.192,.16,.291,1.07)
    b.band('darkStone',ring(6.694),.431,.365,1.082,.69)
  }
  for(let k=0;k<l;k++) {
    const a=TAU*(k+.014)/l,z=TAU*(k+.986)/l
    const key=k%6===1
    const radius=7.723+(key?.098:0)
    const reach=front?(key?1.52:1.259)+noise()*.074:.435+noise()*.05
    if(!front||![4,5,13].includes(k)){
      b.strip('ashlar',ring(radius,a,z,1),ring(7.16,a,z,1),.969+reach*.5,reach,.808+noise()*.31)
    }
    if(front&&key&&k!==13) {
      const theta=(a+z)/2
      const x=7.455*Math.cos(theta),y=wheelY+7.455*Math.sin(theta)
      d.band('darkStone',circle(x,y,.189,8),edge+.397,.139,.14,.72)
      d.band('ashlar',circle(x,y,.242,9),edge+.43,.091,.102,1.1)
      d.sheet('brass',circle(x,y,.132,9),edge+.439,.76)
    }
  }
}


function upperWall(b,d,side){
  const inside=side===1
  const noise=dice(inside?5300:6873)
  // A blind arcade under the remnants of the west gable. The shorter
  // outer lights fit between the roofline and the rose.
  for(let j=-4;j<=4;j++) {
    const i=j*side
    const x=j*1.32
    const h=[3.17,3.33,3.56,2.78,1.98][Math.abs(j)]-Math.max(0,.327*i)
    if(i===4) continue
    lancetPanel(b,x,27.996,.915,.87,h,false,.86+noise()*.24,false)
    d.block('ashlar',x,28.05+(h-.9)/2,1.021,.083,h-.91,.18,.91)
  }
  for(const sign of [-1,1]) {
    const x=9.412*sign
    const broken=sign*side>0
    const z=inside?1.914:1.812
    for(const [y,h] of [[10.28,4.68],[16.08,9.33],[26.43,1.26]]) {
      lancetPanel(b,x,y,z,1.098,h,false,.95,h>4)
      for(const k of [-1,1]){
        const xx=x+k*.693
        b.turn('ashlar',xx,z,[[y-.268,.197],[y+.152,.143],[y+h-.29,.132],[y+h,.221]],6,.97)
      }
    }
    for(const y of [9.77,15.52,25.96,28.11]) {
      b.block('darkStone',x,y-.242,z-.214,2.287,.236,.605,.71)
      b.block('ashlar',x,y+.243,z-.208,2.532,.138,.817,1.09)
    }
    // Paired shallow niches occupy the triangular fields left by the wheel.
    for(const upper of [true,false]){
      const y=upper?24.75:12.82
      const u=6.94*sign
      const ring=circle(u,y,.857,18)
      b.sheet('darkStone',ring,.918,.55)
      b.band('ashlar',ring,.978,.182,.218,1.03)
      for(const [dx,dy] of [[0,.325],[-.304,-.187],[.304,-.187]]) {
        d.band('ashlar',circle(u+dx,y+dy,.317,9),1.032,.098,.19,.98)
      }
    }
    if(!broken){
      for(const k of [-1,1]){
        const xx=x+k*.786
        b.turn('ashlar',xx,1.064,[[28.18,.241],[29.84,.216],[30.15,.322],[31.58,0]],4,1,Math.PI*.25)
        // The four arrises taper with the square pinnacle. Each crocket
        // shares the centreline of its rib all the way to the crown.
        const rib=y=>{
          const r=.7989*(34.86-y)/4.76
          return [x+r*k,y,side*.05+r]
        }
        b.pole('ashlar',rib(30.04),rib(34.86),.122,1,6,.046)
        for(let j=0;j<4;j++) {
          const y=30.67+j*.936
          const [rx,,rz]=rib(y),size=1-.097*j
          b.turn('ashlar',rx,rz,[[y-.209*size,.103*size],[y,.267*size],[y+.102*size,.203*size],[y+.261*size,0]],6,.97)
        }
      }
    }
    ivy(d,x,26.256,z+.167,sign<0?4.39:2.13,.8,20)
    if(sign*side>0)ivy(d,sign*6.81,28.31,1.366,2.81,.91,17,.739)
    if(!inside) {
      ivy(d,x,15.89,z+.13,5.51,.93,24)
      ivy(d,sign*8.33,28.04,1.071,5.72,.962,22)
      lancetPanel(b,sign*19.75,1.81,1.176,3.61,8.342,false,.99,true,'roof')
      ivy(d,sign*18.16,11.387,1.287,3.61,.858,17)
    }
  }
  windowMouldings(b,d,side)
}

function towerCaps(b,d) {
  const noise=dice(524)
  b.at(-29.14,0,-17.2,0,()=>{
    for(let j=0;j<4;j++)b.at(0,0,0,j*Math.PI/2,()=>{
      const high=25.31+[17,9,11.32,18.643][j]
      const x=4.99,z=4.99
      for(const y of [5.71,13.81,15.14,24,26.17,31.75,32.28,38.72,41.71]) {
        if(y>high-.681)continue
        b.cut('ashlar',x,y,z,2.731,.305,2.788,.328,1.03)
        b.cut('darkStone',x,y-.233,z,2.544,.19,2.704,.354,.641)
      }
      for(const [y,h] of [[6.48,6.7],[15.9,7.34],[26.53,4.82],[32.96,5.44]]) {
        if(y+h>=high)continue
        lancetPanel(b,x,y,y>25?6.171:6.414,1.323,h,false,.874,false,'roof')
        b.turn('ashlar',x-1.02,y>25?5.973:6.316,[[y-.21,.249],[y+.16,.181],[y+h-.35,.171],[y+h,.238]],6,1)
      }
      // The wall runs into the remaining timber headstock. A few exposed
      // blocks are still held by the turned stone collars on the pillars.
      if(j===0||j===3){
        const rib=lancet(0,32.16,3.91,6.48,10)
        b.band('darkStone',offset(rib,.652),6.13,.439,.312,.63)
        b.band('ashlar',offset(rib,.93),6.198,.233,.408,1.02)
        const sill=offset(rib,1.054)
        const lower=sill.slice(4,17)
        const top=lower.map(([x,y])=>[x,Math.max(40.3-.26*Math.abs(x)+noise()*.418,y+.17)])
        b.strip('stone',lower,top,5.27,1.586,.875)
        for(const k of [-1,1]) {
          b.pole('wood',[k*3.21,32.56,5.364],[k*3.21,36.3,5.364],.161,.693,6)
          b.pole('wood',[k*3.49,32.65,5.48],[k*1.567,35.04,5.48],.196,.769,4)
        }
        b.block('wood',0,35.08,5.44,7.49,.392,.621,.79)
      }
    })
  })
  d.at(-29.14,0,-17.2,0,()=>{
    for(let k=0;k<4;k++)d.at(0,0,0,k*Math.PI/2,()=>{
      if(k===3||k===0) {
        ivy(d,-2.897,39.196,6.21,5.876,.867,29)
        ivy(d,1.17,39.976,6.102,3.426,1.021,19)
      }
      for(const s of [-1,1]){
        const h=k===1?1.48:2.891
        d.block('ashlar',4.87+s*.773,32.724+h*.5,6.104,.141,h,.261,.97)
      }
      if(k===0){
        d.fragment('ashlar',4.716,42.508,5.173,1.874,.821,1.592,.91)
        d.fragment('stone',4.973,42.856,5.351,1.43,1.821,1.132,.847)
        d.fragment('lightStone',5.51,42.447,4.72,1.012,.628,1.479,.97)
        ivy(d,4.548,42.631,6.242,3.192,1.331,18)
      }
    })
  })
}


// The Victorians reused the square foundations at the back of the nave.
// Their slate winding house still carries the old cable drum and guide shoes.
function windingHouse(b,d) {
  const roof=[[-5.941,8.781],[-4.964,9.113],[0,12.085],[4.964,9.113],[5.941,8.781]]
  b.at(0,0,-20.752,Math.PI,()=>{
    b.strip('wood',roof.map(([x])=>[x,8.713]),roof,0,9.421,.52)
    b.band('roof',roof,0,.217,10.102,.97)
    b.band('darkStone',offset(roof,-.117),4.967,.299,.253,.713)
    b.band('ashlar',roof,5.018,.222,.251,1.034)
    b.band('wood',offset(roof,-.449),4.78,.345,.28,1.02)
    b.block('iron',0,12.163,0,.358,.19,10.212,.92)
    b.block('ashlar',0,8.464,4.434,11.12,.325,.725,.978)
    for(const sign of [-1,1]){
      b.block('darkStone',sign*7.167,7.663,2.117,4.127,.27,2.736,.802)
      b.block('ashlar',sign*7.167,7.904,2.117,4.361,.247,2.892,.908)
      b.block('roof',sign*7.167,8.096,2.117,4.397,.172,2.834,.86)
      lancetPanel(b,sign*7.369,1.7,3.548,2.743,5.284,false,.734,true,'roof')
      b.cut('darkStone',sign*4.678,4.21,4.291,1.225,8.414,1.519,.189,.74)
      for(const y of [.33,1.44,4.11,7.88]){
        b.cut('ashlar',sign*4.678,y,4.291,1.419,.301,1.754,.121,.937)
      }
      b.block('wood',sign*3.731,4.347,4.69,.289,7.627,.401,.943)
      b.pole('wood',[sign*3.632,8.857,4.721],[.847*sign,10.791,4.721],.179,.871,5)
      b.pole('iron',[sign*5.746,8.826,5.001],[sign*5.746,8.826,-4.99],.127,.932,7)
      b.pole('iron',[sign*5.672,8.82,2.981],[sign*5.672,.22,2.981],.111,.77,6)
      b.at(5.327*sign,0,-.277,sign*Math.PI/2,()=>{
        for(let j=-1;j<=1;j++)lancetPanel(b,j*2.602,1.192,0,1.794,6.166,false,.83,false)
        b.block('ashlar',0,.778,0,9.943,.38,.385,.92)
      })
      for(const x of [1,2,3]) {
        b.block('iron',sign*x*1.132,10.02-x*.48,4.846,.095,3.665-.931*x,.251,.776)
      }
    }
    b.block('wood',0,10.014,4.72,.281,3.541,.413,.824)
    b.block('darkStone',0,4.265,4.49,7.338,7.628,.17,.376)
    for(let k=0;k<19;k++)b.block('wood',(k-9)*.378,4.22,4.561,.354,7.64,.128,k%3===0?.72:.86)
    for(const y of [1.223,7.46])b.block('iron',0,y,4.698,7.612,.363,.231,.91)
    // Lead seams run down the slope and terminate over the rain gutters.
    for(let k=-5;k<=5;k++){
      for(const s of [-1,1])b.pole('iron',[0,12.211,k*.938],[s*5.134,9.156,k*.938],.049,.715,4)
    }
  })
  d.at(0,0,-20.752,Math.PI,()=>{
    const ring=r=>circle(0,4.518,r,36)
    d.band('iron',ring(2.86),4.959,.354,.537,.933)
    d.band('brass',ring(2.814),5.225,.071,.11,.582)
    d.band('iron',ring(.683),4.977,.42,.676,.79)
    d.pole('wood',[0,4.518,4.548],[0,4.518,5.532],.525,.976,12)
    d.sheet('brass',circle(0,4.518,.528,12),5.527,.72)
    for(let i=0;i<12;i++){
      const a=i*TAU/12
      const point=r=>[r*Math.cos(a),4.518+r*Math.sin(a),4.955]
      d.pole('wood',point(.722),point(2.764),.144,.98,4)
      for(let k=0;k<5;k++){
        const c=a+k*TAU/60
        d.pole('iron',[2.93*Math.cos(c),4.518+2.93*Math.sin(c),4.994],
          [3.127*Math.cos(c),4.518+3.127*Math.sin(c),4.994],.112,.79,4)
      }
    }
    for(const k of [-1,1]) {
      ivy(d,k*7.935,8.014,3.689,2.76,1.49,22)
      ivy(d,k*4.672,8.171,5.176,k<0?2.829:5.65,.85,24)
    }
  })
}

function oldQuay(b,d){
  // The old retaining wall is visible from above the island. The middle
  // buttresses have been cut back for the winding house.
  for(const sign of [-1,1]){
    b.at(0,0,-25.012,Math.PI,()=>d.at(0,0,-25.012,Math.PI,()=>{
      for(const x of [7.7,12.36,16.91,21.51]){
        const xx=sign*x
        b.cut('darkStone',xx,-4.727,-.134,1.83,10.07,1.847,.24,.72)
        b.cut('ashlar',xx,-.363,-.134,2.039,.328,1.947,.257,.94)
        b.cut('lightStone',xx,.352,-.134,2.153,.203,2.021,.291,.91)
        b.cut('ashlar',xx,.518,-.134,1.825,.191,1.718,.254,.784)
        if(x!==12.36)ivy(d,xx-.14,.388,.841,1.563+x*.064,.706,17)
      }
      for(let i=0;i<3;i++){
        const xx=sign*(10.037+4.618*i)
        const rim=lancet(xx,-4.883,1.586,3.211,6)
        b.band('lightStone',rim,.222,.372,.444,.766)
        b.band('ashlar',offset(rim,.312),.207,.19,.541,.92)
        for(const edge of [-1,1])b.block('ashlar',xx+edge*1.591,-6.963,.224,.407,4.272,.426,.729)
        if(i===1&&sign===-1)continue
        b.block('lightStone',xx,-.215,-.142,3.012,.76,1.12,.739)
        b.block('ashlar',xx,.237,-.142,3.073,.183,1.233,.934)
      }
    }))
    // Place vines only where the cap of a vault survives. Each clump grows
    // from the coping and trails down the face towards the landing court.
    const intervals=sign<0?[0,1,3]:[0,2]
    for(const i of intervals){
      const z=-13.4+8.65*i+4.325
      d.at(sign*16.16,0,z,-sign*Math.PI/2,()=>{
        ivy(d,2.586,13.083,.873,4.994,.79,23)
        ivy(d,1.957,13.08,.878,2.848,.62,15)
        ivy(d,-3.414,13.09,.881,2.796,.744,16)
      })
    }
    for(const i of (sign<0?[1,3,4]:[0,2,3])){
      const z=-13.4+i*8.65
      ivy(d,sign*16.161,6.812,z+1.192,2.83,.808,19)
    }
  }
}

export function westwork(b,d){
  for(const side of [-1,1]){
    const angle=side===1?0:Math.PI
    b.at(0,0,westZ,angle,()=>d.at(0,0,westZ,angle,()=>upperWall(b,d,side)))
    shore(b,d,side)
  }
  towerCaps(b,d)
  windingHouse(b,d)
  oldQuay(b,d)
}

