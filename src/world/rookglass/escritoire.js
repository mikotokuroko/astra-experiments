import {pi,tau,sin,cos,tint} from './masonry.js'
import {seal} from './ornament.js'

const both=[-1,1]

// The Orrels kept their correspondence by the landing court. The inset
// hide can be replaced without disturbing the narrow walnut frame around it.
function slope(b){
  b.at(.117,.96,.033,0,()=>{
    b.box('wood',0,.001,0,.893,.005,.729,.42)
    const leather=tint(0x957c81,.59)
    b.box('leather',0,.0039,0,.87,.0044,.706,leather)
    // The close reading camera resolves grain finer than the stone UVs.
    b.face('leather',[-.435,.0065,.353],[.435,.0065,.353],[.435,.0065,-.353],[-.435,.0065,-.353],
      leather,leather,.27,.114,1.59,1.29)
    for(const side of both){
      b.box('brass',side*.44,.004,0,.004,.003,.719,.89)
      b.box('brass',0,.004,side*.358,.887,.003,.004,.83)
      for(const [k,w] of [[0,.0026],[.011,.0009]]){
        b.tile('brass',0,.0069,side*(.332-k),.82-2*k,w,1.3)
        b.tile('brass',side*(.410-k),.0069,0,w,.664-2*k,1.3)
      }
      // Blind-tooled fan leaves, with their fine gilt spine still intact.
      for(const end of both){
        const p=(x,z,y=.0072)=>[side*(.387-x),y,end*(.309-z)]
        for(const a of [.16,.44,.785,1.13,1.41]){
          const l=a===.785?.085:.061
          const pt=(r,w)=>p(r*sin(a)+w*cos(a),r*cos(a)-w*sin(a))
          const back=pt(-.004,0),left=pt(l*.65,-.004),tip=pt(l,0),right=pt(l*.65,.004)
          if(side*end>0)b.face('brass',back,left,tip,right,.92,1.24)
          else b.face('brass',back,right,tip,left,.92,1.24)
          b.rod('brass',pt(0,0),pt(l-.004,0),.00083,.96,4,.00055)
        }
        b.lathe('brass',side*.387,.007,end*.309,[[0,.008],[.002,.006],[.0024,.0005]],7,1.19)
      }
    }
  })
}

function apron(b,wide,drawers){
  // The working side has three drawers. The back and ends have sunk panels.
  const n=wide?3:1,width=wide?.534:.723
  const z=wide?.52:.955
  b.box('wood',0,.645,z,(wide?1.926:1.06),.031,.056,.41,.61)
  b.box('wood',0,.806,z,(wide?1.926:1.06),.021,.043,.53,.72)
  for(let j=0;j<n;j++){
    const x=(j-(n-1)*.5)*width
    b.at(x,.724,z,0,()=>{
      b.box('wood',0,0,.008,width-.015,.144,.023,.41,.56)
      b.box('wood',0,0,.02,width-.046,.107,.016,.64,.82)
      for(const s of both){
        b.box('wood',s*(width*.5-.030),0,.03,.023,.128,.018,.64,.77)
        b.box('wood',0,.054*s,.03,width-.056,.014,.02,.57,.84)
        b.box('brass',0,s*.039,.029,width-.111,.0027,.0025,.87)
      }
      if(drawers){
        // A cast rosette, a split ring and a hand-filed escutcheon.
        for(const s of both){
          const ax=.13*s
          b.rod('brass',[ax,.022,.028],[ax,.022,.04],.024,1.08,10,.019)
          b.rod('brass',[ax,.022,.039],[ax,.022,.067],.009,.74,7,.012)
          b.torus('brass',ax,-.009,.055,.032,.0056,1.11,19,6)
        }
        b.box('brass',0,0,.034,.031,.053,.008,.94)
        b.rod('iron',[0,.005,.0379],[0,.005,.04],.0062,.26,7)
        b.box('iron',0,-.005,.039,.006,.014,.004,.29)
      }else if(!wide){
        seal(b,0,0,.033,.049,'brass')
      }
    })
  }
}

function leg(b,x,z){
  b.tile('contact',x,.009,z,.55,.54,1,0,true)
  b.tile('contact',x,.008,z,.34,.32,.97,0,true)
  b.lathe('wood',x,-.008,z,[
    [0,.079,.33],[.037,.083,.39],[.059,.071,.69],[.074,.067,.92],
    [.106,.081,1.04],[.129,.077,.86],[.159,.053,.56],[.167,.06,.5],
    [.189,.065,.8],[.231,.061,.47],[.362,.047,.82],[.409,.051,.89],
    [.422,.064,.61],[.446,.067,.92],[.487,.091,.95],[.524,.096,.87],
    [.552,.084,.68],[.582,.069,.54],[.601,.083,.79],[.642,.089,.84],
  ],16,.88,0,true)
  for(const [y,r] of [[.046,.084],[.167,.067],[.403,.056],[.573,.075]]){
    b.lathe('brass',x,y,z,[[-.006,r-.007],[0,r],[.008,r],[.011,r-.006]],14,.92,0,true)
  }
  for(let j=0;j<9;j++){
    const a=tau*j/9
    b.rod('wood',[x+.044*sin(a),.368,z+.044*cos(a)],[x+.06*sin(a),.218,z+.06*cos(a)],.0052,.89,5,.0071)
  }
  b.box('wood',x,.71,z,.164,.211,.161,.42,.66)
}

export function escritoire(b){
  b.tile('contact',0,.008,0,3.91,2.73,.95,0,true)
  b.box('wood',0,.731,0,1.91,.21,1.04,.36,.59)
  b.box('wood',0,.867,0,2.042,.103,1.194,.46,.58)
  b.taper('wood',0,.884,0,2.118,1.252,.042,2.18,1.306,.47,.82)
  b.taper('wood',0,.926,0,2.18,1.306,.034,2.147,1.274,.65,.88)
  for(const x of both){
    for(const z of both)leg(b,x*.85,z*.453)
    b.box('wood',x*.85,.186,0,.062,.082,.907,.53,.71)
    b.box('wood',x*.85,.228,0,.071,.01,.907,.73)
    b.box('brass',x*1.087,.926,0,.012,.009,1.314,.96)
    b.box('brass',0,.926,x*.654,2.185,.009,.011,.99)
    b.box('wood',0,.859,x*.611,2.119,.033,.03,.38,.71)
    b.box('wood',x*1.045,.859,0,.031,.033,1.24,.44,.86)
    b.tile('brass',0,.9603,x*.579,2.033,.004,.9)
    b.tile('brass',x*1.016,.9603,0,.004,1.16,.88)
    b.at(0,0,0,x*pi*.5,()=>apron(b,false,false))
  }
  b.box('wood',0,.194,0,1.702,.089,.073,.44,.81)
  b.box('wood',0,.243,0,1.701,.018,.091,.74)
  apron(b,true,true)
  b.at(0,0,0,pi,()=>apron(b,true,false))
  slope(b)
}

