// Inspect the actual game in its existing local Vite or preview server.
// Captures go to a private work directory, separate from delivery evidence.
import {browserSession} from './browser.mjs'
const {page,launch,close,shot,errors,failed}=await browserSession({width:1360,height:850,url:process.env.ORREL_URL})
const requested=process.argv.slice(2)
try{
  // Pin one source snapshot while other artists continue editing on Vite.
  await page.routeWebSocket('**/*',()=>{})
  await launch()
  await page.evaluate(()=>window.orrel.freeze())
  for(const label of requested.length?requested:['walk','face','eyelid','nose','rest','turn','armor','climb.56','board','fly','crypt']){
    const detail=await page.evaluate(label=>{
      const {game:g,ctx,rig,frame,fix,draw,freeze,hero}=window.orrel
      freeze();fix(null)
      const [view,num]=label.split('.')
      const u=Number(num||'50')/100
      g._checkpoint(view==='crypt'?'crypt':'home')
      g.go('walk');g.elapsed=1;g.time=7.47;g.progress.stage=0;g.step(1/120)
      if(['armor','call','boots','mantle','run'].includes(view)){
        g.player.set(-5.8,220,622);g.actorYaw=0;g.step(1/120)
      }
      const camera=(p,at,fov=45)=>fix({p,at,fov})
      const fly=(yaw,pitch,bank,beat,flap)=>{
        g.go('flying');g.dragon.set(0,184,348);g.player.copy(g.dragon)
        g.yaw=yaw;g.pitch=pitch;g.bank=bank;g.mount=g.flight=1;g.speed=39;g.flap=flap;g.beat=beat;rig.yaw=yaw;rig.tilt=pitch*.65
      }
      switch(view){
        case 'walk':g.time=7+u*6;break
        case 'call':g.summon=4.5*(1-u);camera([-7.89,221.58,619.13],[-5.8,221.04,622],37);break
        case 'boots':camera([-6.32,220.36,622.94],[-5.8,220.29,622],33);break
        case 'answer':g.summon=4.5*(1-u);camera([-5.25,224.4,605.91],[-1.9,224.21,607.53],37);break
        case 'crypt':break
        case 'face':camera([-2.91,224.4,604.85],[0,223.8,607.53],35);break
        case 'eye':g.time=7.62;break
        case 'eyelid':g.time=3.54;break
        case 'blink':g.time=3.54-.116*Math.sqrt(-Math.log(u));break
        case 'intro':g.go('intro');g.time=u*18;g.elapsed=u*18;g.step(1/120);break
        case 'nose':camera([1.17,223.88,604],[0,223.78,607.3],42);break
        case 'rest':camera([-12.58,224.34,604.11],[0,222.67,612.41],47);break
        case 'turn':g.player.set(-3.60,220,608);g.actorYaw=-1.38;g.step(1/120);camera([-6.67,221.6,604.55],[-2.02,222.11,608.52],39);break
        case 'armor':camera([-7.89,221.58,619.13],[-5.8,221.04,622],37);break
        case 'mantle':camera([-4.39,221.65,624.91],[-5.8,220.96,622],41);break
        case 'run':g.walk=g.running=g.run=1;g.gait=u;camera([-7.89,221.58,619.13],[-5.8,221.04,622],37);break
        case 'real':
        case 'east':
        case 'stepdown':{
          const sign=view==='east'?1:-1
          g.player.set(sign*3.46,220,612.56);g.actorYaw=sign*Math.PI/2;g.step(1/120)
          if(view==='stepdown'){
            g.go('perched');g.player.copy(g.dragon);g.mount=1;g.seatSide=sign;rig.yaw=0
          }
          draw(1/60,true)
          if(view==='stepdown')g.dismount()
          else g.beginMount()
          const n=Math.round(60*u*(view==='stepdown'?2.36:2.95))
          for(let i=0;i<n;i++){
            g.step(1/60)
            if(i===n-1){draw(1/60,false);break}
            frame.player.copy(g.player);frame.dragon.copy(g.dragon)
            frame.dt=1/60;frame.snap=false
            for(const key of ['time','elapsed','mode','transition','mount','mounted','walk','gait','crouch','actorYaw'])frame[key]=g[key]
            hero.rider.position.copy(frame.player);hero.rider.rotation.set(0,g.actorYaw,0)
            hero.update(frame)
            rig.compute(g,frame)
          }
          return [g.mode,g.transition,frame.camera.position.toArray().map(v=>v.toFixed(2))]
        }
        case 'mountedcam':
        case 'climb':
          g.player.set(-3.46,220,612.56);g.beginMount();g.elapsed=u*2.95;g.step(1/120)
          if(view==='climb')camera([-6.57,224.32,610.75],[-.83,222.97,612.61],46);break
        case 'board':g.go('perched');g.player.copy(g.dragon);g.mount=1;rig.yaw=0;break
        case 'takeoff':g.go('takeoff');g.mount=1;g.elapsed=u*6;g.step(1/120);rig.yaw=0;break
        case 'launch':g.go('takeoff');g.mount=1;g.elapsed=u*6;g.step(1/120);camera([-16,224,g.dragon.z],[0,222,g.dragon.z],44);break
        case 'fly':fly(0,-.19,.14,u,.69);break
        case 'glide':fly(0,0,0,u,0);camera([-7.27,196.36,363.25],[0,186.46,346.15],47);break
        case 'back':fly(0,0,0,u,.51);camera([-5.32,191.77,355.21],[0,187.41,347.07],43);break
        case 'dive':fly(0,-.82,.58,u,.14);g.flight=.78;break
        case 'brake':fly(0,.19,-.19,u,1);g.brake=1;break
      }
      if(ctx.quality!=='high')ctx.selectPreset('high')
      for(let i=0;i<8;i++)draw(.075,true)
      const masks={
        brow:[[-1.16,.57,-2.16],[-.24,.22,-.82],32],
        crown:[[-1.94,1.17,1.27],[-.40,.376,-.16],44],
        fracture:[[-1.08,.63,1.32],[-.68,.544,.86],27],
        ridge:[[-1.23,1.96,-1.09],[-.06,.29,-.15],42],
        barb:[[-1.6,.336,.34],[-.39,.103,-.069],51],
        horns:[[1.755,.884,.787],[.266,.541,.214],48],
        throat:[[-2.483,-.92,-.15],[-.3,-.5,.839],57],
        nape:[[-1.83,.862,1.592],[-.26,.154,1.265],51],
        cheek:[[-2.96,.37,-1.73],[-.18,-.08,-.72],42],
        muzzle:[[-1.49,.78,-2.84],[-.17,-.13,-1.32],31],
        front:[[.015,.004,-3.44],[0,-.09,-1.54],34],
        bite:[[.66,-.27,-2.89],[.055,-.17,-1.64],32],
        mouth:[[-1.39,-.12,-1.95],[-.09,-.126,-1.44],31],
        mask:[[.50,.19,-3.94],[0,-.082,-1.33],37],
        profile:[[-4.87,.28,-1.38],[-.05,-.01,-.48],45]
      }
      if(masks[view]){
        const atlas=hero.root.getObjectByName('Atlas')
        const locate=a=>atlas.localToWorld(g.player.clone().fromArray(a)).toArray()
        const [p,q,fov]=masks[view]
        camera(locate(p),locate(q),fov)
        draw(0,true)
      }
      if(view==='eye'||view==='eyelid'||view==='blink'){
        const orbit=hero.root.getObjectByName('Eye L')
        const locate=(x,y,z)=>orbit.localToWorld(g.player.clone().set(x,y,z)).toArray()
        camera(locate(-.14,.09,1.15),locate(0,.003,.05),31)
        draw(0,true)
      }
      return [frame.dragonHead.toArray().map(v=>v.toFixed(2)),g.time,hero.root.visible]
    },label)
    await shot('.cache/sable/game-'+label+'.jpg')
    console.log(label,detail)
  }
  if(errors.length||failed.length){console.error({errors,failed});process.exitCode=1}
}finally{await close()}
