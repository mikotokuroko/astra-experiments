import {TAU,circle,lancet,lerp,offset} from './masonry.js'

// Profiles follow the springer all the way into the soffit. The joints between
// voussoirs expose a dark, continuous inner course rather than a lighting seam.
export function archivolt(b,path,z,aged=false) {
  b.band('darkStone',path,z,.381,.467,.56)
  const bottom=offset(path,-.174),top=offset(path,.219)
  const endpoint=(p,k,j)=>p[k].map((v,i)=>lerp(v,p[j][i],.012))
  for(let i=0;i<path.length-1;i++) {
    const a=[endpoint(bottom,i,i+1),endpoint(bottom,i+1,i)]
    const c=[endpoint(top,i,i+1),endpoint(top,i+1,i)]
    const shade=aged?.53+b.rand()*.27:.684+b.rand()*.194
    b.strip('ashlar',a,c,z,.498+.022*b.rand(),[shade,shade*.987,shade*.93])
  }
  b.band('ashlar',offset(path,-.193),z,.081,.284,.87)
  for(const s of [-1,1]) {
    b.band('ashlar',offset(path,.236),z+s*.191,.106,.212,.78)
    b.band('darkStone',offset(path,.122),z+s*.249,.059,.048,.59)
    b.band('ashlar',offset(path,-.026),z+s*.239,.043,.088,.93)
    b.band('patina',offset(path,-.139),z+s*.193,.041,.064,.72)
  }
  const [cx,cy]=path[path.length>>1]
  b.strip('ashlar',[[cx-.122,cy-.314],[cx+.122,cy-.314]],[[cx-.246,cy+.33],[cx+.246,cy+.33]],z,.741,.87)
  b.strip('darkStone',[[cx-.148,cy-.319],[cx+.148,cy-.319]],[[cx-.164,cy-.192],[cx+.164,cy-.192]],z,.788,.81)
  for(const s of [-1,1])b.at(cx,cy,z+s*.381,s===1?0:Math.PI,()=>{
    b.band('brass',circle(0,0,.114,9),.014,.042,.027,.88)
    b.sheet('patina',[[0,-.094],[.058,0],[0,.094],[-.058,0]],.019,.89)
  })
}

function leaf(b,m,x,y,z,s,angle,t) {
  // Carved acanthus, modelled as paired planes with a curling tip.
  const c=Math.cos(angle),q=Math.sin(angle)
  const at=(u,v,w)=>[x+s*(u*c+w*q),y+s*v,z+s*(w*c-u*q)]
  const rows=[
    [.14,0,0,.02],[.36,.38,.28,.18],[.55,.64,.38,.18],
    [.3,.73,.41,.23],[.37,.96,.59,.28],[.14,1.13,.66,.21],[.03,1.16,.82,.073]
  ]
  let last
  for(const [w,v,d,fold] of rows){
    const next=[at(-w,v,d),at(.01,v,d+fold),at(w,v,d)]
    if(last){
      b.face(m,last[0],last[1],next[1],next[0],t)
      b.face(m,last[1],last[2],next[2],next[1],t*.83)
    }
    last=next
  }
}

export function shaftRings(b,x,z,h,r,bronze=false) {
  const m=bronze?'brass':'darkStone'
  const a=(y,f)=>[y,r*f]
  // A socle rising out of the drain and three diminishing annuli.
  b.turn('ashlar',x,z,[a(.035,1.66),a(.101,1.66),a(.142,1.57),a(.201,1.54)],12,.77)
  b.turn('darkStone',x,z,[a(.182,1.552),a(.254,1.552),a(.292,1.41)],12,.61)
  for(const [e,big,small] of [[.312,1.398,1.276],[.593,1.318,1.115],[h-.477,1.251,1.123],[h-.356,1.319,1.18]]){
    b.turn(m,x,z,[a(e-.045,small),a(e-.017,big),a(e+.021,big),a(e+.046,small)],12,.74)
  }
  // Fluted capitals. Dark inner reeds meet leaf tips carved in stone and bronze.
  const crown=h-.338
  b.turn('ashlar',x,z,[a(crown-.081,1.204),a(crown+.129,1.56),a(crown+.179,1.56)],12,.76)
  for(let j=0;j<12;j++) {
    const u=j*TAU/12
    const xx=x+Math.sin(u)*r*1.139,zz=z+Math.cos(u)*r*1.139
    leaf(b,j%3===1&&bronze?'trim':'ashlar',xx,crown-.073,zz,.202,u,.78+.13*b.rand())
    if(j%3!==0) {
      const foot=.47,head=crown-.049
      b.pole('ashlar',[x+Math.sin(u)*r*.965,foot,z+Math.cos(u)*r*.965],
        [x+Math.sin(u)*r*.965,head,z+Math.cos(u)*r*.965],.026,.57,6)
    }
  }
  b.cut('darkStone',x,h-.102,z,r*3.124,.108,r*3.124,r*.39,.68)
  b.cut('ashlar',x,h-.033,z,r*3.284,.081,r*3.284,r*.429,.92)
  b.cut(m,x,h+.022,z,r*3.238,.035,r*3.238,r*.408,.76)
}

// The upper gallery is blinded by later masonry. Only traces of its narrow
// windows survive between the engaged columns.
export function clerestory(b,x,z,side) {
  b.at(x,0,z,-side*Math.PI/2,()=>{
    b.block('ashlar',0,3.612,.054,6.449,.154,.301,.79)
    b.block('darkStone',0,3.794,.052,6.451,.189,.248,.52)
    b.block('ashlar',0,3.941,.086,6.453,.102,.312,.83)
    for(let i=-1;i<=1;i++) {
      const u=i*1.012,sy=i===0?5.741:5.318
      const path=[[u-.382,4.074],...lancet(u,sy,.382,.765,5),[u+.382,4.074]]
      b.sheet('darkStone',path.slice().reverse(),.016,.431)
      b.band('darkStone',path,.034,.178,.193,.615)
      b.band('ashlar',offset(path,.077),.125,.092,.087,.856)
      b.band('ashlar',offset(path,-.057),.109,.037,.052,.748)
      b.block('ashlar',u,4.129,.141,1.001,.159,.263,.82)
      b.block('iron',u,(4.131+sy)*.5,.134,.037,sy-4.13,.063,.77)
      b.band('trim',circle(u,sy+.19,.152,9),.119,.023,.072,.63)
    }
    for(const s of [-1,1]){
      const u=s*2.513
      b.block('stone',u,4.563,.041,.313,1.404,.237,.77)
      b.block('ashlar',u,4.101,.107,.529,.263,.383,.84)
      b.block('ashlar',u,4.358,.103,.437,.158,.331,.76)
    }
  })
}
