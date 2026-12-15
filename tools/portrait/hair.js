// The highlights run along locks of hair rather than across the whole wig.
export function hair(a,variant){
  const {fill,line,curve,rect,local,clip,oval,tone,radial,linear,bezier,path,taper,scatter,choose,rnd,tau,cos,sin,jewel}=a
  const grey=variant===0,matron=variant===1
  const deep=grey?'#2d2724':matron?'#251916':'#160f10'
  const mid=grey?'#625349':matron?'#5a3523':'#3a2016'
  const light=grey?'#c3aa8a':matron?'#af7543':'#9a5d35'
  const bright=grey?'#ede0c7':matron?'#deb47b':'#ebac65'
  function lock(nums,w,crest=.48,intensity=1,end=.2,density=1) {
    const [x,y]=nums
    const samples=32,phase=rnd()*tau
    const rows=Array.from({length:samples+1},(_,i)=>{
      const t=i/samples
      const p=bezier(nums,t),q=bezier(nums,t+.001)
      const theta=Math.atan2(q[1]-p[1],q[0]-p[0])
      const v=w*(.23*(1-t)+t*end+.81*Math.pow(Math.sin(t*Math.PI),.69))
      return [p[0],p[1],-sin(theta)*v,cos(theta)*v]
    })
    const strand=(u,delta,lo=0,hi=samples)=>{
      const points=[]
      for(let j=lo;j<=hi;j++){
        const [x,y,nx,ny]=rows[j]
        const value=u+delta*sin(phase+tau*j/samples)
        points.push([x+nx*value,y+ny*value])
      }
      return points
    }
    const shape=path([...strand(-1,.018),...strand(1,.018).reverse()])
    fill(shape,deep,.94)
    const [cx,cy]=bezier(nums,crest)
    fill(shape,radial(cx,cy,w*2.76,mid,mid+'ac',deep+'29'),Math.min(.95,intensity))
    for(let i=0;i<w*3.48*density+7;i++) {
      const u=scatter(.98),wave=scatter(.105),side=.9-.5*Math.abs(u)
      const col=choose([deep,deep,mid,mid,mid,light,light])
      const lo=Math.floor(rnd()*6),hi=samples-Math.floor(rnd()*6)
      taper(strand(u,wave,lo,hi),col,.51+rnd()*1.21,.1+(col===deep?.32:.17)*intensity*side)
      if(rnd()<.59) {
        const center=crest*samples+scatter(2.35)+u*2.41
        const first=Math.max(0,Math.round(center-2-rnd()*3.4)),last=Math.min(samples,Math.round(center+2+rnd()*3.75))
        if(last>first+1)taper(strand(u,wave,first,last),rnd()>.93?bright:light,.57+rnd()*1.31,side*intensity*(.12+rnd()*.56))
      }
    }
    for(let i=0;i<7;i++){
      const sign=i%2?1:-1
      taper(strand(sign*(.86+rnd()*.43),scatter(.19)),i%3?mid:light,.4+rnd()*.75,i%3?.49:.31)
    }
  }
  function back(){
    if(!grey){
      // Shadow of the chignon, against the warm part of the wall.
      oval(161,210,69,82,radial(133,164,96,mid,deep,'#0e0b0c'))
      oval(168,258,55,52,deep)
      oval(139,220,45,63,deep)
      oval(186,161,65,60,deep)
      for(const [nums,w,p,b] of [
        [[206,145,132,97,74,211,119,249],16,.35,.96],
        [[134,172,96,199,134,284,182,270],21,.55,.69],
        [[145,178,115,136,98,252,156,288],15,.24,.69],
        [[111,228,93,272,170,329,195,244],17,.44,.64],
        [[184,253,210,269,151,326,132,277],15,.65,.44],
        [[159,281,121,266,133,301,174,303],11,.35,.68],
        [[125,257,95,250,110,212,125,188],7,.61,.91],
        [[189,179,129,159,117,216,147,238],18,.37,.63],
        [[146,259,149,243,95,233,132,192],11,.48,.53],
        [[207,258,128,288,224,315,127,350],7,.23,.64],
        [[146,280,99,303,161,324,124,351],4,.61,.87],
        [[166,286,136,308,168,348,112,344],3,.7,.89]
      ])lock(nums,w,p,b,.08)
      for(let n=0;n<48;n++){
        const x=151+scatter(36),y=281+scatter(16)
        curve([x,y,x+scatter(52),y+37,x+28+scatter(59),y+66,x-21+scatter(41),y+78+scatter(28)],n%4?deep:light,.8,.4)
      }
    }
    fill('M177 304 C135 264 136 128 205 88 C247 27 351 44 401 103 C441 143 427 201 400 229 L367 243 L223 304 Q191 350 177 304',deep)
    if(!grey){
      fill('M208 121 C168 91 205 56 246 66 C249 26 340 41 346 71 Q379 75 397 108 L337 179 L212 210Z',deep)
      lock([210,108,160,67,267,44,263,104],14,.55,.72)
      lock([236,96,227,38,310,23,341,79],13,.71,.88)
      lock([247,75,224,58,316,37,321,72],8,.64,.79)
      lock([278,83,252,57,343,33,352,95],12,.67,.92)
    }
    lock([351,85,426,85,445,171,407,208],13,.57,.87)
    lock([183,117,110,170,167,297,205,306],19,.31,.58)
    lock([202,118,139,183,166,273,223,314],15,.47,.61)
    lock([205,247,192,289,211,306,197,342],9,.32,.68,.02)
    for(let i=0;i<32;i++){
      const x=287+scatter(73),y=81+scatter(18)
      curve([x,y,x+scatter(56),y-31,x-39+scatter(29),y+14,x-35,y+65],i%3?deep:light,.47,.39)
    }
  }
  function front(){
    if(!grey)fill('M221 162 C278 129 296 145 349 123 Q398 113 416 190 Q426 116 384 97 C306 22 179 67 165 179 Q163 228 221 213 L224 174Z',deep)
    else fill('M177 210 C143 174 190 85 245 74 C316 50 390 74 408 140 Q347 93 292 124 Q254 156 232 199Z',deep)
    tone(268,142,47,19,'#51271b',.43,-.64)
    tone(238,208,19,28,'#50221a',.72,.2)
    // Centre part and rolled sides.
    const left=grey?
      [[337,103,318,68,216,79,182,147,20,.45,.97],[325,114,240,87,250,143,195,163,21,.36,.79],[291,121,248,124,252,183,180,186,15,.46,.68],[249,137,235,166,178,172,186,218,17,.53,.61],[229,149,188,181,223,208,232,247,10,.39,.77],[205,197,216,175,232,195,229,268,8,.45,.52]]:
      [[353,93,311,56,233,51,188,106,15,.43,1.1],[354,103,296,47,189,99,157,160,20,.41,.87],[348,110,285,79,176,97,154,191,14,.58,.82],[345,111,306,98,206,95,158,199,17,.38,.91],[345,111,298,125,253,90,202,152,17,.41,1.03],[336,123,297,137,257,120,179,170,15,.55,.96],[307,129,248,133,200,179,146,196,15,.63,.72],[289,138,234,189,171,174,160,223,13,.51,.79],[268,153,235,217,183,198,160,230,13,.63,.9],[245,181,230,209,212,200,185,212,10,.63,.86]]
    for(const [x,y,u,v,s,t,i,j,w,p,b] of left)lock([x,y,u,v,s,t,i,j],w,p,b)
    if(!grey){
      line('M344 116C339 94 330 88 325 81','#ac6741',2,.76,1.3)
      curve([344,121,344,106,327,78,312,69],'#e0a873',1.1,.73)
      lock([338,70,407,82,458,181,411,197],16,.47,1.09)
      lock([338,89,377,58,454,167,406,192],13,.38,1.23)
      lock([338,92,352,82,418,117,421,166],10,.61,1.26)
      lock([341,108,362,84,422,134,412,171],12,.39,1.1)
      lock([343,118,354,102,413,143,410,177],8,.69,1.15)
    }else{
      lock([337,94,363,74,412,113,421,172],15,.47,1.15)
      lock([299,117,325,85,382,93,406,139],16,.53,1.2)
      lock([294,91,311,32,367,110,381,111],10,.32,1)
    }
    // Irregular hairline, curled sideburn and escaping strands.
    for(let i=0;i<80;i++){
      const k=rnd(),s=grey?-.18:0
      const [x,y]=bezier([346,grey?106:119,304,148,253,110,193,210],k)
      const d=2+rnd()*14
      curve([x,y+scatter(4),x-d*.45,y+8,x-d*2,y+d+7,x-d*4,y+18+scatter(11)],i%5?deep:light,.39+rnd()*1.38,.19+rnd()*.61)
    }
    if(!grey){
      lock([246,180,206,193,253,236,229,244],5.63,.51,.72,.04)
      curve([205,190,258,204,216,247,241,245],deep,1.69,.91)
      curve([238,202,228,231,273,231,241,266],deep,1.04,.76)
      for(let i=0;i<11;i++){
        const x=234+scatter(5)
        curve([x,181,x-13,200,x+scatter(27),224,x+scatter(18),243+scatter(19)],i%4?deep:mid,.52,.81)
      }
      lock([184,206,157,237,207,252,184,285],6.4,.54,.81,.03)
      lock([189,237,172,285,214,285,188,336],3.1,.69,.97,.03)
      curve([193,219,174,288,229,297,168,319],deep,1.11,.89)
      curve([195,241,176,311,222,315,162,352],mid,.81,.9)
      // Pearl pins and a crescent of chased gold.
      const chain=[147,184,160,122,205,85,253,73]
      curve(chain,'#26180f',8,.93)
      curve(chain,'#946137',4,.93)
      curve([146,181,161,119,203,84,254,72],'#e1b778',1.19,.82)
      for(let j=0;j<25;j++){
        const [x,y]=bezier(chain,j/24)
        const r=1.4+1.35*Math.sin(Math.PI*j/24)
        jewel(x,y,r,'#917859','#ffe4b0','#c7b289')
      }
      local(161,157,-.52,()=>{
        for(let j=0;j<9;j++){
          const t=tau*j/9
          const x=10.5*cos(t),y=15.4*sin(t)
          jewel(x,y,3.07,'#7d664a','#fff0c4','#caad81')
        }
        oval(0,0,8,13,linear(-7,-4,5,5,'#583519','#f2cf7d','#644321','#8b592c'))
        oval(0,0,6,10,radial(3,5,15,'#a84a2f','#59231a','#210f10'))
        oval(3,-5,1.73,2.09,'#ffdca6',.98)
      })
    }
  }
  return {front,back}
}
