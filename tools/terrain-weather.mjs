import { savePNG } from './terrain/png.mjs'
import { randomSource, mix } from '../src/world/terrain/geography.js'

function makeWeatherMap() {
  const side=256, data=new Uint8Array(side*side*4)
  const r=randomSource(1287851)
  // Independent, seamlessly wrapped noise fields for ripples, wind shadows,
  // frost and spray. They are shared between the water and landscape.
  for(let c=0;c<4;c++){
    const pixels=new Float32Array(side*side)
    let weight=1,total=0
    for(let scale=4;scale<=256;scale*=2) {
      const table=Float32Array.from({length:scale*scale},r)
      const get=(x,y)=>table[(x%scale)+(y%scale)*scale]
      for(let z=0;z<side;z++){
        const y=z*scale/side,j=y|0,b=y-j,v=b*b*(3-2*b)
        for(let x=0;x<side;x++) {
          const X=x*scale/side,i=X|0,a=X-i,u=a*a*(3-2*a)
          pixels[x+side*z]+=weight*mix(mix(get(i,j),get(i+1,j),u),mix(get(i,j+1),get(i+1,j+1),u),v)
        }
      }
      total+=weight
      weight*=.67+c*.095
    }
    for(let i=0;i<pixels.length;i++)data[i*4+c]=Math.min(255,Math.max(0,Math.round(128+(pixels[i]/total-.5)*329)))
  }
  savePNG('public/assets/textures/terrain/squalls.png',side,side,data)
}
makeWeatherMap()
