import { cascades, clamp, mix, smooth, oldRoad, randomSource, bendOfCreek } from '../../src/world/terrain/geography.js'

const { abs, sin, cos, sqrt, max, min, exp, floor }=Math
const rng=randomSource(0x38821)
const P=Int32Array.from({length:1024},()=>rng()*1024)
const gx=Float32Array.from({length:1024},(_,i)=>cos(i*2*Math.PI/1024))
const gz=Float32Array.from({length:1024},(_,i)=>sin(i*2*Math.PI/1024))

function n(x,z){
  const i=floor(x),j=floor(z),fx=x-i,fz=z-j
  const u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz)
  const a=P[i&1023]+j, b=P[(i+1)&1023]+j
  const p=P[a&1023],q=P[b&1023],r=P[(a+1)&1023],s=P[(b+1)&1023]
  return 1.72*mix(
    mix(gx[p]*fx+gz[p]*fz,gx[q]*(fx-1)+gz[q]*fz,u),
    mix(gx[r]*fx+gz[r]*(fz-1),gx[s]*(fx-1)+gz[s]*(fz-1),u),v)
}

// Uplift axes mark the principal ridges. Heights taper to either side
// along the local bedding, then meltwater erodes the secondary ridges.
const spurs=[
  [-950,-980,540, -482,-1420,674,1.07],
  [575,-1250,553, 1380,-740,710,1.23],
  [1020,-384,466, 1200,245,495,1.12],
  [-1180,-295,447, -1160,425,601,1.07],
  [-600,560,315, -825,1008,540,1.24],
  [608,370,264, 842,866,482,1.34],
  [440,1090,523, -310,1480,600,1.12],
  [1090,888,590, 1790,1250,747,1.1],
  [-1530,-726,795, -1450,-1370,958,1.22],
  [-1520,1320,960, -1870,873,920,1.3],
  [-940,-2020,918, -235,-2280,1284,1.35],
  [-2220,-840,1010, -2140,510,1114,1.12],
  [130,-1930,717, 1080,-2140,1194,1.13],
  [1761,-1134,908, 1950,272,920,1.1],
  [-740,1890,1068, 887,2036,967,1.22]
].map(([x,z,y,X,Z,Y,falloff])=>{
  const u=X-x,v=Z-z
  return {x,z,y,u,v,rise:Y-y,inv:1/(u*u+v*v),falloff}
})

function uplift(x,z){
  const radial=sqrt(x*x+z*z)
  const distant=smooth(1710,4120,radial)
  let y=41+min(radial,2200)*.1 + distant*(565+575*n(.001*x+7,.001*z))
  for(const e of spurs) {
    const dx=x-e.x,dz=z-e.z,t=clamp((dx*e.u+dz*e.v)*e.inv)
    const a=dx-e.u*t,b=dz-e.v*t, d=a*a+b*b
    if(d<1250000) {
      const r=e.y+e.rise*t - sqrt(d)*e.falloff
      const f=max(0,77-abs(r-y))
      y=max(y,r)+f*f/308
    }
  }
  return y
}

// Short, faulted ridges stand clear of the longer watershed. Each saddle
// has a shallow glacial flank on one side and a broken wall on the other.
const fins=[
  // x, z, height, bearing, along the ridge, across, steep flank
  [688,-351,463,1.00,1.14,1.96,1.76],
  [753,-261,404,1.07,1.57,2.35,1.04],
  [641,-416,363,.87,1.29,2.12,1.18],
  [-672,-590,369,-1.04,.81,1.78,1.48],
  [-729,-525,318,-1.21,1.25,1.95,1.71],
  [419,-1219,406,-.45,1.28,1.74,1.47],
  [498,-1311,462,-.78,1.08,1.42,1.57],
  [301,-1148,337,-.16,1.29,1.68,1.25],
  [427,1036,364,.47,1.43,1.71,1.95],
  [337,1013,337,.09,.94,2.29,2.04],
  [482,1118,316,.77,.89,1.31,2.16],
  [874,653,539,-.29,1.05,2.25,1.4],
  [-448,444,362,1.27,1.03,1.87,1.09],
  [229,406,188,-1.03,1.06,1.81,1.12],
  [312,284,201,-.77,1.53,2.39,1.54],
  [-331,87,219,.17,.98,2.26,1.19]
].map(([x,z,y,theta,a,b,f])=>({x,z,y,c:cos(theta),s:sin(theta),a,b,f}))

function escarpment(h,x,z,line,jag,small,gully,flakes){
  for(const e of fins){
    const dx=x-e.x,dz=z-e.z
    if(abs(dx)>365||abs(dz)>385||e.y<h-24)continue
    const along=(dx*e.c+dz*e.s+15*line+8*small)*e.a
    const v=-dx*e.s+dz*e.c+28*line+10*jag+3.5*gully+2*flakes
    const across=v*(v>0?e.f:1)*e.b
    const a=max(abs(along)+abs(across)*.39,abs(along)*.28+abs(across))
    const b=sqrt(along*along+across*across)
    const radius=22+19*(.5+.5*line)
    const d=sqrt(.43*a*a+.57*b*b+radius*radius)-radius*.71
    const stylolite=(26*(.31-abs(jag))+13*(.39-abs(gully))+7.1*flakes)
    const ridge=e.y-d+stylolite*(.62+.38*smooth(11,67,d))+21*line
    const k=max(0,53-abs(ridge-h))
    h=max(h,ridge)+k*k/212
  }
  return h
}

export function raw(x,z) {
  const ax=abs(x), center=sqrt(x*x+z*z)
  const jag=n(x*.0129+24,z*.0129-16)
  const line=n(x*.004+7,z*.0037-55)
  const fault=n(x*.00272-32,z*.0027+7)
  const displace=.46+min(.28,center/3800)
  const X=x+displace*(108*line+21*jag+2.6*n(x*.062-32,z*.062))
  const Z=z+displace*(114*fault+19*n(x*.012,z*.012)+3.7*n(x*.045+5,z*.045-22))
  let h=uplift(X,Z)
  const large=n(.0022*X,.0022*Z+58)
  const middle=n(.0065*X+67,.0067*Z-2)
  const small=n(.014*X-21,.015*Z)
  const gully=n(.029*X-84,.032*Z)
  const flakes=n(.072*X-25,.078*Z+4)
  const sharp=(.46-abs(large))*.25+(.37-abs(middle))*.122+(.31-abs(small))*.058+(.29-abs(gully))*.027+(.27-abs(flakes))*.0086
  h= h*(.925+sharp) + line*23 + small*8 + gully*3.2 + flakes*1.56
  h=min(h,729+smooth(1260,1850,center)*600)
  h+=19+smooth(400,1000,h)*(.115*h*line + .06*h*middle)
  const noise=n(x*.15,z*.15+7)+.5*n(x*.33-4,z*.33+8)
  // A thin band of resistant strata breaks the cliffs into horizontal ledges.
  h+=smooth(70,200,h)*(2.4*sin(.19*h + .01*x - .016*z + jag*1.7) + .55*noise)

  const coast=line*63+fault*48+29*jag+11*gully
  const gorgeCenter=28*sin(z/94)+9*sin(z/38)-102*smooth(460,757,z)
  const channel=abs(x-gorgeCenter)
  const delta=smooth(60,385,-z)*(1-smooth(805,1182,-z))
  let river=channel-81-34*abs(sin(z/146))+coast*.38
  const bend=x+31+48*sin(z*.011)+26*sin(z*.0052+.45)+26*line
  const isthmus=99*exp(-(((x+313)/211)**2+((z+496)/163)**2))
  const lake=sqrt(bend*bend*.89 + (z+523)*(z+523)*.57)-374+coast*.84+isthmus
       -91*exp(-(((x-261)/176)**2+((z+683)/113)**2))
       -110*exp(-(((x+132)/140)**2+((z+945)/104)**2))
  river=min(river+smooth(720,1240,abs(z))*844,lake)
  const bar=3.5*jag+1.7*gully+1.2*flakes
  const shingle=smooth(-.52,.43,fault-.41*line+.34*jag)
  const beach=smooth(-51,-3,river)*(1-smooth(8,48,river))
  const bed=-17-14*delta+smooth(-43,1,river)*(17+14*delta)+smooth(-10,33,river)*(3.4+3.8*shingle) + beach*(.71+bar)
  const edge=max(0,river)
  const hills=(.62*edge+20*line+6*jag+3*noise+0.4*edge*middle)
  const ripples=(.8+.35*line)*min(h*.12,18)*sin(.021*X+.007*Z+jag)
  const terrace=bed+smooth(5,130-47*shingle,edge)*max(0,hills+ripples)
  h=mix(terrace,h,smooth(62,396+32*line,river))
  // Cut the rock escarpments enclosing the northern approach.
  const wall=smooth(112,195,z)*(1-smooth(424,592,z))*smooth(37,92,river+14*jag+7*gully+5*line)
  const shelf=105+min(155,h*.45)+40*line + jag*20 + gully*7+noise*3
  h=mix(h,max(h,shelf),wall*(1-smooth(210,322,river)))
  // Small islands, offset from the main flight path.
  const k1=(x+149+13*jag)*(x+149+13*jag)/5250+(z+520-.39*(x+166)+7*jag)**2/1640
  const k2=(x-213-.38*(z+645)+8*jag)**2/2010+(z+659+11*line)**2/9400
  if(min(k1,k2)<3) h=max(h,(k1<k2?17:37)-27*min(k1,k2) + 13*jag+5*gully+1.7*noise)
  // Watershed tributaries cut transverse depressions in the foothills.
  const cut=exp(-((z-423-79*sin(x/126)+24*jag)**2)/10600)
  h -= smooth(400,800,ax)*cut*min(125,h*.38)
  // Long saddles, cut by two ancient glaciers, leave the higher mountains
  // visible in layers. The southern saddle runs behind the castle crown.
  const axis=(x-166)/max(222,z-365)
  const southern=smooth(608,1080,z)*(1-smooth(.15,1.28,abs(axis+.24)))
  const bearing=x/max(200,620-z)
  const northern=(1-smooth(234,689,z))*(1-smooth(1.02,2.17,abs(bearing)))
  const pass=exp(-(((bearing+.53)/.32)**2))
  const near=1-smooth(1290,3100,center)
  const axialFade=.88-.055*near
  const reduction=axialFade-southern*(.485+.097*near)-northern*(.247+.155*pass+.068*near)
  h=mix(h,64+(h-64)*reduction,smooth(91,320,h))
  if(center<1750&&ax>129)h=escarpment(h,x,z,line,jag,small,gully,flakes)
  return h+smooth(0,140,h)*noise*.87
}

// Reapply human foundations and protected channels after hydraulic erosion.
export function settle(x,z,h) {
  const ax=abs(x),az=abs(z)
  // Competent beds resist sediment transport. Vary their thickness and
  // joint direction across the mountain to keep long faces from looking
  // smoothed by the erosion pass.
  if(h>43) {
    const weight=smooth(43,184,h)*(1-smooth(1393,1536,max(ax,az)))
    const shear=n(.019*x-34,.014*z+42)
    const f=(x+.371*z+12*shear)*.072
    const g=(z-.371*x+7*shear)*.051
    const blocks=(.27-abs(n(f*.72,g*.69)))*10.2+(.34-abs(n(f*1.47+32,g*1.63)))*4.6
    const bed=(h-.26*x+.055*z+13*shear)*.047
    const step=bed-floor(bed)
    const cap=smooth(.04,.22,step)*(1-smooth(.39,.99,step))
    h+=weight*(blocks+(cap-.45)*(2.5+3.4*shear)+1.9*n(f*2.3,g*2.27))
  }
  if (ax>805) return h
  if (z>460 && z<980 && ax<330) {
    const s=n(x*.024,z*.021+6),g=n(x*.063,z*.057+4)
    const grit=n(.14*x-4,.12*z)
    const west=smooth(-126,-54,x+s*26+g*7)
    const east=1-smooth(95,220,x+s*28+g*8)
    const lip=575+min(58,ax*.27)+s*7+g*3
    const north=smooth(lip-31,lip+15,z)
    const crest=west*east*north*(1-smooth(735,930,z))
    const buttress=207+min(12,24*s+12*g+6*grit)
    h=mix(h,max(h,buttress),crest)
    const inner=smooth(-96,-55,x)*(1-smooth(83,139,x))*smooth(582,620,z)*(1-smooth(720,805,z))
    h=mix(h,205+5*s+2*g+grit,inner)
    const apron=smooth(-124,-84,x)*(1-smooth(115,151,x))*smooth(570,597,z)*(1-smooth(746,794,z))
    h=mix(h,min(h,215),apron)
    const fractures=smooth(12,72,h)*(1-smooth(166,213,h))*(1-smooth(571,615,z))
    h+=fractures*(19*s+14*g+7*grit+9*sin(h*.17+.043*x)+4*n(.077*x,.126*z))
    // The masons cut back a bench below the six undercroft windows.
    // Fade behind the stonework and into the two older flanking piers.
    const bench=(1-smooth(17,31,ax))*(1-smooth(596,606,z))
    const run=min(17,max(0,594-z))
    const seat=198.45-.211*run-.044*run*run+1.93*s+1.62*g+.94*grit
    h=mix(h,min(h,seat),bench)
  }
  if(az<252 && ax<389) {
    const p=abs(z)+n(.03*x,.03*z)*7
    let target
    if(ax<76) target=mix(-19,-2,smooth(32,76,ax))
    else if(ax<145) target=mix(-2,20,smooth(76,145,ax))
    else if(ax<208) target=mix(20,49,smooth(145,208,ax))
    else target=mix(49,114.35,smooth(208,266,ax))
    const cover=(1-smooth(26,118,p))*(1-smooth(272,354,ax))
    h=mix(h,target+min(1.8,.025*abs(270-ax))*n(.074*x,.077*z),cover)
  }
  if(az<478 && ax>240 && ax<715) {
    const u=ax-270, dist=abs(z-oldRoad(x))
    const beyond=smooth(75,431,u)
    const bed=114.35+u*.088 + beyond*(33*sin(u*.0116)+61*smooth(185,390,u))
    const weight=(1-smooth(413,445,u))*smooth(-20,-5,u)
    const curb=smooth(3.8,24,dist)
    const rubble=(n(x*.037,z*.038)*15+n(x*.129,z*.109)*3)*curb
    h=mix(h,bed+rubble,weight*(1-smooth(4,52+32*beyond+rubble,dist)))
  }
  if(z<-594 && z>-952 && ax<182){
    const scallop=smooth(5.4,9.5,ax)*smooth(-729,-716,z)*(9.7+n(.14*x,.1*z)*2.8)
    const d=max(ax-19,abs(z+747.5)-32.5+scallop)
    const plinth=5.97-16*smooth(0,10,d+n(.084*x,.084*z)*1.9)
    h=mix(h,plinth,1-smooth(14,67,d))
  }
  // Carve a watercourse through the fall's source plateau. The lip abuts
  // the animated sheet, which clears the rock on a ballistic arc.
  for(const f of cascades) {
    const dx=(x-f.x)*f.sign,dz=z-f.z
    if(dx>103 || dx<-f.run-111 || abs(dz)>159) continue
    const rough=n(x*.041-52,z*.047)*9+n(x*.109,z*.11)*3
    const q=abs(dz-bendOfCreek(f,dx)),bank=smooth(f.width*.44,f.width*.93,q)
    const cut=smooth(-4,7,dx+smooth(f.width*.44,40,q)*rough)
    const reservoir=f.height-.63-.024*dx+bank*(10+rough*.95+smooth(-59,-22,dx)*4)
    const fall=mix(reservoir,-12,cut)+smooth(f.width*.54,f.width,abs(dz))*sin(cut*3.141592)*rough*1.3
    const influence=smooth(-f.run-71,-f.run+8,dx)*(1-smooth(26,81,dx))*(1-smooth(f.width*.97,92+rough,abs(dz)))
    h=mix(h,fall,influence)
  }
  return h
}



// Beyond the southern saddle, a fractured limestone arc breaks the low
// horizon into a shoulder, two hanging valleys and a long eastern wall.
// Kept outside the playable field and the hydraulic catchment of the lake.
const summits=[
  [-3940,3400,806],[-2591,4145,847],[-2154,3990,1004],[-1955,3970,919],
  [-1680,3962,790],[-1438,4220,758],[-1158,4100,637],[-936,4134,757],
  [-788,4209,768],[-615,4194,846],[-433,4524,798],[-159,4850,734],
  [41,4781,757],[303,4310,632],[482,4060,743],[794,4231,891],
  [1072,4287,937],[1264,4523,1044],[1550,4312,945],[1859,4135,785],
  [2306,3897,854],[2907,3775,703]
]
export function southernCrest(x,z,base){
  if(z<1900||x< -5180||x>3970)return base
  const line=n(x*.0021+11,z*.003+3),fold=n(x*.008+34,z*.007-94)
  const X=x+99*line+18*fold
  const Z=z+134*n(x*.0019-36,z*.0022+41)+21*fold
  let ridge=0
  for(let i=1;i<summits.length;i++){
    const [a,b,c]=summits[i-1],[p,q,r]=summits[i],u=p-a,v=q-b
    const proj=clamp(((X-a)*u+(Z-b)*v)/(u*u+v*v))
    const dx=X-a-u*proj,dz=Z-b-v*proj
    const tooth=c+(r-c)*proj-.74*sqrt(dx*dx+dz*dz)
    ridge=max(ridge,tooth)
  }
  const scale=smooth(200,803,ridge)
  const ribs=abs(n(.0064*X+46,.0018*Z-42))
  const crest=ridge+scale*(53*line+49*fold+43*(.45-abs(n(.015*X,.011*Z)))
    +15*n(.031*X-4,.034*Z+17)-56*(ribs-.35))
  const blend=max(0,72-abs(crest-base))
  return max(crest,base)+blend*blend/288
}
