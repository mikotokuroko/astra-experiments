export const HOME = Object.freeze({id:'home', name:'Rookglass', x:0, y:220, z:620, dragonZ:613, yaw:0, dir:-1})
export const PRIORY = Object.freeze({id:'priory', name:'The Drowned Priory', x:0, y:9, z:-740, dragonZ:-733, yaw:Math.PI, dir:1})
export const CRYPT = Object.freeze({id:'crypt', name:'The Sepulchre', x:0, y:-55, z:-761})
export const PLACES = {home:HOME,priory:PRIORY,crypt:CRYPT}
// Sable touches down before the last line lands. The last seconds are a
// quiet exchange on the same court, already in the walking position.
export const RETURN = Object.freeze({touchdown:12, finish:13.885, x:-4.49, z:-726.85})
export const BOARD_TIME = 2.95
export const ALIGHT_TIME = 2.36
export const WORLD_RADIUS = 1550
export const TICK = 1/120
export const STAGES = {ARRIVAL:0,PRIORY:1,CRYPT:2,OPEN:3,RELEASE:4,REUNION:5,HOME:6}
export const SETTINGS = Object.freeze({
  quality:'auto', master:.72, music:.76, effects:.85, sensitivity:1, invert:false,
  reduced:false, muted:false, hints:true, hud:true, steering:'drag', captions:true
})
