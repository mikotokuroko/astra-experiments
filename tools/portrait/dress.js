// Recessive blue black silk, velvet and the house knot in wire thread.
export function dress(a,variant){
  const {fill,line,curve,rect,local,clip,oval,tone,radial,linear,bezier,path,taper,scatter,choose,rnd,tau,cos,sin,jewel}=a
  const duke=variant===0, matron=variant===1
  const dark=duke?'#0d1317':matron?'#121918':'#210f13'
  const middle=duke?'#293237':matron?'#243930':'#5f181c'
  const bright=duke?'#63594b':matron?'#666340':'#9b3327'
  const copper=duke?'#a28253':matron?'#a98753':'#d65b32'
  const metal=linear(100,451,453,376,'#82562c','#ca9856','#81502d','#f7d48b')
  function braid(nums,w=2,steps=50,bold=false){
    curve(nums,'#170f0d',w*3,.69,.72,.72)
    curve(nums,metal,w*1.76,.63,.53,.58)
    for(let i=0;i<=steps;i++) {
      const k=i/steps
      const [x,y]=bezier(nums,k),q=bezier(nums,k+.01)
      const b=Math.atan2(q[1]-y,q[0]-x)
      oval(x,y,w*1.67,w*.63,choose(['#815630','#e6a863','#c08145','#fae195']),.64+scatter(.22),b-.68)
      oval(x+.41*w,y-.53*w,w*.9,w*.31,'#ffe8ac',.67+scatter(.2),b-.68)
      if(bold&&i%4===0)jewel(x+4*sin(b),y-4*cos(b),3.3)
    }
  }
  function lace(nums,n,w,light) {
    for(let j=0;j<=n;j++){
      const k=j/n,[x,y]=bezier(nums,k),[u,v]=bezier(nums,k+.001),spin=Math.atan2(v-y,u-x)
      local(x,y,spin+scatter(.14),()=>{
        const h=w*(.7+.4*rnd())
        fill('M-5 8Q-4 -7 -7 -14Q-1 -24 6 -15L7 8',linear(-6,-15,8,0,'#d6c09b','#5d4133','#86735a','#ebe1b2'),.63)
        line('M-7 6L-7 -17Q0 -22 6 -17L7 6',light,1.54,.85)
        line('M-6 3L3 -20M-4 -2L-4 -16L4 -2L4 -19','#feeac2',.82,.61)
        for(let i=0;i<3;i++){
          const x=-5+5*i
          line('M'+x+' -15 Q'+x+' -28 '+(x+3)+' -15',light,.91,.89)
          oval(x,-20,1.35,1.55,'#fff4c3',.83)
        }
        jewel(1,-9,h*.133,'#8a764c','#ffefbc','#d4ac79')
      },1.04,w/20)
    }
  }
  function knot(x,y,s,angle){
    local(x,y,angle,()=>{
      for(const k of [-1,1])local(0,0,0,()=>{
        line('M0 16C14 6 21 -13 10 -14C4 -14 4 2 11 -1C14 -3 13 -6 11 -5','#ae7b3e',1.6,.74)
        line('M2 14C14 4 21 -11 11 -14','#efc677',.84,.82)
        curve([14,-2,23,-9,27,-3,21,0],'#c9954f',2.65,.68)
        curve([8,7,12,1,20,0,21,5],'#e2a45a',3,.7)
        line('M6 12Q12 6 19 11','#ad7d45',1.3,.69)
        jewel(19,11,1.6)
      },k,1)
      curve([1,9,-8,-7,1,-15,0,-21],'#d19c50',2.4,.83)
      jewel(0,-17,2.21)
    },s)
  }
  function coat(){
    const silhouette='M192 317 Q164 319 139 361 Q132 372 98 389 C24 415 44 499 26 534 Q-2 607 -13 765L609 795 Q564 694 545 604 C529 539 530 432 472 410 Q417 395 367 373 L345 360 Q330 369 311 398 Q237 352 192 317Z'
    fill(silhouette,linear(94,523,498,433,dark,middle,dark,'#111012',middle,bright))
    clip(silhouette,()=>{
      tone(168,402,160,96,bright,.91,-.48)
      tone(102,455,72,99,copper,.53,.61)
      tone(112,461,51,91,dark,.72,.75)
      tone(90,478,30,71,copper,.41,.31)
      tone(66,505,25,105,'#160e16',.92,.34)
      tone(72,435,32,73,'#c78b4b',.52,.62)
      tone(153,550,84,126,'#1a1214',.83,.25)
      tone(202,444,55,106,dark,.7,-.72)
      tone(443,443,81,62,copper,.81,.31)
      tone(455,424,73,35,'#edab60',.31,.47)
      tone(507,537,29,135,'#1e1314',.62,-.28)
      tone(498,520,21,114,copper,.44,-.19)
      tone(452,600,85,173,dark,.75,-.41)
      tone(500,667,90,138,'#100f11',.75,-.22)
      for(let j=0;j<21;j++){
        const y=388+rnd()*48,x=98+scatter(41),d=100+rnd()*160
        curve([x+51,y-5,x-31,y+63,x+27,y+121,x-47,y+d],j%3?dark:bright,1+rnd()*18,.05+rnd()*.22)
      }
      for(let j=0;j<18;j++){
        const y=391+rnd()*41,x=449+scatter(31),d=150+rnd()*158
        curve([x,y,x+32,y+59,x+7,y+131,x+52,y+d],j%2?dark:copper,1+rnd()*22,.04+rnd()*.21)
      }
      // The fitted bodice.
      fill('M171 371 Q228 391 223 499 L178 795 L477 793 Q458 572 428 512 Q398 410 377 384 L340 363 L312 414 Z',linear(219,510,412,470,'#0c0c10','#1f171a','#26211e','#39302a','#101014'))
      tone(302,495,100,60,'#694c31',.44,.2)
      tone(364,448,72,53,'#766348',.57,-.32)
      for(let j=0;j<15;j++){
        const m=215+j*12.3
        curve([282+(m-289)*.54,433,m+3,506,m+13,569,m+42,691],j%3?'#0d0a0b':'#64452c',j%3?9:6,.56)
      }
      for(let j=0;j<5;j++)for(let q=0;q<4;q++)knot(249+39*q+3*j,475+j*42,.63,-.24+.18*q)
      // The inner collar is gathered from damask and lace.
      fill('M185 324 Q234 366 313 388 Q334 377 347 359L365 398 L322 514Q250 416 190 406Z',linear(242,373,338,445,'#553b30','#dfc59a','#977958','#f1e3ba','#6f5034'))
      for(let j=0;j<34;j++){
        const x=212+j*4.38,y=335+(x-196)*.47
        const color=choose(['#ffedb7','#a98d68','#553024','#f5deae'])
        curve([x,y,x+4,y+20,307+scatter(21),423+scatter(23),322+scatter(5),474+scatter(47)],color,2+rnd()*8,.58)
      }
      if(!duke){
        lace([197,350,241,354,291,401,320,399],13,23,'#ead8ad')
        lace([320,399,343,392,338,374,347,371],5,17,'#f5e8c4')
        for(let j=0;j<4;j++){
          lace([231+20*j,391+16*j,273+11*j,413+14*j,315,439+13*j,349-j*3,396+17*j],11-2*j,16,'#f3e6b9')
        }
      }else{
        fill('M236 382L302 413L351 375L366 403L336 425L370 464L317 479L275 435L244 426Z',linear(244,416,336,460,'#dfceaa','#88725b','#e2cdaa','#a28259'))
        line('M244 409L305 420L358 403M314 436L341 459','#462f21',2.5,.83,2)
      }
      // Overlapping velvet revers and their wirework.
      const lapel='M133 371L167 310 Q204 314 220 357 Q243 402 330 509 C298 494 246 471 199 445 Q152 422 130 408Z'
      fill(lapel,linear(166,381,278,419,dark,bright,middle,dark,middle))
      fill('M155 367 Q194 361 200 407 C226 435 296 486 320 502 L208 456 L160 409Z',dark,.5,5.5)
      curve([174,339,179,388,234,453,310,493],bright,23,.69)
      curve([155,358,164,400,226,447,283,486],dark,21,.56)
      braid([171,319,216,316,229,407,327,507],2.34,75,true)
      braid([134,382,157,421,229,470,313,506],1.5,61)
      for(let j=0;j<6;j++){
        const [x,y]=bezier([167,347,172,391,246,448,292,477],j/6+.025)
        knot(x,y,.79-j*.05,-.62-j*.1)
      }
      const far='M345 357Q361 354 376 369L428 386 Q406 419 324 510 Q369 422 346 341Z'
      fill(far,linear(344,413,403,436,bright,middle,dark,middle))
      braid([345,357,356,393,354,434,323,509],2.13,51,true)
      braid([419,388,407,410,374,447,323,509],1.75,44)
      for(let j=0;j<4;j++)knot(373-j*5,377+22*j,.55,.52)
      for(let j=0;j<4;j++){
        const x=109+j*9
        curve([x,438,x+42,435,x+29,493,x+72,550],j%2?dark:bright,3+j*3,.42)
      }
      braid([138,383,65,405,44,450,52,496],2.1,40,true)
      braid([401,391,471,401,497,431,511,480],2.48,31,true)
    })
    curve([418,393,500,415,518,445,522,540],copper,2.54,.77)
    curve([447,402,503,425,514,451,520,487],'#efba77',1.65,.54)
    // A double fine chain catches the light in short, broken dashes.
    for(let j=0;j<2;j++){
      const cord=[128,408,205,550+26*j,380,566+26*j,435,416]
      curve(cord,'#21160e',3.8,.96)
      for(let n=0;n<103;n++){
        const [x,y]=bezier(cord,n/102)
        jewel(x,y,n%5?1.5:2.68,n%2?'#4d2d1e':'#835e28','#ffdc8c','#bd8c3f')
      }
    }
    local(316,431,-.13,()=>{
      for(let j=0;j<14;j++){
        const b=tau*j/14
        jewel(17*cos(b),20*sin(b),3.7,'#84603b','#fff2c3','#d9bf88')
      }
      oval(0,0,14.7,18,metal)
      oval(0,0,12.72,16.32,radial(-.6,9,21,'#b43621','#591717','#1c0d10'))
      curve([9,-7,4,-13,1,-14,-4,-13],'#ffdfae',3.1,.95)
      oval(7,-8,3,1.6,'#ffe5c6',.87,.5)
      jewel(0,27,3.5)
      jewel(0,34,5,'#896334','#ffe0a7','#ddbd83')
    })
    for(let i=0;i<6;i++)jewel(320+i*2.13,486+i*31,5.8)
    if(duke||matron) {
      const sash='M393 384 Q471 407 472 434 L213 780 L78 777Z'
      fill(sash,linear(238,537,366,616,'#180e11','#802335','#4f1923','#1f1118'),.96)
      braid([393,388,294,518,149,706,93,768],2,150)
      braid([458,426,354,553,246,705,191,770],1.7,150)
      knot(365,473,1.14,.65)
    }
  }
  return coat
}
