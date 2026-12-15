// The eight radial seats are painted separately. The upper seat and the
// missing name are gilded together after the act in the Sepulchre.
export function seal(a,x,y,r,restored,color,opacity=1) {
  const {c,local,fade,line,fill,oval,tau,sin,cos,curve}=a
  local(x,y,0,()=>fade(opacity,()=>{
    for(let i=restored?0:1;i<9;i++)local(0,0,tau/9*i,()=>{
      for(const [d,width,gap] of [[46,1.3,.01],[38,7,.06],[30,1.43,.048]]){
        const p=new Path2D()
        p.arc(0,0,d,-Math.PI/2-Math.PI/9+gap,-Math.PI/2+Math.PI/9-gap)
        line(p,color,width)
      }
      fill('M-3 -29L0 -21L3 -29Z',color)
      oval(0,-38,1.82,1.82,'#46301a')
    })
    line('M0 -25C-3 -1 -9 2 -21 -11C-18 4 -8 11 -4 11L0 26 4 11C8 11 18 4 21 -11C9 2 3 -1 0 -25ZM0 -13L-3 4 0 11 3 4ZM-20 -8 Q-9 6 0 6Q9 6 20 -8M-12 12 Q0 18 12 12M0 -34V-48M-5 -42H5',color,2.58)
  }),r/48)
}
export function hand(a,restored){
  const {fill,line,curve,local,tone,oval,linear,radial,clip,rect,scatter,rnd,choose,jewel,tau,cos,sin}=a
  // Ball of the thumb under a soft doeskin glove.
  const palm='M168 620 C190 599 226 574 242 554 Q249 546 267 539 Q291 525 304 504 Q319 483 341 478 Q355 482 340 493 Q319 508 317 533 Q322 527 340 522 Q351 530 359 545 Q367 565 365 584 Q355 603 344 612 Q323 625 288 639 L227 681Z'
  fill(palm,'#140f11',.86,10)
  function finger(x,y,angle,l,w){
    local(x,y,angle,()=>{
      const shape='M-17 -11 Q6 -13 26 -11 Q47 -12 59 -10 Q79 -9 104 1 C114 7 108 15 99 15 Q73 10 56 11 Q35 13 29 11 Q3 15 -19 11Z'
      fill(shape,'#170f10',.88,3)
      fill(shape,linear(44,-12,42,14,'#7f5b40',[.17,'#bd9166'],[.39,'#9d7350'],[.74,'#603d2b'],'#2d1e19'))
      clip(shape,()=>{
        tone(50,-4,32,7,'#e0b480',.69)
        tone(66,-1,19,14,'#6e4126',.53)
        tone(30,0,14,9,'#663525',.48)
        tone(105,7,17,8,'#cd9a58',.74,.53)
        tone(87,6,11,12,'#38221b',.58,.42)
        curve([40,-9,62,-14,77,-7,101,2],'#ffe0a4',1.86,.71)
        curve([31,7,53,1,78,5,102,10],'#84613d',1.85,.74)
        curve([10,-6,14,-2,17,-11,31,-6],'#d6a478',2.71,.81)
        curve([16,8,39,5,79,8,108,13],'#4b2e23',1.04,.78)
        for(let j=0;j<5;j++){
          const x=29+j*2.72
          curve([x,-8,x+1,-7,x-6,2,x+scatter(2),7],'#43261c',.91,.4)
          curve([x+1,-8,x+2,-7,x-5,2,x+scatter(2),7],'#f2c998',.87,.33)
        }
        curve([61,-9,58,-7,65,-3,60,8],'#472214',1.06,.57)
        curve([60,-9,57,-7,64,-3,59,8],'#edc388',1.03,.57)
        oval(103,4,4,2.7,'#efc287',.51,.62)
        for(let j=0;j<13;j++){
          const x=8*j
          line('M'+x+' '+(7+x*.03)+'l4 .2','#d7ac73',.57,.79)
        }
      })
    },l/109,w/25)
  }
  // Foreshortened fingers close around the edge of the mantle.
  fill('M333 537 L390 527 L376 605 L331 612Z','#301a14',.69,3)
  finger(340,600,-.035,83,22)
  finger(346,581,-.105,104,25)
  finger(342,558,-.145,115,27)
  finger(328,535,-.175,111,26)
  fill(palm,linear(269,533,328,627,'#936547','#ad8359','#82583b','#4f3125','#261917'))
  clip(palm,()=>{
    tone(269,592,60,51,'#6b4331',.73,-.72)
    tone(303,562,57,57,'#d6a87b',.81,-.47)
    tone(314,592,53,26,'#b18c5c',.68,-.11)
    tone(259,573,53,13,'#ad7b53',.61,-.61)
    tone(277,553,53,12,'#e1b580',.83,-.51)
    tone(297,538,30,12,'#efc382',.69,-.82)
    tone(335,549,31,10,'#e3ba84',.81,-.61)
    tone(339,532,22,7,'#ebc383',.79,-.24)
    tone(344,562,29,8,'#af764b',.86,-.53)
    tone(349,585,28,14,'#d6a16d',.68,-.34)
    tone(328,602,37,11,'#ca8e60',.71,-.37)
    tone(313,529,26,10,'#6e4530',.78,-.84)
    tone(314,524,25,9,'#623520',.81,-.62)
    tone(317,505,44,11,'#f6c389',.76,-.73)
    tone(274,624,32,13,'#241717',.48,-.38)
    for(let i=0;i<17;i++){
      const x=233+rnd()*27
      curve([x,565+scatter(21),x+7,563+scatter(19),x+18,599+scatter(12),x+38,633+scatter(12)],i%2?'#3d251e':'#d59160',2+rnd()*4,.39)
    }
    for(const [x,y,i,j] of [[265,575,336,537],[276,590,343,564],[287,602,338,585]]){
      curve([x,y,x+26,y-12,i-15,j+2,i,j],'#543423',2.15,.62)
      curve([x,y-3,x+26,y-15,i-15,j-1,i,j],'#ebc695',1.7,.78)
    }
    line('M264 545Q305 528 321 495 L345 478','#f4c986',1.86,.83)
    curve([268,558,303,541,308,517,315,525],'#804829',1.68,.88)
    curve([321,492,319,500,321,499,330,503],'#653822',1.48,.76)
    curve([318,492,319,502,321,503,332,504],'#f4d598',1.25,.84)
  })
  // Wrist folds and an ivory cuff at the extreme foreground.
  const sleeve='M0 659 Q56 566 151 581 Q177 583 205 569 Q251 566 270 628 Q263 657 293 691 L185 794 L0 794Z'
  fill(sleeve,linear(124,573,165,747,'#382421','#5c3629','#1e191a','#0b1014','#231a1b'))
  clip(sleeve,()=>{
    tone(84,637,128,34,'#a0472b',.66,-.4)
    tone(74,632,114,22,'#381412',.91,-.36)
    tone(128,638,99,23,'#a64223',.57,-.41)
    tone(157,656,133,23,'#4e2118',.85,-.38)
    curve([29,680,89,602,126,591,167,597],'#d97947',5.53,.24)
    curve([3,701,53,665,144,603,193,597],'#170e14',14,.41)
    for(let i=0;i<16;i++){
      curve([108,592+scatter(17),153+scatter(15),590,143+scatter(22),644,205+scatter(11),735],i%2?'#d89553':'#311315',1+rnd()*2,.15)
    }
  })
  fill('M166 588 Q203 564 239 557 Q224 584 267 618 Q287 644 286 667 L225 705 Q178 673 166 588',linear(198,569,256,679,'#e2c69b','#b98f63','#6c4c38','#342623'))
  for(let i=0;i<19;i++){
    const k=i/19,x=235-6*sin(k*5)+51*k,y=563+k*98
    local(x,y,1.31-.88*sin(k*5),()=>{
      line('M-5 -3C-12 -20 11 -15 8 -3L1 24L-2 29Z','#f9d8a5',1.32,.77)
      line('M-6 19L5 -10L7 29M-3 -9L2 -2L-4 28','#51311f',1.3,.83)
      jewel(3,-5,1.93,'#8a6a4c','#f2daa4','#c28e5c')
    })
  }
  fill('M153 578L201 566Q196 626 270 679L225 709Q178 686 153 578',linear(179,570,241,691,'#a47e54','#483126','#3b211b','#130f0f'))
  line('M160 578Q184 682 230 705 M199 567Q195 626 267 678','#d39e54',2.49,.81)
  for(let i=0;i<8;i++){
    const k=i/7
    const [x,y]=a.bezier([171,576,174,602,203,674,246,689],k)
    jewel(x,y,3.35,'#795531','#d9b47d','#b88545')
    line('M'+(x-6)+' '+(y+4)+'q12 -6 16 -11','#c5944f',1.22,.86)
  }
  // The signet is viewed nearly face on, across the middle finger.
  local(370,555,-.187,()=>{
    oval(-4,5,25.4,21.8,'#201311',.72,.13,2)
    rect(-8,-16,16,33,linear(-9,0,8,0,'#62381c','#d7ae5e','#7d531f','#edc87e'))
    oval(0,0,20.73,19.81,linear(-9,-16,9,16,'#a8662c','#ffdb82','#78501d','#421f0d','#c8953f'))
    oval(0,0,18.73,17.93,linear(-8,-13,11,16,'#5d391a','#201410','#58231b','#200f0c'))
    for(let i=0;i<29;i++){
      const t=i/29*tau
      oval(19.5*cos(t),18.66*sin(t),1.04,1.07,i%3?'#ffedaf':'#64411b',.76)
    }
    seal(a,0,0,16.1,restored,'#ffda7d')
    if(restored)tone(1,-13,9,7,'#ffdd90',.39)
    curve([5,-18,7,-18,10,-17,13,-14],'#fffac7',2.22,.96)
    oval(9,-16,2.18,1.64,'#fff5cf')
    oval(-12,14,1.25,.95,'#ffe1a1')
  })
}
