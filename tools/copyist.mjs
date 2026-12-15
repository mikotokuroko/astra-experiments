// This function runs wholly inside the offline browser in records.mjs.
export function illuminate({name,letter,testimony,lineage,recoveredName}){
  const isLetter=name==='letter',ledger=name==='ledger',oath=name==='oath',complete=name==='restored'
  const W=isLetter?1152:ledger?1536:840,H=isLetter?896:1120
  const page=document.createElement('canvas')
  page.width=W;page.height=H
  const c=page.getContext('2d',{willReadFrequently:true})
  const {sin,cos,PI,abs,min,max,exp,floor}=Math
  let seed=(isLetter?902:ledger?784:oath?612:703)
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const ink='#362013',russet='#7d2e21',lapis='#2e464b',gilt='#a5793c'
  function wash(x,y,r,color,amount){
    const g=c.createRadialGradient(x,y,r*.05,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,color+'00')
    c.globalAlpha=amount;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=1
  }
  function line(path,color=ink,w=1){
    c.lineWidth=w;c.strokeStyle=color;c.stroke(new Path2D(path))
  }
  function scribe(str,x,y,h,w,font='Scribe',col=ink,align='left',turn=0){
    c.save();c.translate(x,y);c.rotate(turn)
    c.font=h+'px '+font
    c.textAlign=align
    // A soft underprint simulates where the nib lingered on wet fibres.
    c.fillStyle=col
    c.shadowOffsetX=.32;c.shadowOffsetY=.4;c.shadowBlur=2;c.shadowColor=col+'6b'
    c.fillText(str,0,0,w)
    c.restore()
  }
  function emblem(x,y,r,closed=false){
    c.save();c.translate(x,y);c.scale(r/50,r/50)
    for(let n=closed?0:1;n<9;n++){
      c.save();c.rotate(n*Math.PI*2/9)
      for(const [rad,thick,col] of [[48,2,gilt],[40,8,russet],[33,1,ink]]){
        c.strokeStyle=col;c.lineWidth=thick;c.beginPath()
        c.arc(0,0,rad,-1.87,-1.273);c.stroke()
      }
      c.fillStyle=gilt;c.fill(new Path2D('M0-47L2-40L0-35L-2-40Z'))
      c.restore()
    }
    const fang=new Path2D('M0-28C-4-5-10 1-24-10Q-20 4-6 11L0 29L6 11Q20 4 24-10C10 1 4-5 0-28Z')
    c.fillStyle=gilt;c.fill(fang);c.strokeStyle=ink;c.lineWidth=1.4;c.stroke(fang)
    line('M0-15L-4 4L0 14L4 4ZM-16-2Q0 12 16-2M-5-43H5M0-48V-34',russet,1.5)
    c.restore()
  }
  function border(x,w){
    c.save();c.translate(x,0)
    for(const [p,z,col] of [[35,1.7,ink],[41,4,gilt],[49,1.9,russet]]){
      c.strokeStyle=col;c.lineWidth=z;c.strokeRect(p,p,w-p*2,H-p*2)
    }
    for(const i of [1,-1])for(const j of [1,-1]){
      c.save();c.translate(i===1?41:w-41,j===1?41:H-41);c.scale(i,j)
      for(let k=0;k<2;k++){
        c.save();if(k)c.transform(0,1,1,0,0,0)
        line('M0 0C25 40 85 38 71 19C64 9 48 30 79 35S145 23 176 12M88 26Q97 20 105 20M48 31Q59 46 82 45',russet,2.1)
        for(const u of [96,124,152]){
          c.save();c.translate(u,31-(u-96)*.243);c.rotate(-.32)
          c.fillStyle=k?gilt:lapis
          c.fill(new Path2D('M0 0Q7-17 22-13Q16-1 0 0M6 0Q11 12 23 11Q17 1 6 0'))
          c.restore()
        }
        c.restore()
      }
      c.rotate(PI/4);c.fillStyle=russet;c.fillRect(-8,-8,16,16)
      c.fillStyle=gilt;c.fillRect(-4,-4,8,8);c.restore()
    }
    c.restore()
  }
  // Parchment varies at the scale of a full leaf as well as its fibres.
  c.fillStyle=ledger?'#d9c095':'#e5d2ab';c.fillRect(0,0,W,H)
  for(let i=0;i<92;i++)wash(rnd()*W,rnd()*H,60+240*rnd(),i%3?'#a2753f':'#f8eccb',.07+rnd()*.16)
  for(let i=0;i<1400;i++){
    const x=rnd()*W,y=rnd()*H
    const edge=min(x,y,W-x,H-y)
    if(edge<70||rnd()<.22)wash(x,y,1+rnd()**4*33,'#5a260c',.02+.21*rnd())
  }
  for(let i=0;i<20;i++){
    const p=rnd()*W,q=rnd()*H,r=14+64*rnd()
    c.save();c.translate(p,q);c.scale(.5+rnd(),.45+rnd()*.7);c.rotate(rnd()*PI)
    const g=c.createRadialGradient(0,0,0,0,0,r)
    for(const [t,k] of [[0,'0b'],[.7,'0a'],[.86,'10'],[.94,'19'],[.98,'0b'],[1,'00']])g.addColorStop(t,'#753905'+k)
    c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore()
  }
  border(0,ledger?W/2:W)
  if(isLetter){
    const left=352
    scribe('To the last of our house',697,177,53,711,'Keeper',russet,'center',-.013)
    line('M354 206Q733 214 1046 201',gilt,2)
    for(const [i,row]of letter.entries()){
      scribe(row,left+rnd()*14,321+i*92,83,703,'Scribe',ink,'left',-.023+rnd()*.012)
    }
    scribe('E. Orrel',982,753,113,360,'Scribe',russet,'right',-.07)
    line('M603 788Q787 735 1014 754C846 774 654 817 719 770',russet,2.1)
    // Compressed fibres on each side of the fold catch different light.
    for(const y of [252,644]){
      const g=c.createLinearGradient(0,y-24,0,y+26)
      for(const [t,k]of [[0,'#582c1000'],[.47,'#52210b1e'],[.49,'#57291346'],[.54,'#fff0c556'],[1,'#ffedcb00']])g.addColorStop(t,k)
      c.fillStyle=g;c.fillRect(0,y-24,W,51)
    }
    wash(181,682,173,'#611612',.42)
    for(const x of [124,244])wash(x,302,145,'#5e2d13',.115)
  }else if(oath){
    emblem(W/2,151,74)
    scribe('Terms of Succession',W/2,302,49,627,'Seal',ink,'center')
    scribe('Rookglass',W/2,377,64,540,'Keeper',russet,'center')
    const lines=['Let the heir come bare of gold,','save only the circlet of the house.',
      'When the last bell sounds,','the name beneath the seal',
      'shall bind the heir to the valley','and the last of the brood',
      'to the will of the heir.']
    for(const [i,row] of lines.entries()){
      scribe(row,W/2+6*sin(i*6),474+68*i,51,609,'Keeper',ink,'center')
    }
    scribe('Witnessed at the priory',W/2,999,67,547,'Scribe',russet,'center',-.03)
  }else if(ledger){
    border(W/2,W/2)
    scribe('Register of Orrel',384,171,51,611,'Seal',russet,'center')
    scribe('By warrant of the keepers',384,254,48,568,'Keeper',ink,'center')
    const instructions=['Press the seal into the brass.','Of each wheel’s nine teeth',
      'one alone is lost.','Let those three empty places',
      'make a single road','from the seal to the crown.']
    for(const [i,row]of instructions.entries())scribe(row,384,366+63*i,50,583,'Keeper',ink,'center')
    // Draw the three concentric gaps as a clue for the nearby gate.
    for(const radius of [69,101,133]){
      c.beginPath();c.arc(384,861,radius,-1.31,4.45);c.strokeStyle=russet;c.lineWidth=5;c.stroke()
      for(let n=1;n<9;n++){
        const u=n*Math.PI*2/9
        c.beginPath();c.moveTo(384+sin(u)*(radius-8),861-cos(u)*(radius-8))
        c.lineTo(384+sin(u)*(radius+8),861-cos(u)*(radius+8))
        c.strokeStyle=ink;c.lineWidth=2;c.stroke()
      }
    }
    emblem(384,861,48)
    line('M384 785V699L373 715L384 702L395 715',ink,4)
    scribe('The ninth line',1152,171,54,609,'Seal',russet,'center')
    scribe('By seal and name the bond shall hold.',1152,274,42,606,'Keeper',ink,'center')
    for(let i=0;i<8;i++){
      const y=253+rnd()*32
      line('M847 '+y+'Q1138 '+(y-18+rnd()*29)+' 1459 '+(y-20+rnd()*34),i%3?ink:russet,3+rnd()*4)
    }
    for(const [i,row]of testimony.entries()){
      scribe(row,862+rnd()*17,424+i*89,80,566,'Scribe',ink,'left',-.025+rnd()*.032)
    }
    scribe(recoveredName,1427,958,99,554,'Scribe',russet,'right',-.064)
    line('M958 1018Q1162 946 1441 970Q1111 963 997 1015',russet,2.5)
  }else{
    emblem(420,151,74,complete)
    scribe('The House of Orrel',420,302,48,625,'Seal',ink,'center')
    const dates=['XII','XXIV','XXX','XLI','LV','LXIII','LXXI','LXXX','LXXXIX']
    for(const [i,person] of lineage.entries()){
      const y=396+69*i
      scribe(person+' Orrel',130,y,58,368,'Keeper',i===8?russet:ink,'left',-.012)
      scribe('MDC'+dates[i],707,y-3,33,235,'Seal',ink,'right')
      c.fillStyle=gilt;c.fillRect(103,y+13,635,1.6)
    }
    if(complete)scribe('Let him choose.',689,1031,69,406,'Scribe',russet,'right',-.054)
    else{
      for(let i=0;i<628;i++){
        c.fillStyle=i%2?'#d9c59d':'#e2ceab'
        const x=105+rnd()*246,y=901+rnd()*54
        c.fillRect(x,y,rnd()*110,2+rnd()*6)
      }
      wash(257,921,159,'#f1deb9',.52)
      for(let i=0;i<122;i++){
        const x=107+rnd()*292,y=901+rnd()*55
        c.fillStyle=i%3?'#7d553330':'#ffffe650'
        c.fillRect(x,y,rnd()*50,.5+rnd()*.9)
      }
    }
  }
  // Long fibres split the ink irregularly. Keep the rest of the leaf
  // identical in the damaged and restored states to avoid a texture jump.
  seed=2931
  for(let i=0;i<15800;i++){
    const x=rnd()*W,y=rnd()*H
    c.fillStyle=i%2?'#5f351617':'#fff2b820'
    c.fillRect(x,y,1+rnd()**4*15,rnd()*2+.5)
  }
  const raster=c.getImageData(0,0,W,H),p=raster.data
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){
    const edge=min(x,y,W-x,H-y)
    const fold=ledger?abs(x-W/2):oath?W-x:x
    const gutter=isLetter?0:.48*exp(-fold/29)
    const stain=.19*exp(-edge/43)+.1*exp(-edge/7)
    const tint=1-stain-gutter+.042*(rnd()+rnd()+rnd()-1.5)+.009*sin(y*.92)
    p[i]*=tint;p[i+1]*=tint;p[i+2]*=tint
  }
  c.putImageData(raster,0,0)
  return {image:page.toDataURL('image/webp',.856).split(',')[1],width:W,height:H}
}
