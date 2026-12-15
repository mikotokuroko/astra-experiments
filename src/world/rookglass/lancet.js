// Two cartoons for the glazier. A pair of mountain dragons guard the
// inheritance. Across the aisle, bare branches flank an empty name.
const gold='#d2a459',pale='#eed798',umber='#6d402c',wine='#853536'
const iron='#202123',cold='#425e6b',slate='#728788',leaf='#5c7564'
const tau=Math.PI*2

function join(c,outline,fill,stroke=iron,width=1.4){
  const q=new Path2D(outline)
  if(fill){c.fillStyle=fill;c.fill(q)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(q)}
}
function line(c,d,color=iron,width=1.3){join(c,d,null,color,width)}
function cabochon(c,x,y,r,tone,stroke=iron,width=1.35){
  c.beginPath();c.arc(x,y,r,0,tau)
  c.fillStyle=tone;c.fill();c.strokeStyle=stroke;c.lineWidth=width;c.stroke()
}
function crest(c){
  // Coordinates match the little north segment re-lit by the game.
  c.save();c.translate(128,175)
  cabochon(c,0,0,37.1,'#39252a',gold,2)
  cabochon(c,0,0,33.2,'#202e35',iron,1.5)
  for(let i=1;i<9;i++){
    c.save();c.rotate(i*tau/9)
    join(c,'M-9 -30Q0 -35 9 -30L5.4 -21Q0 -24 -5.4 -21Z',i%3===0?pale:gold,umber,.82)
    join(c,'M-2.9 -22L0 -15 2.9 -22Z',i%2===0?wine:gold,iron,.71)
    cabochon(c,0,-28,1.3,pale,umber,.6)
    c.restore()
  }
  join(c,'M0 -16Q-2 -2 -15 -7Q-12 2 -4 6L0 16 4 6Q12 2 15 -7Q2 -2 0 -16Z',wine,pale,1.4)
  line(c,'M0 -4V9M-7 0L0 5 7 0',gold,1)
  c.restore()
}
function wyrm(c){
  // The bent neck and tail form one long S within a side light.
  join(c,'M22 387Q4 346 25 306Q8 277 18 249Q31 225 41 224L53 214 74 222 70 231 57 231Q23 246 39 270Q53 280 64 304Q77 333 42 357Q16 372 35 396Q52 419 71 396Q64 415 44 424Q21 427 16 409Z',cold,iron,2.8)
  join(c,'M32 272C16 245 40 231 57 225L62 231C47 237 25 252 52 281C91 329 58 344 33 366C6 394 51 436 71 396C59 442 11 424 15 388C19 366 34 357 45 341Q64 318 32 272Z',gold)
  line(c,'M37 243L44 240M29 251L37 250M29 260H37M32 270L41 266M40 281L47 276M49 291L56 285M54 305L65 296M55 319L70 315M53 331L64 336M44 344L52 349M35 353L41 359M25 363L31 369M18 376L25 378M16 394L25 392M21 409L26 404M35 416L37 423',umber,1.55)
  join(c,'M35 316C47 288 30 272 21 256C11 302 13 335 33 365L32 344 42 345 36 326 45 327Z',wine)
  line(c,'M21 259Q14 312 32 344M21 259Q28 295 36 326M21 259Q34 282 41 317',gold,1.5)
  join(c,'M56 212Q36 212 24 194Q26 210 38 219L16 211 31 225 17 225 28 238 38 229 50 226 59 230 74 228 72 220 64 218Z',slate)
  join(c,'M44 216L21 202 33 219 18 219 31 226 21 233 37 231Z',gold)
  line(c,'M43 215L56 216 63 221M72 225L57 225 53 222',iron,1.8)
  cabochon(c,52,219,2.6,pale)
  join(c,'M65 401L71 386 77 408 71 402Z',wine,umber)
  for(const [x,y] of [[22,230],[18,238],[14,248],[13,259],[12,273],[12,287]]){
    join(c,`M${x} ${y}l-6 -7 3 12 5 3Z`,umber,gold,.9)
  }
}
function bell(c){
  c.save();c.translate(128,275)
  line(c,'M0 -61V-23M-21 -57L-2 -37 21 -57',gold,2.7)
  cabochon(c,0,-27,7.4,umber,pale,2.1)
  join(c,'M-20 -8Q-16 -26 0 -25Q16 -26 20 -8L24 13 34 27Q0 39 -34 27L-24 13Z',gold,iron,2.1)
  join(c,'M-10 -21Q-15 0 -14 11L-21 28 -4 30 -4 -22Z',pale,umber,.9)
  join(c,'M15 -19L12 12 24 29 34 27 24 12 20 -9Z',umber)
  line(c,'M-19 -8Q0 -3 19 -8M-23 9Q0 16 23 9M-25 15Q0 22 25 15',iron,2.8)
  cabochon(c,0,30,7,'#552428',pale,1.9)
  line(c,'M-27 31Q0 38 27 31',iron,1.8)
  c.restore()
}
function sprig(c,x,y,angle,scale,tone){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale)
  join(c,'M0 0C-11 -6 -13 -18 -3 -24L0 -31 4 -24Q22 -13 0 0Z',tone)
  line(c,'M0 2V-25M0 -7L-6 -15M0 -12L6 -19',gold,1.6)
  c.restore()
}
function branches(c){
  join(c,'M48 416L56 369Q73 359 56 334L45 324 38 302 45 280 51 272 47 245 35 224 42 199 34 223 20 212 33 233 39 259 22 257 11 242 18 264 36 268 28 303 13 289 32 328Q55 349 43 360L25 350 40 369 37 397 24 406 26 418Z',umber,gold,1.75)
  line(c,'M40 407L47 369C65 349 36 336 36 314Q28 291 43 264L38 245',pale,1.82)
  const leaves=[[18,215,-.19],[38,209,.55],[16,250,.06],[48,250,.91],[53,274,.29],[29,292,-.36],[40,303,1.05],[24,314,-.62],[46,329,.88],[30,356,-.55],[60,360,.71],[36,388,-1.03],[53,383,.83]]
  for(const [i,[x,y,a]] of leaves.entries())sprig(c,x,y,a,.72+.17*(i%3),[leaf,cold,'#894238',slate][i%4])
  for(const [x,y] of [[21,223],[42,267],[31,320],[53,352],[44,393]])cabochon(c,x,y,4,wine,gold,1.61)
}
function stem(c){
  c.save();c.translate(128,0)
  join(c,'M-28 438L-15 425Q-5 376 -17 345L-35 328 -29 310 -14 332 -7 307 -13 269 -25 257 -34 237 -19 239 -1 258 14 216 21 228 16 265 33 250 24 281 9 288 5 315 27 293 34 307 17 335Q11 414 31 437Z',gold)
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    line(c,'M4 437Q-6 391 3 354L5 331 14 315M19 431Q10 419 8 395',umber,2.2)
    sprig(c,20,251,.19,.83,wine)
    sprig(c,16,301,.7,.94,leaf)
    sprig(c,18,349,.38,.83,slate)
    sprig(c,14,406,.63,.9,wine)
    c.restore()
  }
  join(c,'M0 237L28 280 0 323 -28 280Z',iron,pale,2)
  join(c,'M0 249L18 280 0 311 -18 280Z','#342b37',umber,2)
  // A deliberate void remains behind the erased line in the register.
  line(c,'M-11 280H11',gold,1.2)
  c.restore()
}

export function orrelWindows(c,motif,medallion,rnd){
  c.save()
  c.lineJoin='round';c.lineCap='round'
  // The three lites coincide with the stone mullions.
  for(const x of [42.67,128,213.33]){
    c.save();c.translate(x,0)
    const border='M-35 507V181Q-31 150 0 135Q31 150 35 181V507Z'
    join(c,border,motif?'#38232b':'#1e323d',gold,4)
    line(c,'M-30 504V182Q-28 154 0 143Q28 154 30 182V504',umber,2)
    c.clip(new Path2D(border))
    for(let i=0;i<10;i++){
      const py=157+i*35
      const color=motif?['#74403f','#4e2830','#824436']:['#3d5564','#344758','#294856']
      join(c,`M0 ${py}l33 18 -33 18 -33 -18Z`,color[Math.floor(rnd()*3)],iron,1.32)
    }
    c.restore()
    medallion(c,x,60,x===128?37:29,rnd,9)
    medallion(c,x,463,32,rnd,motif?6:8)
    line(c,`M${x-30} 501h60M${x-30} 495h60`,gold,2.1)
  }
  for(const side of [1,-1]){
    c.save();if(side<0){c.translate(256,0);c.scale(-1,1)}
    if(motif)branches(c)
    else {
      cabochon(c,42.67,202,6.7,wine,gold,1.72)
      c.save();c.translate(0,54);c.scale(1,.876)
      wyrm(c)
      c.restore()
    }
    medallion(c,42.67,172,17.22,rnd,5)
    line(c,'M9 424H75M10 429H74',gold,2.1)
    for(const y of [191,241,291,341,391])cabochon(c,10,y,2.4,pale)
    c.restore()
  }
  if(motif)stem(c)
  else {
    bell(c)
    medallion(c,128,375,34,rnd,9)
    for(const side of [1,-1]){
      sprig(c,128+side*6,432,side*.94,.92,leaf)
      sprig(c,128+side*8,342,side*.89,.74,wine)
    }
  }
  crest(c)
  c.restore()
}
