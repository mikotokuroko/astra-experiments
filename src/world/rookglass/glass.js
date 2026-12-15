import { painted } from './canvas.js'
import { orrelWindows } from './lancet.js'
import { pi,tau,cos,sin } from './masonry.js'

// The workshop cuts the lead and paints the coloured panes into a single atlas.
// Six cells cover lit rooms, shuttered glass, cold reflections and the great rose.
const colors=['#7e4539','#b47744','#a59874','#516f75','#883537','#af7950','#677773','#d19d61']
function patina(c,x,y,w,h,rnd,intensity=1) {
  c.save()
  c.beginPath();c.rect(x,y,w,h);c.clip()
  for(let i=0;i<1130;i++) {
    const X=x+rnd()*w,Y=y+rnd()*h,r=1+12*rnd()
    c.globalAlpha=.037*intensity+intensity*rnd()*.068
    c.fillStyle=rnd()>.56?'#fff2c5':'#061222'
    c.beginPath();c.ellipse(X,Y,r*.78,r*1.64,rnd(),0,tau);c.fill()
  }
  c.restore()
}
function leading(c,x,y,w,h,step=22,thick=2) {
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y)
  for(const d of [-1,1]){
    c.beginPath()
    for(let i=-h;i<w+h;i+=step) {
      c.moveTo(i,0);c.lineTo(i+d*h*.64,h)
    }
    c.strokeStyle='#1d2020';c.lineWidth=thick;c.stroke()
    c.translate(.72,0)
    c.strokeStyle='rgba(255,219,128,.39)';c.lineWidth=thick*.33;c.stroke()
    c.translate(-.72,0)
  }
  c.restore()
}
function ordinary(c,rnd,x,y,w,h,kind) {
  c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip()
  const unlit=kind===3
  const grad=c.createRadialGradient(w*(kind===2?.69:.38),h*.74,8,w*.5,h*.74,h*.77)
  const ramp=unlit?['#4d565f','#3d464e','#263442','#12212b']:kind===1?['#ffda92','#d4914d','#835332','#392722']:['#f7ce89','#dca461','#9a6243','#242229']
  for(let i=0;i<=3;i++)grad.addColorStop([0,.22,.62,1][i],ramp[i])
  c.fillStyle=grad;c.fillRect(0,0,w,h)
  for(let i=0;i<6;i++) for(let j=0;j<8;j++) {
    c.fillStyle='rgba(13,15,19,'+(rnd()*.36)+')'
    c.fillRect(i*w/6,j*h/8,w/6,h/8)
  }
  if(kind===2) {
    for(let j=0;j<2;j++){
      c.save();if(j){c.translate(w,0);c.scale(-1,1)}
      for(let i=0;i<4;i++){
        c.fillStyle=['#512622','#39221f','#321e1c','#4d2a22'][i]
        c.beginPath();c.moveTo(0,0);c.lineTo(w*(.49-.044*i),0)
        c.quadraticCurveTo(w*(.38-.044*i),h*.45,w*(.17-.031*i),h*.63)
        c.lineTo(w*(.24-.037*i),h);c.lineTo(0,h);c.closePath();c.fill()
      }
      c.restore()
    }
  }
  patina(c,0,0,w,h,rnd,unlit?.61:1)
  leading(c,0,0,w,h,kind===1?31:25,kind===3?2.11:1.88)
  for(let i=0;i<=3;i++){
    c.fillStyle='#24231f';c.fillRect(w*i/3-4,0,8,h)
    c.fillStyle='#7c6848';c.fillRect(w*i/3+3,0,1.5,h)
  }
  for(let i=0;i<=6;i++){
    c.fillStyle='#161b1e';c.fillRect(0,h*i/6-2.81,w,5.62)
    c.fillStyle='#675842';c.fillRect(0,h*i/6+1.81,w,1.22)
  }
  c.fillStyle='#171919';c.fillRect(0,0,w,11);c.fillRect(0,h-11,w,11)
  c.restore()
}

function medallion(c,x,y,r,rnd,spokes=9) {
  c.save();c.translate(x,y)
  c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle='#1b2c36';c.fill()
  for(let i=0;i<spokes;i++) {
    c.save();c.rotate(i*tau/spokes)
    const wide=r*pi/spokes*.77
    c.beginPath()
    c.moveTo(0,-r*.139)
    c.bezierCurveTo(-wide,-r*.38,-wide,-r*.66,0,-r*.91)
    c.bezierCurveTo(wide,-r*.66,wide,-r*.38,0,-r*.139)
    c.fillStyle=colors[(i+4)%8];c.fill()
    c.lineWidth=r*.017;c.strokeStyle='#c19354';c.stroke()
    for(const s of [-1,1]) {
      c.beginPath();c.moveTo(0,-r*.277)
      c.quadraticCurveTo(s*wide*.69,-r*.492,0,-r*.756)
      c.strokeStyle='#252621';c.lineWidth=r*.013;c.stroke()
    }
    c.beginPath();c.arc(0,-r*.598,r*.074,0,tau)
    c.fillStyle=colors[(i+1)%8];c.fill();c.stroke()
    c.beginPath();c.arc(0,-r*.956,r*.031,0,tau)
    c.fillStyle='#ebbf77';c.fill()
    c.restore()
  }
  for(const [radius,width,color] of [[.982,.017,'#b5996d'],[.92,.016,'#261f1a'],[.882,.021,'#92794f'],[.231,.026,'#ccb68b'],[.191,.031,'#552c29']]) {
    c.beginPath();c.arc(0,0,r*radius,0,tau);c.lineWidth=r*width;c.strokeStyle=color;c.stroke()
  }
  for(let i=0;i<8;i++){
    c.beginPath();c.arc(.118*r*cos(i*pi/4),.118*r*sin(i*pi/4),r*.034,0,tau)
    c.fillStyle=colors[Math.floor(8*rnd())];c.fill()
  }
  c.restore()
}

function stained(c,rnd,x,y,w,h,variant) {
  c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip()
  c.fillStyle='#17242e';c.fillRect(0,0,w,h)
  for(let i=-1;i<=12;i++)for(let j=-1;j<=21;j++){
    const px=i*25+(j%2)*12.5,py=j*25
    const rndColor=colors[(i+3*j+16+Math.floor(rnd()*4))%8]
    c.globalAlpha=.61+rnd()*.37
    c.fillStyle=rndColor
    c.beginPath();c.moveTo(px,py-16);c.lineTo(px+11,py);c.lineTo(px,py+16);c.lineTo(px-11,py);c.fill()
  }
  c.globalAlpha=1
  orrelWindows(c,variant,medallion,rnd)
  for(let i=0;i<=3;i++){
    const px=i*w/3
    c.fillStyle='#302b23';c.fillRect(px-6,0,12,h)
    c.fillStyle='#a0713f';c.fillRect(px-4,0,8,h)
    c.fillStyle='#5c2525';c.fillRect(px-2,0,4,h)
  }
  for(const y of [3,118,214,317,427,509]){
    c.fillStyle='#191918';c.fillRect(0,y-1.54,w,3.08)
    c.fillStyle='rgba(199,153,83,.44)';c.fillRect(0,y+1.34,w,.94)
  }
  patina(c,0,0,w,h,rnd,1.16)
  c.restore()
}
export function glazier() {
  return painted(1024,1024,(c,w,h,rnd)=>{
    ordinary(c,rnd,0,0,256,512,1)
    ordinary(c,rnd,256,0,256,512,2)
    ordinary(c,rnd,512,0,512,512,3)
    stained(c,rnd,0,512,256,512,0)
    stained(c,rnd,256,512,256,512,1)
    c.fillStyle='#17191c';c.fillRect(512,512,512,512)
    medallion(c,768,768,250,rnd,9)
    for(let i=0;i<9;i++){
      medallion(c,768+sin(i*tau/9)*175,768-cos(i*tau/9)*175,40,rnd,7)
    }
    medallion(c,768,768,87,rnd,9)
    patina(c,512,512,512,512,rnd,1.26)
    leading(c,512,512,512,512,36,1.5)
    const pixels=c.getImageData(0,0,w,h),data=pixels.data
    for(let i=0;i<data.length;i+=4) {
      const l=.78+.4*rnd();data[i]*=l;data[i+1]*=l;data[i+2]*=l
    }
    c.putImageData(pixels,0,0)
  })
}
