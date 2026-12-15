import {seal} from './signet.js'

export function background(a,variant){
  const {rect,radial,linear,oval,fill,line,tone,clip,curve,rnd,scatter,choose,local}=a
  const noble=variant<2
  const warm=variant===1
  // Warm earth showing through thin glazes along the edge of the window.
  rect(0,0,600,780,radial(397,210,530,warm?'#967145':'#716247',warm?'#4f291c':'#382e22','#151216'))
  const window='M374 133Q399 67 495 -15Q576 24 611 93L614 411L381 411Z'
  clip(window,()=>{
    rect(351,-5,271,424,linear(430,63,430,390,'#1a1e1f','#554e40','#806c4d','#382e24'))
    tone(483,217,87,103,'#dab57a',.36)
    for(let i=0;i<56;i++){
      const x=359+rnd()*260,y=40+rnd()*190
      tone(x,y,35+rnd()*65,5+rnd()*23,choose(['#c5ab7c','#414443','#453d33']),.21,scatter(.15))
    }
    for(let i=0;i<4;i++) {
      const p=new Path2D()
      p.moveTo(362,404)
      let delta=0
      for(let x=362;x<621;x+=4.2) {
        delta=delta*.78+scatter(6)
        p.lineTo(x,236+i*29+sin(x*.031+i)*16+delta)
      }
      p.lineTo(628,410);p.closePath()
      fill(p,['#6d604b','#5a523b','#464734','#2a2a22'][i],.9,1.6)
    }
    // A faded view of the old bell tower before a lightning strike.
    if(!noble) {
      const tower='M411 293L446 253L455 246L459 192L463 217L470 203L469 174L473 150L476 170L480 174L485 145L488 128L492 158L495 170L500 154L503 175L502 228L506 209L510 237L523 234L529 194L537 232L545 237L545 279L568 302Z'
      fill(tower,linear(460,166,490,283,'#595342','#3f3630','#474534'),.9,1.44)
      fill('M489 171L501 176L500 231L482 229L484 195Z','#91774b',.61,1.01)
      for(let j=0;j<4;j++)rect(488,182+j*11,1.9,4.1,j%2?'#dec58a':'#3a2e20',.67)
      tone(501,263,94,39,'#c7a16b',.33)
      for(let j=0;j<6;j++){
        const x=515+scatter(19),y=124+scatter(31)
        line('M'+x+' '+y+'q-4 -3 -7 -1 q5 -1 7 3 q3 -5 6 -4','#2b241c',1.02,.69)
      }
    }
    fill('M381 360Q432 345 481 352Q536 361 606 349L610 431L359 422Z','#362c1f')
    line('M429 353L612 345','#887251',4,.59,1.01)
  })
  line('M375 393L377 134Q398 74 489 -13','#201c17',15,.67,6.4)
  line('M373 392L374 132Q397 68 490 -15','#947550',2.31,.72,1.27)
  tone(508,243,154,207,'#352a22',.3)
  tone(543,209,142,318,'#1b1e1d',.39,.17)
  for(let i=0;i<7;i++){
    const x=539+9*i
    curve([x+22,-39,x-25,110,x-6,212,x+35,598],i%2?'#965133':'#201511',24,.29,1,1)
  }
  for(let i=0;i<7;i++) {
    const x=62+i*19
    curve([x-23,-16,x-2,75,x-57,213,x-42,486],i%2?'#803b25':'#161216',21+rnd()*27,.14,1,.9)
  }
  tone(96,109,270,264,'#1c1613',.54)
  tone(85,430,88,241,'#171313',.69,-.13)
  // Heraldry painted in old gold leaf, under the same varnish as the sitter.
  local(82,103,0,()=>{
    for(const s of [-1,1])local(0,0,0,()=>{
      line('M18 -28Q31 -40 29 -20Q46 -26 40 -13Q54 -4 44 14Q34 28 21 30Q12 52 0 42','#8f683b',1.21,.57)
      curve([16,31,41,26,39,7,52,7],'#a67844',2.68,.56)
      curve([17,36,41,30,47,31,51,24],'#644724',3,.61)
      line('M35 -7Q49 -16 43 -3Q38 4 41 -2M11 43C18 40 27 48 36 39Q21 40 21 48','#936936',1.47,.54)
    },s,1)
    seal(a,0,0,33,variant===3,'#b08044',.85)
    line('M-10 -34L-14 -46L-4 -41L0 -51L4 -41L13 -45L9 -34L0 -37Z','#c69856',1.34,.73)
    line('M-27 58Q0 51 27 58','#936a3b',1.13,.63)
  })
}
const {sin}=Math
export function damage(a) {
  const {fill,line,oval,tone,curve,clip,choose,linear,rnd,scatter}=a
  const blot='M250 154 L238 184L220 207L232 247L201 271L232 272L219 307L251 300L263 321L295 309L290 331L311 330L301 362L332 342L339 359L398 311L388 305L416 267L404 254L428 202L413 208L419 170L394 176L409 138L376 149L390 112L348 115L311 137L303 124Z'
  fill(blot,linear(238,285,362,157,'#241813','#33251e','#211a18','#382821'),.965,2.52)
  tone(350,204,75,93,'#181416',.77)
  // Broad umber scumbles and the marks of the conservator's knife.
  for(let j=0;j<135;j++){
    const k=rnd(),x=294+k*113,y=93+k*159
    const w=85+rnd()*57,h=74+rnd()*59
    const x1=x-w+scatter(23),y1=y+h+scatter(25),x2=x+scatter(49),y2=y+scatter(21)
    const col=choose(['#191619','#2f231d','#170f10','#453327','#181112'])
    curve([x1,y1,x1+w*.28,y1-h*.31,x2-w*.24,y2+h*.38,x2,y2],col,9+rnd()*23,.39)
    for(let i=0;i<4;i++){
      const d=scatter(12)
      curve([x1+d,y1,x1+w*.28+d,y1-h*.31,x2-w*.24+d,y2+h*.38,x2+d,y2],i%2?'#b18c57':'#100d10',.39+rnd()*1.5,.19)
    }
  }
  for(let j=0;j<115;j++){
    const x=258+rnd()*139,y=156+rnd()*154
    if((x-330)**2+(y-222)**2>85**2)continue
    const r=3+rnd()*27
    curve([x,y,x+1,y-r*.16,x+r*.53,y-r*.71,x+r,y-r],'#be895c',rnd()*1.64,.11+rnd()*.24)
  }
}
export function cartouche(a,variant){
  const {c,rect,line,curve,local,linear,radial,choose,oval,tone,fill,rnd,scatter,path,clip}=a
  rect(0,588,600,195,linear(0,592,0,762,'#0f0d1100','#100b1088','#0e0c10ed'))
  tone(321,717,213,75,'#0b080b',.71)
  // A small brass nameplate is held back from the lower frame and prompt.
  const y=694
  local(300,y,0,()=>{
    const p='M-129 -27L129 -27Q129 -13 145 -12L145 12Q130 12 129 27L-129 27Q-129 11 -145 12L-145 -12Q-130 -14 -129 -27Z'
    fill(p,linear(-121,-16,72,24,'#221810','#382618','#171212','#301d14'))
    line(p,'#916032',1.6,.86)
    for(const s of [-1,1])local(0,0,0,()=>{
      curve([120,-19,152,-53,167,11,138,-12],'#ae773d',2.26,.83)
      curve([117,23,162,39,142,-2,182,13],'#9f6c37',1.54,.79)
      curve([117,22,154,36,127,4,161,-2],'#875b32',2.12,.81)
      line('M8 -22H120Q121 -12 128 -10M8 22H120Q121 12 128 10','#b1793f',.93,.81)
      a.jewel(133,0,3.1)
      fill('M0 -24L4 -22L0 -20L-4 -22Z','#efbb77',.88)
    },s,1)
    if(variant!==2){
      c.textAlign='center';c.font='italic 30px Georgia, serif'
      c.fillStyle='#0f0c0f'
      const name=['Alder Orrel','Isolde Orrel','','Vesper Orrel'][variant]
      c.fillText(name,-1.2,9.4)
      c.fillStyle=linear(0,-13,0,10,'#f3c181','#e6b379','#d4964c')
      c.fillText(name,0,8.5)
    }else{
      for(let j=0;j<125;j++){
        const x=scatter(85),y=scatter(12),w=6+rnd()*18
        curve([x,y,x+w*.5,y-2,x+w*.8,y-1,x+w,y-2],choose(['#744927','#9a6340','#2a1715','#0c0b0f']),rnd()*4.7,.38)
      }
    }
  })
}
export function trimming(a){
  const {c,rect,local,line,linear,curve,rnd,choose,oval,fill}=a
  const g=linear(7,180,560,594,'#8f6233','#d29a52','#7c492c','#c59052','#704323')
  c.strokeStyle=g
  for(const [v,width] of [[9,6],[18,1.64],[23,.76]]){c.lineWidth=width;c.strokeRect(v,v,600-2*v,780-2*v)}
  for(const x of [-1,1])for(const y of [-1,1])local(x<0?600:0,y<0?780:0,0,()=>{
    for(const s of [1,-1]){
      c.save()
      if(s<0)c.transform(0,1,1,0,0,0)
      curve([24,63,32,31,37,34,85,26],'#bc894a',1.51,.85)
      curve([28,26,27,50,42,48,43,24],'#976235',2,.83)
      line('M34 28Q47 55 55 34Q48 31 49 36M36 45Q49 35 58 35','#d39c54',1,.83)
      line('M24 24Q57 56 88 22','#946434',1.1,.66)
      curve([34,27,50,24,55,27,72,26],'#bb8545',2.1,.69)
      c.restore()
    }
    a.jewel(28,28,3.3)
  },x,y)
}
