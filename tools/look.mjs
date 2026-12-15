import {browserSession,state} from './browser.mjs'
const sizes={tall:[840,1100],square:[1024,768],wide:[2560,1080],small:[1080,604]}
const format=process.argv[2]?.slice(2)
const [width,height]=sizes[format]??[1440,900]
const {page,launch,close,shot,errors,failed}=await browserSession({width,height,url:process.env.ORREL_URL||'http://127.0.0.1:8749/'})
const targets=process.argv.slice(sizes[format]?3:2)
try{
  await launch()
  if(errors.length||failed.length)throw Error(errors[0]||failed[0])
  console.log(await state(page))
  // Finish purely presentational CSS transitions before comparing two frames.
  await page.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
  await page.evaluate(()=>window.orrel.freeze())
  for(const view of targets.length?targets:['title','walk','flight','priory','crypt']){
    await page.evaluate(view=>{
      const {game:g,ctx,rig,world,frame,fix,draw,freeze}=window.orrel
      freeze()
      fix(null)
      const [mode,txt]=view.split('-')
      const u=Number(txt)||0
      const set=(id='home')=>{g._checkpoint(id);g.go('walk');g.elapsed=1;g.time=7.41;g.progress.stage=0;g.step(1/120)}
      const fly=(x,y,z,yaw=0,pitch=0,bank=0)=>{
        g.go('flying');g.dragon.set(x,y,z);g.player.copy(g.dragon)
        g.yaw=yaw;g.pitch=pitch;g.bank=bank;g.mount=1;g.flight=1;g.speed=38;g.flap=.49;g.beat=.148;rig.yaw=yaw;rig.tilt=pitch*.65
      }
      g.unpause();g.page='';g.prefs.hud=true;g.progress.inserted=false;g.progress.rings=[2,7,4];set()
      switch(mode){
        case 'title':g.go('title');g.time=u||.41;g.progress.intro=false;break
        case 'walk':break
        case 'westwork':{
          // The gable in silhouette, along the line of approach, and from
          // the landing court. A back view checks the broken roof remains.
          const poses=[
            [[3,37,-655],[-5,23,-740],38],
            [[-4,31,-717],[0,31,-754],43],
            [[-35,32,-714],[-27,35,-756],53],
            [[11.7,10.72,-733],[0,24,-754],68],
            [[-15,23,-798],[-8,27,-756],56],
            [[-4.5,10.65,-744],[0,13.51,-756],62],
            [[-43,59,-692],[-9,14,-740],51],
            [[35,13,-791],[-2,19,-749],50],
            [[4,14,-572],[-1,27,-745],26],
            [[-16,41.5,-750],[-9.41,40,-754.73],48],
            [[12,31,-743],[13,27,-754.73],52],
            [[-23,48,-740],[-29.14,48,-757.2],57],
            [[-30,53,-765],[-30,47,-757.2],68],
            [[12,26,-772],[3,16,-763.9],58]
          ]
          const [p,at,fov]=poses[u];fix({p,at,fov})
          break
        }
        case 'panes':{
          const poses=[
            [[-10.62,221.79,605.62],[14,225,620],47],
            [[.6,221.54,613.18],[28.13,226.3,623],38],
            [[10.27,221.62,619.22],[24.13,225.73,623.92],41],
            [[17.26,221.63,621.75],[24.04,226.28,624.65],45],
            [[18.29,224.12,620.11],[24.12,226.21,624.64],36],
            [[-7.4,221.56,614],[-24,229,629.1],50],
            [[6.11,223.88,657],[1.,233.,645.],53],
            [[1.8,224.2,596.35],[6.,230.,640.],56],
            [[-14.43,241.28,566],[0.,249.,654.],59],
            [[15.04,221.64,605.44],[20.18,223.61,602.63],45],
            [[19.65,223.12,604.99],[20.19,223.53,602.66],46],
            [[1.3,221.74,654.97],[8.56,228.52,656.51],47],
            [[4.32,228.19,658.14],[8.57,228.54,658.41],45],
            [[-13.72,221.66,605.41],[-20.18,224.16,602.61],44],
            [[2.77,233.78,657.04],[11.32,234.37,657.04],52],
            [[-2.77,233.78,657.04],[-11.32,234.37,657.04],52],
            [[4.89,237.24,657.04],[11.32,237.32,657.04],26],
            [[4.89,237.24,657.04],[11.32,237.32,657.04],26],
          ]
          if(u===17){g.progress.inserted=true;g.progress.stage=4}
          const [p,at,fov]=poses[u];fix({p,at,fov})
          break
        }
        case 'start':{
          const [x,z,yaw,pitch]=[[-11.2,609.8,-1.73,.02],[-11.5,613.8,-1.22,-.025],[-8.35,604.5,-2.12,-.01],[-8.74,617,-.91,-.05],[-8.9,611.7,-1.45,.018],[-11.5,608.3,-1.97,-.035]][u]
          g.player.set(x,220,z);g.walkYaw=g.actorYaw=yaw;g.walkPitch=pitch;g.step(1/120)
          break
        }
        case 'hall':g.player.set(0,220,649);g.walkYaw=g.actorYaw=Math.PI;break
        case 'heir':{
          const [x,z]=[g.player.x,g.player.z]
          g.walkYaw=g.actorYaw=0
          const shots=[
            [[.33,221.47,1.7],[0,221.46,0],35],
            [[-.51,221.48,-1.73],[0,221.46,0],35],
            [[1.39,221.54,-.62],[0,221.4,.04],37],
            [[-.54,221.13,3.06],[0,220.93,.04],39],
            [[.57,220.99,-2.97],[0,220.93,.04],39],
            [[.49,221.67,-.58],[0,221.66,-.06],31]
          ]
          const [p,at,fov]=shots[u],world=([a,b,c])=>[x+a,b,c+z]
          fix({p:world(p),at:world(at),fov});break
        }
        case 'girth':{
          g.prefs.hud=false
          const [p,at,fov,bank=0,t=9.24,brake=0]=[
            [[.24,.016,7.23],[0,1.73,3.78],41,-.85],
            [[.24,.016,7.23],[0,1.73,3.78],41,0,9.24,1],
            [[.24,-1.14,4.53],[0,1.15,.05],44,.84],
            [[.67,-1.84,.44],[0,1.26,.22],46,0,.09],
            [[.67,-1.84,.44],[0,1.26,.22],46,0,3.1],
            [[3.75,1.22,-.23],[1.03,1.97,.1],39,0,.09],
            [[3.75,1.22,-.23],[1.03,1.97,.1],39,0,3.1],
            [[.76,.21,-2.57],[0,1.19,-.44],62],
            [[-.78,.34,.44],[0,1.19,.3],73]
          ][u]
          if(u<7){fly(0,131,-440,0,0,bank);g.brake=brake;g.flap=.36;g.beat=.885}
          g.time=t
          const world=([x,y,z])=>[g.dragon.x+x,g.dragon.y+y,g.dragon.z+z]
          fix({p:world(p),at:world(at),fov});break
        }
        case 'foot':{
          g.prefs.hud=false
          const shots=[
            [[-1.93,220.43,609.29],[-1.30,220.35,610.76],48],
            [[-2.74,220.32,610.64],[-1.35,220.28,610.97],47],
            [[-2.64,220.42,613.83],[-1.3,220.28,614.7],39],
            [[2.8,220.58,609.53],[1.39,220.43,610.47],51],
            [[-3.85,221.67,611.92],[.3,220.49,612.24],62],
            [[-3.85,221.67,611.92],[.3,220.49,612.24],62],
            [[2.9,220.79,615.01],[1.4,220.63,614.25],57],
            [[-1.34,222.34,609.68],[-1.22,220.31,610.49],44]
          ]
          if(u===5){g.beginMount();g.elapsed=1.74;g.step(1/120)}
          const [p,at,fov]=shots[u]
          fix({p,at,fov});break
        }
        case 'tailor':{
          const shots=[
            [.03,0,[-1.7,1.23,-2.6]], [.24,0,[1.18,1.2,2.97]], [.42,1,[-1.86,1.28,-2.45]],
            [.53,1,[.95,1.64,2.84]], [.62,1,[1.2,1.23,-2.78]], [.79,1,[-2.98,.92,.3]]
          ]
          const [gait,run,p]=shots[u]
          g.walkYaw=g.actorYaw=0
          g.gait=gait;g.walk=1;g.run=!!run;g.running=g.run?1:0
          const world=([a,b,c])=>[g.player.x+a,g.player.y+b,g.player.z+c]
          fix({p:world(p),at:world([0,.965,0]),fov:39});break
        }
        case 'pommel':{
          const [x,y,z,tilt,bank]=[
            [-.97,.59,-1.51,0,0],
            [.14,1.41,-.78,0,0],
            [-1.36,1.23,-1.55,-.39,.85],
            [.91,.42,-1.81,.63,-.85],
            [-1.75,.51,-.61,-.28,-.15],
            [-2.34,.46,-.32,.2,-.22],
            [2.33,.7,-.14,-.11,.42]
          ][u]
          if(tilt)fly(0,217,273,0,tilt,bank)
          else {g.go('perched');g.player.copy(g.dragon);g.mount=1;rig.yaw=0}
          draw(.1,true)
          const space=(a,b,c)=>window.orrel.hero.seat.localToWorld(g.player.clone().set(a,b,c)).toArray()
          fix({p:space(x,y,z),at:space(0,.36,-.29),fov:36});break
        }
        case 'thread':{
          const [x,y,z,tilt,bank]=[
            [-1.33,.91,1.77,-.05,.09],
            [-.55,1.94,1.71,-.28,.36],
            [.86,1.57,1.29,.51,-.65],
            [-1.2,.43,-.08,.02,-.04]
          ][u]
          fly(0,241,243,0,tilt,bank)
          draw(.1,true)
          const space=(a,b,c)=>window.orrel.hero.seat.localToWorld(g.player.clone().set(a,b,c)).toArray()
          fix({p:space(x,y,z),at:space(0,.54,.24),fov:33});break
        }
        case 'saddle':{
          g.player.set(-3.02,220,613.9);g.actorYaw=g.walkYaw=-Math.PI*.5
          g.beginMount()
          const frames=Math.round(u*270)
          for(let i=0;i<frames;i++)g.step(1/120)
          const x=-2.54*(1-g.mount),y=221.01+g.mount*3.21+.31*Math.sin(g.mount*Math.PI)
          fix({p:[x-3.18,y+.48,611.7],at:[x,y,612.85],fov:43});break
        }
        case 'leaf':{
          const [site,name,x,z]=[
            ['home','letter',2.68,.08],['home','register',.08,-3],['home','portrait',.34,-2.9],
            ['priory','tablet',-.67,2.88],['priory','grave',1.57,1.94],
            ['crypt','records',2.18,.73],['crypt','bell',1.59,1.78],['crypt','tree',.12,3.1],['priory','votive',.98,2.43]
          ][u]
          set(site);g.progress.stage=view.endsWith('-before')?(site==='crypt'?2:0):6
          const pt=g.location.points[name]
          g.player.x=pt[0]+x;g.player.z=pt[2]+z
          g.actorYaw=g.walkYaw=Math.atan2(x,z)
          g.step(1/120);g.go('reading');g.page=name;g.elapsed=1.25;g.showOriginal=view.endsWith('-full')
          break
        }
        case 'apron':{
          const shots=[
            [[-5.22,221.38,606.4],[.02,220.27,613.3],54],
            [[-13.51,221.01,615],[-12.97,220.1,622.1],52],
            [[-9.97,222.4,625.92],[-2.7,221.1,613.2],52],
            [[.8,220.58,602.1],[.74,220.5,619.4],55],
            [[-6.6,221.7,618.64],[-5.22,220,615.22],51],
            [[9.9,221.5,621.06],[4.2,221.8,612.5],58]
          ]
          const [p,at,fov]=shots[u]
          fix({p,at,fov});break
        }
        case 'desk':{
          const [p,at,fov]=[
            [[-7.8,221.58,620.9],[-10,220.74,623.05],42],
            [[-8.35,220.9,623.31],[-10,220.83,623.06],48],
            [[-10.36,221.8,621.03],[-9.99,220.95,622.84],43],
            [[-8.95,221.52,623.66],[-10,220.97,623.32],40],
            [[-12.3,221.35,624.27],[-10,220.82,622.98],48],
          ][u]
          fix({p,at,fov});break
        }
        case 'letter':g.player.set(-8,220,623.6);g.walkYaw=g.actorYaw=1.35;g.step(1/120);break
        case 'head':fix({p:[-2.65,224.3,605.15],at:[-.12,223.77,607.61],fov:37});break
        case 'side':fix({p:[-11.5,224.4,607.16],at:[0,222.83,612.49],fov:53});break
        case 'intro':g.go('intro');g.elapsed=u*18;g.time=1.2+g.elapsed;break
        case 'mounted':g.go('perched');g.player.copy(g.dragon);g.mount=1;rig.yaw=0;break
        case 'takeoff':g.go('takeoff');g.mount=1;g.elapsed=u*6;g.step(1/120);rig.yaw=0;break
        case 'flight':fly(0,184,348,0,-.19,.14);break
        case 'bridge':fly(0,50,105,0,-.03,-.18);break
        case 'bankstone':{
          g.prefs.hud=false
          const [p,at,fov]=[
            [[-3,37,4],[0,25,-163],64],
            [[24,15,-42],[77,3.4,-82],48],
            [[-53,9,-20],[-112,2,-72],52],
            [[32,4.6,-91],[81,.1,-70],40],
            [[-137,34,-199],[-177,2,-79],47],
            [[-60,7,75],[-92,5,99],62],
            [[59,8,42],[109,2,85],54],
            [[-25,4,-105],[185,4,-114],33],
            [[3,174,307],[0,72,26],65],
            [[5,14,23],[125,7,-91],37],
            [[127,213,273],[0,270,618],56],
            [[260,167,-373],[180,62,-537],53],
            [[178,211,483],[110,104,252],65],
            [[-323,89,-461],[-389,67,-618],54],
            [[67,87,347],[144,94,237],50],
            [[-121,42,-271],[-213,13,-514],48]
          ][u]
          fix({p,at,fov})
          g.time=22.77
          break
        }
        case 'freshet':{
          g.prefs.hud=false
          const [x,z,y,s]=[[-153,347,94,1],[335,-308,133,-1],[-406,-639,72,1]][Math.floor(u/7)]
          const [p,at,fov]=[
            [[-36,21,-12],[3,-5,1],46],
            [[20,13,-6],[-11,-1,0],51],
            [[42,-15,23],[1,-8,0],58],
            [[82,0,-4],[2,-39,.1],60],
            [[31,-31,47],[1,-31,0],57],
            [[-53,52,16],[-14,0,.2],62],
            [[61,18,73],[2,-24,0],52],
          ][u%7]
          const place=([dx,dy,dz])=>[x+s*dx,y+dy,z+dz]
          g.time=Number(view.split('-')[2])||6.14
          fix({p:place(p),at:place(at),fov})
          break
        }
        case 'scarp':{
          g.prefs.hud=false
          // Test the reverse sides of protruding ledges, from just above
          // the primary channels and against the brighter distant ridges.
          const [p,at,fov]=[
            [[-187,119,394],[-153,99,334],34],
            [[-168,111,359],[-151,98,334],43],
            [[-139,97,382],[-156,94,354],46],
            [[-108,53,365],[-153,85,347],58],
            [[-132,105,335],[-154,85,349],65],
            [[-86,117,211],[-160,94,244],39],
            [[-178,133,216],[-166,117,258],57],
            [[-201,161,590],[-85,143,632],40],
            [[-120,111,596],[-82,150,606],66],
            [[-138,150,681],[-86,119,618],49],
            [[157,178,598],[90,135,548],51],
            [[76,122,456],[134,88,507],45],
            [[290,64,-286],[335,97,-314],55],
            [[289,141,-408],[335,94,-340],40],
            [[350,123,-227],[332,100,-289],52],
            [[319,129,-254],[343,113,-286],50],
            [[-337,96,-701],[-419,60,-642],45],
            [[-391,89,-627],[-417,72,-637],50],
            [[-157,107,146],[0,105,0],60],
            [[-253,145,21],[-170,90,3],56],
            [[154,135,158],[-155,75,347],27],
            [[170,140,-7],[-155,75,347],24],
            [[205,193,-288],[-155,75,347],16],
            [[143,105,-595],[-155,75,347],16],
            [[-270,189,-8],[330,78,-310],23],
            [[-102,232,386],[330,78,-310],28],
            [[37,206,-157],[-24,137,581],27],
            [[181,294,-328],[-24,137,581],25],
            [[82,397,-589],[-24,137,581],17],
            [[-139,531,312],[-408,45,-600],21],
            [[-221,274,-398],[145,119,473],22],
            [[182,143,-197],[-165,77,180],33]
          ][u];fix({p,at,fov})
          break
        }
        case 'span':{
          g.prefs.hud=false
          const [p,at,fov]=[
            [[-13,80,253],[0,70,0],45],
            [[9.2,55,112],[0,50,0],58],
            [[-4.2,32,91],[0,65,0],65],
            [[38,18,59],[63,15,0],48],
            [[29,54,17],[56,73,0],61],
            [[6,54,.8],[0,94,0],64],
            [[8,72,-171],[0,59,0],52],
            [[43,102,-83],[4,96,0],42],
            [[-119,155,55],[-72,109,0],52],
            [[-59,108,26],[-76,99,9],64],
            [[7,117.1,-3.2],[109,116.1,1.5],61],
            [[-187,119,394],[0,69,0],44],
            [[43,3.3,19],[79,5,3],62],
            [[170,186,-345],[-94,87,0],42],
            [[42.5,117.15,1.3],[71,116.26,4.73],48],
            [[70,117.73,-3.64],[76,116.9,6.47],53],
            [[57,121,1.06],[94,115.8,.42],43],
            [[48,122.3,14],[35.2,114.83,5.2],56],
            [[76.1,17.48,23.5],[76,21.49,15.5],40],
            [[87.16,11.32,18.4],[81.6,13.2,14.3],63],
            [[64.65,6,20.4],[72.36,5.83,14.48],62],
            [[68.25,24.3,24.3],[72.79,20.25,13.5],47],
            [[0,58,379],[0,71,0],39],
            [[0,58,376],[0,71,0],39],
            [[0,58,522],[0,71,0],39],
            [[0,58,518],[0,71,0],39],
            [[30,119.46,-2.99],[38,115.8,3.61],49],
            [[44,116.69,1.683],[37.6,115.91,3.47],48],
            [[34.8,117.62,1.25],[39.4,116.1,3.68],54],
            [[15,127.7,-2.63],[52,115.13,1.89],47]
          ][u]
          if(view.endsWith('-after'))g.progress.stage=6
          fix({p,at,fov});break
        }
        case 'cross':{
          const z=[495,331,220,125,69,33,7,-8,-39][u]
          fly(0,48+Math.max(0,z-125)*.24,z,0,z>125?-.17:-.016,-.09)
          g.prefs.hud=true;g.guided=true;g.guideTime=4.6
          if(z<138){g.notice('The Widow’s Span',4,'location');g.messageAge=1.2}
          break
        }
        case 'under':fly(0,39,-5);break
        case 'water':fly(-24,12,-139);break
        case 'reflection':
          fly(-24,5.2,-286);g.time=145.64;g.beat=.518
          fix({p:[-3,7.8,-309],at:[-24,2.45,-283],fov:47});break
        case 'wash':fly(-24,5.8,-290);g.cameraMode=2;g.freePitch=-.385;g.time=153;break
        case 'horizon':{
          const shots=[
            [30,316,236,.70,.36,.14],[8,165,383,.61,.021,-.27],[-313,532,85,.69,.36,-.41],
            [-386,681,65,.76,.05,.48],[-383,714,77,.6,-.35,-.44],[280,582,410,-1.07,.03,.12],
            [200,781,315,-2.11,-.21,.76],[-425,740,-393,2.41,.24,.55],[505,675,65,3.15,-.24,-.39],
            [-241,592,166,1.84,-.23,.01],[0,28,-135,.71,.04,0],[8,213,315,3.04,.18,-.22],
            [18,30,169,-.06,.03,-.22],[414,275,163,2.16,.22,.27],[2,428,301,.26,-.166,.11],
            [-555,822,80,.57,.526,.04]
          ]
          const [x,y,z,yaw,pitch,bank]=shots[u]
          fly(x,y,z,yaw,pitch,bank);g.flap=.2;g.beat=.453;g.prefs.hud=false
          g.time=view.endsWith('-after')?214.6:62.6
          if(view.endsWith('-after'))g.progress.stage=6
          break
        }
        case 'range':{
          const az=(u%12)*Math.PI/6
          const p=[142*Math.sin(az),u>=12?935:671,142*Math.cos(az)]
          const at=[4100*Math.sin(az),830,4100*Math.cos(az)]
          fly(0,610,0,0,0,0);g.time=83.43;g.prefs.hud=false
          fix({p,at,fov:u>=12?22:34})
          break
        }
        case 'ridge':fly(-532,690,-319,-2.498,.012,-.12);g.progress.stage=6;g.time=214.6;break
        case 'climb':fly(-382,353,17,.76,.721);g.flap=1;g.beat=u||.41;break
        case 'bank':fly(-610,674,-280,-.24,0,-.988);g.flap=.32;g.beat=u||.41;break
        case 'clouds':fly(-380,u||452,-80,-.39,-.07,-.42);break
        case 'above':fly(340,715,615,.34,-.38,-.19);break
        case 'castle':fly(-152,237,325,3.58,.03,.24);break
        case 'escarpment':{
          g.prefs.hud=false
          const shots=[
            [[-67.4,194,489],[3.7,194,611],42],
            [[16,179,493],[4,210,603],57],
            [[4,208,557],[.5,200,600],49],
            [[-89,185,524],[-17,204,600],49],
            [[92,168,502],[-12,195,593],48],
            [[0,90,270],[0,159,634],52],
            [[-126,167,225],[-3,155,623],44],
            [[216,169,325],[44,162,649],46],
            [[57,109,409],[83,135,576],54],
            [[-83.4,44.5,474],[-23,108,574],62],
            [[0,29,451],[0,112,599],56],
            [[-119,94,359],[-84,76,552],46],
            [[151,225,575],[19,200,620],54],
            [[-210,216,601],[-30,199,625],45],
            [[166.78,293.21,364.98],[98,274,648],42],
            [[26,18.8,416],[85,33.1,538],52],
            [[40,22.3,465],[91,28.43,546],45],
            [[24,86.2,473],[45,66,536],64],
            [[49,147,454],[47,128,547],57],
            [[-108,71.3,429],[-48,98,550],52],
            [[37,9.1,410],[29,11,538],52],
            [[-23,21,444],[-58,31,541],52],
            [[-55,15,392],[-54,53,531],48],
            [[-1,158,337],[21,132,550],44],
            [[-2,185,406],[16,160,551],58],
            [[120,227,389],[61,129,552],42]
          ]
          const [p,at,fov]=shots[u]
          if(view.endsWith('-after'))g.progress.stage=6
          fix({p,at,fov});break
        }
        case 'tower':{
          const shots=[
            [[115,269,574],[82,256,645],50],
            [[77,269,585],[55,266,623],48],
            [[111,270,605],[97,258,629],57],
            [[121,316,636],[89,266,687],52],
            [[-112,260,599],[-70,242,666],55],
            [[183,227,353],[70,260,642],44]
          ]
          const [p,at,fov]=shots[u]
          fix({p,at,fov});break
        }
        case 'approach':fly(0,44,-532,0,-.105);break
        case 'tide':{
          set('priory')
          const [x,z,yaw,pitch,first]=[
            [18.36,-1.54,-Math.PI/2,-.197],[25.86,-1.51,Math.PI,-.22],
            [26.13,2.95,Math.PI,-.162],[26.17,8.66,-Math.PI/2,-.22],
            [30.15,8.8,0,-.375],[30.19,4.03,0,-.139],[30.19,.46,.093,-.167],
            [29.79,-2.78,.166,-.137],[29.51,-4.12,.082,-.074],[25.918,-4.63,-1.33,-.122],
            [29.64,-3.37,Math.PI,-.082],[30.07,4.61,Math.PI,-.08],
            [26.06,6.18,0,-.08],[26.136,1.54,0,-.08],[25.98,-1.54,Math.PI/2,-.083],
            [29.43,-3.287,.162,-.055,true],[29.77,-1.11,-1.55,-.13,true],
            [26.16,1.65,Math.PI,-.28,true],[30.1,7.31,0,-.3,true]
          ][u]
          g.player.set(x,9,z-740);g.walkYaw=g.actorYaw=yaw;g.walkPitch=pitch;g.firstPerson=!!first
          g.step(1/120)
          g.message=''
          break
        }
        case 'priory':set('priory');break
        case 'lift':set('priory');g.player.set(0,9,-751);break
        case 'shaft':set('priory');g.startPos.set(0,9,-761);g.go('descent');g.elapsed=(u||.45)*6.1;g.step(1/120);break
        case 'crypt':set('crypt');break
        case 'corridor':set('crypt');g.player.z=-781;break
        case 'puzzle':set('crypt');g.player.z=-794.6;g.go('puzzle');break
        case 'tree':set('crypt');g.progress.stage=3;g.player.z=-810.4;g.walkPitch=.28;break
        case 'ritual':set('crypt');g.progress.stage=3;g.player.z=-811;g.go('ritual');g.elapsed=u*11;break
        case 'ending':set();g.progress.stage=5;g.go('ending');g.elapsed=u*14;g.mount=1;break
        case 'pause':g.pause();break
        case 'options':g.pause('options');break
        case 'reunion':set('priory');g.progress.stage=4;g.beginReunion();for(let i=0;i<12*u*120;i++)g.step(1/120);break
        case 'near':case 'closehome':case 'arrival':case 'return':{
          const home=mode==='return'||mode==='closehome'
          if(home)set('priory')
          g.cameraMode=mode==='near'||mode==='closehome'?1:0
          fly(0,home?233:55,home?386:-496,home?Math.PI:0,-.14,0)
          g.callOrLand()
          if(g.mode!=='landing')throw new Error('Missed landing envelope')
          const n=g.approach.duration*120*u
          for(let i=0;i<n;i++)g.step(1/120)
          rig.yaw=g.yaw;rig.tilt=g.pitch*.65
          break
        }
      }
      g.prefs.quality='high';if(ctx.quality!=='high'||ctx.resolution!==1)ctx.selectPreset('high')
      ctx.passes.finish.uniforms.mapMode.value=view.endsWith('-agx')?1:0
      for(let k=0;k<3;k++)draw(.092,true)
    },view)
    if(errors.length||failed.length)throw Error(errors[0]||failed[0])
    await shot('.cache/review/'+(sizes[format]?format+'-':'')+view+'.jpg')
    console.log(view,await state(page).then(x=>[x.graphics,x.focus]))
  }
}finally{await close()}
