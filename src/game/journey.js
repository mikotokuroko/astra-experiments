import { Vector3, Euler, Quaternion } from 'three'
import {recoveredName,letter,testimony,ferryman} from '../core/house.js'
import { HOME, PRIORY, CRYPT, PLACES, STAGES, RETURN, BOARD_TIME, ALIGHT_TIME } from '../core/layout.js'
import { PI,TAU,sin,cos,abs,min,max,atan2,hypot,smooth,angle,clamp,damp,mix,angular,within,intersectRect,yawTo,track } from '../core/math.js'
import { fresh,persist } from '../core/save.js'
import { takeoff,LAUNCH_TIME,fly,resetFlight,land,landingSite,planLanding } from './flight.js'

import {saddlePath,board} from './saddle.js'

const names={
  letter:'Read the letter',register:'Open the register',sable:'Mount Sable',lift:'Descend to the crypt',
  records:'Study the ledger',seal:'Examine the seal',tree:'Restore the name',bell:'Listen to the bell',
  tablet:'Read the inscription',portrait:'Examine the portrait',grave:'Read the epitaph',votive:'Read the ferryman’s account'
}
const pages={
  letter:['On the terrace','To the last of our house',letter.join(' '),'E. Orrel'],
  register:['The ancestral hall','The Orrel register','Eight names in the hand of the same clerk. Beneath them a ninth has been scraped away. The paper is almost transparent.','Winter, 1689'],
  records:['In the keeper’s hand','An entry in the margin',testimony.join(' '),recoveredName],
  tree:['The ninth branch',recoveredName,'She gave up her place in the line of succession. Beneath her name are the words carved into the underside of the bell.','Let him choose.'],
  bell:['The bell foundry','The ninth casting','The bronze is cold. When you hold your hand beneath it, the ring begins to tremble.','House Orrel'],
  tablet:['The Drowned Priory','The old rule','At the lifting of the mist, give back the names entrusted to the water.',''],
  portrait:['The long gallery','An unsigned portrait','The restorer has left a single hand untouched. The ring is yours.',''],
  votive:['The water stair','In the ferryman’s hand',ferryman.join(' '),''],
  grave:['In the cloister','A worn epitaph','For the keeper who would not count the years.','']
}
const restoredPages={
  portrait:['The long gallery',recoveredName,'The gold letters follow the cuts in the canvas. On her gloved hand, the ninth piece of the seal catches the light.',''],
  register:['The ancestral hall','The Orrel register','Vesper’s name has returned in a fine brown hand. Lower down, someone has added three words in ink that still shines.','Let him choose.'],
  bell:['The ninth casting','The bell at rest','A drop of water falls into the bronze. For the first time, the ring on your finger is still.','House Orrel']
}
const times={intro:18,mounting:BOARD_TIME,dismounting:ALIGHT_TIME,takeoff:LAUNCH_TIME,settling:2.12,descent:6.1,ascent:6.1,opening:3.45,ritual:11,reunion:RETURN.touchdown,ending:14}
// The freed dragon circles over the head of the lake, hesitates, then returns.
// Keys are normalised time followed by x, altitude and z in world metres.
const circle=[
  [0,-7,22,-686],[.13,-19,39,-625],[.27,-23,61,-570],[.41,2,73,-534],
  [.51,43,67,-543],[.63,54,48,-594],[.74,34,35,-650],[.825,10,25,-695],
  [.886,.8,17,-719],[.954,0,10.2,-731.4],[1,0,9,-733]
]
const cutscenes=new Set(['intro','ritual','reunion','ending'])
const carried=new Set(['perched','takeoff','flying','landing','settling','ending'])
const emptyInput=Object.freeze({x:0,z:0,bank:0,throttle:0,climb:0,run:false,look:0,tilt:0})
const q=new Quaternion(),rot=new Euler()
// Resting tail, in dragon space. The profile includes the width of a
// boot and the slow side-to-side travel of the final joints.
function tailEdge(z,side=0){
  const u=clamp((z-1.7)/6.78)
  const width=.94-.336*smooth(3,6.2,z)+.18*smooth(6.3,7.92,z)
  return 1.2*sin(u*5.4)*u+side*width
}
export class Journey{
  constructor(world,save,audio){
    this.world=world;this.prefs=save.prefs;this.progress=save.progress;this.audio=audio
    this.player=new Vector3();this.dragon=new Vector3();this.localPlayer=new Vector3()
    this.lastSafe=new Vector3();this.startPos=new Vector3();this.endPos=new Vector3()
    this.air=[...world.home.air,...world.priory.air,...world.bridge.air]
    this.time=0;this.mode='title';this.paused=false;this.screen='';this.elapsed=0
    this.message='';this.messageLife=0;this.messageAge=0;this.messageType=''
    this.cameraCut=0;this.cutAt=-10;this.selected=0;this.failures=0;this.focus='';this.page='';this.noSaving=false
    this.dial=[...this.progress.rings];this.ringDepth=this.progress.inserted?1:0
    this._checkpoint('home')
  }
  get story(){return this.progress.stage}
  get unlocked(){return this.story>=STAGES.OPEN}
  get restored(){return this.story>=STAGES.RELEASE}
  get folio(){return (this.restored&&restoredPages[this.page])||pages[this.page]}
  get finished(){return this.story>=STAGES.HOME}
  get mounted(){return carried.has(this.mode)}
  get cinematic(){return cutscenes.has(this.mode)}
  get destination(){return this.destId==='home'?HOME:PRIORY}
  get canLand(){return this.mode==='flying'&&landingSite(this)}
  get transition(){
    if(this.mode==='mounting'&&this.boarding){
      // A longer route round the muzzle adds time to the run only.
      // Keep the foot on the offered elbow for the same number of beats.
      const {duration,extra}=this.boarding
      return clamp((this.elapsed-extra*smooth(0,duration,this.elapsed))/BOARD_TIME)
    }
    return clamp(this.elapsed/(this.mode==='landing'?this.approach.duration:times[this.mode]||1))
  }
  get phase(){return this.mode==='ritual'?this.transition:this.restored?1:0}
  get gateOpen(){return this.mode==='opening'?smooth(.1,.95,this.transition):this.unlocked?1:0}
  get playing(){return this.mode!=='title'&&!this.paused}
  get location(){return this.world[this.site]}
  get pad(){return this.site==='home'?HOME:PRIORY}
  get rings(){return this.progress.rings}
  get titleSave(){return this.progress.intro||this.story>0}
  ground(x,z){
    const t=this.world.terrain
    return max(0,(t.surface||t.height).call(t,x,z))
  }
  sound(name,pos){this.audio.event(name,pos)}
  notice(text,life=3,type='info'){
    this.message=text;this.messageLife=life;this.messageAge=0;this.messageType=type
  }
  save(){
    this.noSaving=!persist(this)
  }
  stage(n){
    if(this.story<n){this.progress.stage=n;this.save()}
  }
  visit(name){
    if(!this.progress.visited.includes(name)){this.progress.visited.push(name);this.save();return true}
    return false
  }
  go(mode){
    this.previous=this.mode;this.mode=mode;this.elapsed=0;this.focus='';this.showOriginal=false
    // Do not immediately invite a player to undo a successful arrival.
    // Interact is still available if they deliberately backtrack in place.
    this.departed=mode==='walk'?({dismounting:'sable',ascent:'lift',descent:'lift',ritual:'tree'})[this.previous]:''
    this.arrivalYaw=this.walkYaw
    this.walk=0;this.run=false;this.running=0;this.jump=0;this.jumpSpeed=0
    this.freeLook=0;this.freeYaw=this.freePitch=0
    this.messageLife=0
  }
  cut(){
    this.cameraCut++;this.cutAt=this.time
  }
  _checkpoint(site){
    this.crouch=0;this.focus='';this.page='';this.replaying=false
    this.site=site;this.indoors=site==='crypt'?1:0
    const pad=this.pad
    this.dragon.set(0,pad.y,pad.dragonZ)
    resetFlight(this)
    this.lastSafe.copy(this.dragon)
    this.yaw=pad.yaw
    this.player.set(-8.35,220,604.5)
    if(site==='priory')this.player.set(-4.8,9,-738.5)
    if(site==='crypt')this.player.set(0,-55,-765)
    this.walkYaw=0;this.walkPitch=site==='home'?-.01:-.13
    this.actorYaw=this.walkYaw=site==='home'?-2.12:0
    this.cameraMode=0;this.firstPerson=false
    this.destId=site==='home'?'priory':'home'
    this.mount=0;this.stride=0;this.gait=0;this.summon=0;this.guideTime=0
    this.walk=0;this.run=false;this.running=0;this.jump=0;this.jumpSpeed=0;this.freeLook=0;this.freeYaw=this.freePitch=0
    this.liftStart=0;this.approach=null;this.seatSide=-1;this.grace=0;this.landingFlight=0
    this.hintTime=0;this.interactCooldown=0;this.gong=0;this.beacon=false
    this.dial=[...this.progress.rings];this.ringDepth=this.progress.inserted?1:0
  }
  enter(skip=false){
    this.audio.start()
    const resume=this.titleSave
    this._checkpoint(resume?this.progress.site:'home')
    if(skip||resume){this.cut();this.arrive()}
    else {this.go('intro');this.sound('bell',this.world.home.points.crown)}
  }
  arrive(){
    this.go('walk')
    this.progress.intro=true;this.save()
    this.hintTime=9
    // Saving the pad precedes the post-landing scene. Re-enter it if the
    // window was closed during touchdown or the return sequence.
    if(this.site==='priory'&&this.story===4){this.beginReunion();return}
    if(this.site==='home'&&this.story===5){
      this.mount=1;this.player.copy(this.dragon)
      this.go('ending');this.sound('ending',this.world.home.points.crown);return
    }
    if(this.site==='home'&&!this.story)this.notice('Rookglass',4,'location')
    else this.notice(PLACES[this.site].name,3.4,'location')
  }
  restart(){
    this.progress=fresh();this.save();this.unpause();this.enter()
  }
  recover(){
    this.unpause();this._checkpoint(this.progress.site);this.cut()
    this.arrive()
  }
  pause(screen='pause'){
    if(this.mode==='title'&&screen==='pause')return
    this.paused=true;this.screen=screen;this.audio.pause(true)
  }
  unpause(){
    this.paused=false;this.screen='';this.audio.pause(false)
  }
  replay(){
    this.unpause();this._checkpoint('home');this.replaying=true
    this.go('intro');this.sound('bell',this.world.home.points.crown)
  }
  skip(){
    if(!this.cinematic)return false
    if(this.mode==='intro'&&(this.transition<.955||this.replaying))this.cut()
    if(this.mode==='intro'){
      if(this.replaying){this.replaying=false;this._checkpoint(this.progress.site)}
      this.arrive()
    }else if(this.mode==='ritual')this.finishRitual()
    else if(this.mode==='reunion')this.finishReunion()
    else if(this.mode==='ending')this.finishEnding()
    return true
  }
  escape(){
    if(this.paused){if(this.screen==='pause'||this.mode==='title')this.unpause();else this.screen='pause';return}
    if(this.mode==='reading'||this.mode==='puzzle'){this.close();return}
    if(this.mode==='landing'&&this.transition<.65){this.cancelLanding();return}
    if(this.mode==='title')return
    this.pause()
  }
  close(){
    this.page='';this.go('walk');this.interactCooldown=.25;this.save()
  }
  fits(x,z,skipProps=false){
    const loc=this.location
    if(!loc.bounds.some(b=>within(x,z,b)))return false
    if(!skipProps&&loc.solids.some(b=>within(x,z,b,.32)))return false
    if(this.site==='crypt'){
      if(!this.unlocked&&z<-797.08)return false
    }else{
      const dz=z-this.dragon.z
      if(abs(x)<2.31&&abs(dz)<2.8)return false
      const face=this.site==='home'?1:-1,local=dz*face
      if(local<0&&abs(x)<.89&&local>-5.2)return false
      // The resting tail curls to Sable's left, then tapers to a paddle.
      // Match its resting centre line on both pads, including the slow sway.
      if(local>=2.8&&local<8.99){
        if(x*face>tailEdge(local,-1)&&x*face<tailEdge(local,1))return false
      }
    }
    return true
  }
  // Project the shoulder ray into the walk mesh. The physical obstruction
  // test also applies to interactions selected by proximity at the edge of view.
  reachable(x,z,allow=.94){
    const p=this.player,d=hypot(x-p.x,z-p.z)
    if(d<.01)return true
    for(const b of this.location.solids){
      const t=intersectRect(p.x,p.z,x,z,b)
      if(t<(1-allow/d)&&!within(x,z,b,.02))return false
    }
    return !(this.site==='crypt'&&!this.unlocked&&z<-798.25)
  }
  target(){
    let score=Infinity,best=''
    const p=this.player,loc=this.location
    for(const [id,v] of Object.entries(loc.points)){
      if(!names[id]||!v||!Number.isFinite(v[0]))continue
      if(id==='seal'&&this.unlocked)continue
      if(id==='votive'&&p.y>2)continue
      const dx=v[0]-p.x,dz=v[2]-p.z,d=hypot(dx,dz)
      const lift=id==='lift',range=lift?3.3:id==='tree'?4.7:id==='seal'?4.1:id==='bell'?2.7:3.18
      if(d>range||!this.reachable(v[0],v[2]))continue
      const facing=(-sin(this.walkYaw)*dx-cos(this.walkYaw)*dz)/max(.01,d)
      if(facing<-.36&&d>1.6&&!lift)continue
      const s=d+(1-facing)*.67-(id==='tree'?.5:0)
      if(s<score){best=id;score=s}
    }
    if(this.site!=='crypt'){
      const dx=abs(p.x),dz=abs(p.z-this.dragon.z)
      if(dx<4.85&&dz<5.6&&hypot(max(dx-2,0),max(dz-2.8,0))<3.3&&score>1.9&&this.reachable(0,this.dragon.z))best='sable'
    }
    return best
  }
  get prompt(){
    if(!this.focus||this.focus===this.departed)return ''
    return this.verb
  }
  get verb(){
    if(this.focus==='lift'&&this.site==='crypt')return 'Ascend to the priory'
    if(this.focus==='tree'&&this.restored)return 'Read the ninth branch'
    return names[this.focus]||''
  }
  move(dt,i){
    const {player:p}=this
    this.walkYaw+=i.look*dt*2.03
    this.walkPitch=clamp(this.walkPitch+i.tilt*dt*1.35,-.92,1.12)
    const a=this.walkYaw,x=i.x,z=i.z,len=hypot(x,z)
    const stair=this.site==='priory'?smooth(21.7,24.555,p.x):0
    const grade=stair?this.location.gradient?.(p.x,p.z)??0:0
    const rate=this.site==='crypt'?3.05:mix(3.58,1.676,stair)-.681*grade
    this.run=i.run&&len>0
    this.running=damp(this.running,this.run?1:0,this.run?17:9,dt)
    const speed=rate*(this.run?1.93-.391*stair+.47*grade:1)
    const dx=(x*cos(a)-z*sin(a))/max(1,len),dz=(-z*cos(a)-x*sin(a))/max(1,len)
    this.jumpSpeed-=dt*13.2;this.jump+=this.jumpSpeed*dt
    if(this.jump<0){this.jump=0;this.jumpSpeed=0}
    const px=p.x,pz=p.z
    if(this.fits(px+dx*dt*speed,pz))p.x+=dx*dt*speed
    if(this.fits(p.x,pz+dz*dt*speed))p.z+=dz*dt*speed
    else if(this.site!=='crypt'&&abs(dz)>.08){
      // Axis-separated movement alone can catch on the taper. Slide the
      // requested step along the contour without moving through the tail.
      const face=-this.pad.dir,z0=(pz-this.dragon.z)*face
      const z1=z0+dz*dt*speed*face
      if(z0>=2.8&&z1>=2.8&&z0<8.99&&z1<8.99){
        const side=Math.sign(px*face-tailEdge(z0))
        const m=(tailEdge(z1,side)-tailEdge(z0,side))/(z1-z0)
        const slide=(dz+dx*m)/(1+m*m)*speed*dt
        if(slide*dz>0){
          const z2=z0+face*slide
          const x2=face*(tailEdge(z2,side)+side*.00015)
          if(hypot(x2-px,slide)<dt*speed*1.012&&this.fits(x2,pz+slide)){
            p.x=x2;p.z=pz+slide
          }
        }
      }
    }
    p.y=(this.location.heightAt?.(p.x,p.z)??PLACES[this.site].y)+this.jump
    const step=hypot(p.x-px,p.z-pz)
    this.walk=damp(this.walk,clamp(step/(rate*dt)),14,dt)
    this.gait+=step/mix(this.run?2.97:1.94,1.28-(this.run?0:.64*grade),stair)
    if(step>0)this.actorYaw=angular(this.actorYaw,atan2(-dx,-dz),13,dt)
    this.focus=this.jump<.14?this.target():''
    if(this.departed&&(this.focus!==this.departed||Math.abs(angle(this.walkYaw-this.arrivalYaw))>.69||this.elapsed>5||this.summon>0))this.departed=''
    if(stair&&p.y<3.94&&this.visit('chapel'))this.notice('The water stair',3.4,'location')
    if(this.site==='home'&&p.z>646&&this.visit('hall'))this.notice('The long gallery',3.4,'location')
  }
  interact(){
    if(this.paused||this.interactCooldown>0)return
    if(this.mode==='puzzle'){this.confirmPuzzle();return}
    if(this.mode==='reading'){this.close();return}
    if(this.mode==='perched'){this.dismount();return}
    if(this.mode!=='walk')return
    this.focus=this.target()
    const id=this.focus
    if(id==='sable'){this.beginMount();return}
    if(id==='lift'){
      this.startPos.copy(this.player);this.go(this.site==='crypt'?'ascent':'descent')
      this.sound('lift',this.player);return
    }
    if(id==='seal'&&!this.unlocked){
      this.go('puzzle');this.sound('select',this.location.points.seal)
      this.failureHint='';this.selected=0;this.interactCooldown=.38;return
    }
    if(id==='tree'&&!this.restored&&this.unlocked){
      this.go('ritual');this.sound('release',this.location.points.tree);return
    }
    if(id&&pages[id]){
      if(!this.progress.read.includes(id)){this.progress.read.push(id);this.save()}
      this.go('reading');this.page=id;this.sound('page',this.player);this.interactCooldown=.22
    }else this.guide()
  }
  chooseRing(r){
    if(this.mode!=='puzzle')return
    this.selected=(r+3)%3;this.sound('select')
  }
  turnRing(steps){
    if(this.mode!=='puzzle'||!steps)return
    if(!this.progress.inserted){this.failureHint='Set your signet into the centre first.';return}
    this.rings[this.selected]=(this.rings[this.selected]+steps+90)%9
    this.failureHint='';this.sound('turn',this.location.points.seal);this.save()
  }
  confirmPuzzle(){
    if(this.interactCooldown>0)return
    this.interactCooldown=.22
    if(!this.progress.inserted){
      this.progress.inserted=true;this.sound('select');this.failureHint='';this.save();return
    }
    if(this.rings.some(n=>n!==0)){
      this.failures++
      this.failureHint=this.failures<2?'The catches hold. Look for three breaks in the brass.':'Bring every opening to the mark at the top.'
      this.sound('wrong',this.location.points.seal);return
    }
    this.go('opening');this.sound('seal',this.location.points.seal);this.stage(3)
  }
  jumpOrLaunch(){
    if(this.mode==='walk'&&this.jump===0)this.jumpSpeed=4.55
    else if(this.mode==='perched'){
      this.go('takeoff');this.sound('takeoff',this.dragon)
      this.firstPerson=false;this.flyCam=this.cameraMode
    }
  }
  callOrLand(){
    if(this.mode==='walk'){
      if(this.site==='crypt'){this.notice('The stone keeps the call inside.');return}
      if(this.summon>0)return
      this.summon=4.5;this.sound('call',this.dragon)
      this.walkYaw=yawTo(this.player,0,this.dragon.z);this.walkPitch=.08
      this.notice('Sable',2.8,'location')
    }
    if(this.mode==='landing'){this.cancelLanding();return}
    if(this.mode!=='flying')return
    const site=landingSite(this)
    if(!site){
      this.guideTime=12;this.notice('Approach the terrace from the valley.  G  follows the river.',3.8);return
    }
    this.guided=false;this.approach=planLanding(this,site)
    this.go('landing')
  }
  cancelLanding(){
    if(this.transition>.65){this.notice('Touching down',1);return}
    this.go('flying');this.throttle=max(24,this.speed)
    this.vy=max(this.vy,4);this.pitch=max(.1,this.pitch);this.guided=false
    this.notice('Approach cancelled',2.1)
  }
  beginMount(){
    this.go('mounting');this.startPos.copy(this.player)
    this.seatSide=Math.sign(this.player.x)||-1
    this.endPos.set(this.seatSide*2.54,this.pad.y,this.dragon.z+.33*this.pad.dir)
    this.boarding=saddlePath(this)
    this.sound('mount',this.dragon);this.firstPerson=false
  }
  dismount(){
    this.go('dismounting');this.sound('dismount',this.dragon)
    this.player.set(this.seatSide*2.85,this.pad.y,this.dragon.z+.28)
    const destination=this.site==='home'?this.world.home.points.register:this.world.priory.points.lift
    this.actorYaw=this.walkYaw=yawTo(this.player,destination[0],destination[2])
    this.walkPitch=-.125;this.cameraMode=0
  }
  setSite(id){
    this.site=this.progress.site=id;this.visit(id)
    if(id==='priory')this.stage(1)
    if(id==='crypt')this.stage(2)
    this.save()
  }
  finishRitual(){
    this.cut();this.stage(4);this.go('walk');this.notice('Vesper Orrel',4.5,'location');this.guideTime=12
  }
  beginReunion(){
    this.go('reunion');this.player.set(0,9,-761);this.actorYaw=this.walkYaw=PI
    this.dragon.set(...circle[0].slice(1));this.yaw=PI-.17;this.flight=1
    this.sound('return',this.player)
  }
  finishReunion(){
    if(this.elapsed<RETURN.finish)this.cut()
    this.stage(5);this.go('walk');resetFlight(this)
    this.dragon.set(0,9,PRIORY.dragonZ);this.yaw=PI
    this.player.set(RETURN.x,PRIORY.y,RETURN.z)
    this.actorYaw=yawTo(this.player,-1.73,-729.3)
    this.walkYaw=yawTo(this.player,-.68,-732.42);this.walkPitch=.014
    this.notice('He came back.',4.5,'line')
  }
  finishEnding(){
    this.cut();this.stage(6);this.go('perched');this.notice('The valley is yours to explore.',5,'line')
  }
  guide(){
    this.guideTime=this.guideTime>1?0:14
  }
  get onStair(){
    return this.site==='priory'&&this.mode==='walk'&&this.player.x>22.64
  }
  get objective(){
    if(this.onStair)return 'Back to the cloister'
    if(this.mode==='flying'||this.mode==='landing'||this.mounted)return this.destination.name
    if(this.site==='home')return 'Sable'
    if(this.site==='priory')return this.restored?'Sable':'The iron lift'
    return this.restored?'The iron lift':this.unlocked?'The family tree':'The brass seal'
  }
  get waypoint(){
    if(this.mode==='flying'||this.mode==='landing'||this.mounted){
      const s=this.destination;return [0,s.y+6,s.dragonZ]
    }
    if(this.onStair)return this.location.returnMark(this.player)
    if(this.site==='home'||(this.site==='priory'&&this.restored))return [0,this.pad.y+3,this.pad.dragonZ]
    const p=this.location.points
    return this.site==='priory'||this.restored?p.lift:this.unlocked?p.tree:p.seal
  }
  toggleGuideFlight(){
    if(this.mode!=='flying')return
    this.guided=!this.guided;this.rejoin=null;this.glide=false;this.mousePitch=this.mouseTurn=0
    if(this.guided){this.guideTime=9;this.notice('Following the river  ·  Steer to take over',3.4)}
    else this.notice('Free flight',2)
  }
  look(dx,dy,free=false){
    if(this.paused)return
    const sens=this.prefs.sensitivity*.0031
    dx*=-sens;dy*=(this.prefs.invert?1:-1)*sens
    if(this.mode==='walk'){
      this.walkYaw+=dx;this.walkPitch=clamp(this.walkPitch+dy,-.96,1.15)
    }else if(this.mode==='flying'&&!free){
      this.mouseTurn=clamp(this.mouseTurn+dx*2.35,-1,1)
      this.mousePitch=clamp(this.mousePitch+dy*1.75,-1,.74)
      if(abs(dx)+abs(dy)>.017)this.guided=false
    }else if(['flying','perched','settling','landing'].includes(this.mode)){
      this.freeYaw+=dx;this.freePitch=clamp(this.freePitch+dy,-.95,.62);this.freeLook=1.5
    }
  }
  finishLift(down){
    this.indoors=down?1:0
    this.setSite(down?'crypt':'priory')
    this.player.set(0,down?-55:9,-761);this.actorYaw=this.walkYaw=down?0:PI;this.walkPitch=-.14
    this.go('walk');this.guideTime=6;this.interactCooldown=.55
    if(!down&&this.story===4)this.beginReunion()
    else this.notice(PLACES[this.site].name,3.6,'location')
  }
  step(dt,input=emptyInput){
    if(this.paused)return
    this.time+=dt;this.elapsed+=dt
    this.messageAge+=dt;this.messageLife=max(0,this.messageLife-dt)
    this.interactCooldown=max(0,this.interactCooldown-dt)
    this.summon=max(0,this.summon-dt);this.guideTime=max(0,this.guideTime-dt);this.hintTime=max(0,this.hintTime-dt)
    this.freeLook=max(0,this.freeLook-dt)
    if(this.freeLook<=0){
      this.freeYaw=angular(angle(this.freeYaw),0,3,dt);this.freePitch=damp(this.freePitch,0,3,dt)
    }
    if(this.mode==='title')return
    this.progress.elapsed+=dt
    const t=this.elapsed,u=this.transition,prev=t-dt
    switch(this.mode){
    case 'intro':
      if(prev<1.83&&t>=1.83)this.sound('thunder')
      if(u>=1)this.skip()
      break
    case 'walk':this.move(dt,input);break
    case 'mounting':{
      board(this,dt,u)
      if(u>=1){this.go('perched');this.mount=1;this.crouch=0;this.cameraMode=0}
      break
    }
    case 'dismounting':
      this.mount=1-smooth(.229,.793,u);this.crouch=smooth(0,.32,u)*(1-smooth(.67,1,u))
      if(u>=1){this.mount=0;this.go('walk');this.guideTime=7;this.interactCooldown=.4}
      break
    case 'takeoff':
      takeoff(this,t)
      if(u>=1){this.go('flying');this.lastSafe.copy(this.dragon);this.hintTime=10;this.guideTime=9}
      break
    case 'flying':
      fly(this,dt,input)
      if(abs(this.dragon.z)<14&&abs(this.dragon.x)<58&&this.dragon.y<92&&this.visit('bridge'))this.notice('The Widow’s Span',3.8,'location')
      if(this.dragon.y>515)this.visit('peaks')
      if(this.dragon.y<16)this.visit('lake')
      break
    case 'landing':
      if(land(this,dt)){
        this.setSite(this.approach.site.id);this.destId=this.site==='home'?'priory':'home'
        this.landingFlight=this.flight;this.sound('land',this.dragon);this.go('settling')
      }break
    case 'settling':
      this.flight=this.landingFlight*(1-smooth(.09,.95,u));this.flap=.14*(1-u)
      this.crouch=.85*(smooth(0,.16,u)-smooth(.16,.81,u));this.brake=0
      if(u>=1){
        resetFlight(this);this.cameraMode=0
        if(this.site==='home'&&this.story===5){this.go('ending');this.sound('ending',this.world.home.points.crown)}
        else {this.go('perched');this.notice(this.pad.name,3.2,'location')}
      }break
    case 'descent':case 'ascent':{
      const down=this.mode==='descent'
      const enter=smooth(0,.19,u)
      this.indoors=down?smooth(.2,.89,u):1-smooth(.2,.89,u)
      this.player.set(mix(this.startPos.x,0,enter),9-64*this.indoors,mix(this.startPos.z,-761,enter))
      this.actorYaw=angular(this.actorYaw,down?0:PI,5,dt);this.walk=sin(PI*enter)
      if(u>=1)this.finishLift(down)
      break
    }
    case 'puzzle':
      for(let n=0;n<3;n++){
        const diff=angle((this.rings[n]-this.dial[n])*TAU/9)
        this.dial[n]+=diff*(1-Math.exp(-dt*17))*9/TAU
      }
      this.ringDepth=damp(this.ringDepth,this.progress.inserted?1:0,6,dt)
      break
    case 'opening':
      this.dial.fill(0);this.ringDepth=1
      if(u>=1){this.go('walk');this.guideTime=9;this.notice('Beyond the seal',3.6,'location')}
      break
    case 'ritual':if(u>=1)this.finishRitual();break
    case 'reunion':{
      const x=track(circle,u,1),y=track(circle,u,2),z=track(circle,u,3)
      const dx=this.dragon.x-x,dz=this.dragon.z-z
      const flare=smooth(.805,.983,u),course=atan2(dx,dz)
      const align=smooth(.785,.867,u)
      this.yaw=angular(this.yaw,course+angle(-course)*align+PI*flare,8+flare*15,dt)
      this.pitch=angular(this.pitch,clamp(atan2(y-this.dragon.y,hypot(dx,dz)),-.36,.35)*(1-flare)+.24*sin(PI*flare),5,dt)
      this.speed=hypot(dx,dz,y-this.dragon.y)/dt
      this.dragon.set(x,y,z)
      this.bank=.53*(smooth(.06,.31,u)-smooth(.60,.83,u))+.27*sin(PI*flare)
      this.brake=smooth(.72,.89,u)*(1-smooth(.95,1,u))
      this.flight=1-smooth(.934,1,u);this.flap=.45+this.brake*.55;this.beat=(this.beat+dt*.79)%1
      // Walk through the centre of the ruined gate, then arc west before
      // the dragon returns. Integrate a constant-speed walk with eased ends.
      const q=clamp((u-.005)/.867),ramp=.091
      const pace=(q<ramp?q*q/(2*ramp):q>1-ramp?1-ramp-(1-q)**2/(2*ramp):q-ramp*.5)/(1-ramp)
      const px=this.player.x,pz=this.player.z
      this.player.set(RETURN.x*smooth(.235,.696,pace),PRIORY.y,mix(-761,RETURN.z,pace))
      const stride=hypot(px-this.player.x,pz-this.player.z)
      this.walk=clamp(stride/(dt*3.58));this.gait+=stride/1.94
      const stepYaw=atan2(px-this.player.x,pz-this.player.z)
      const follow=yawTo(this.player,x,z)
      const turn=follow+angle(yawTo(this.player,-1.73,-729.3)-follow)*smooth(.951,1,u)
      this.actorYaw=angular(this.actorYaw,pace<.986?stepYaw:turn,6,dt)
      this.walkYaw=yawTo(this.player,-.68,-732.42);this.walkPitch=.014
      if(prev<11.48&&t>=11.48)this.sound('land',this.dragon)
      if(t>=RETURN.finish)this.finishReunion();break
    }
    case 'ending':if(u>=1)this.finishEnding();break
    }
    if(this.mounted)this.player.copy(this.dragon)
    this.localPlayer.copy(this.player).sub(this.dragon).applyQuaternion(q.setFromEuler(rot.set(this.pitch,this.yaw,this.bank,'YXZ')).invert())
  }
}
