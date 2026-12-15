// Pixel budgets at native aspect. Automatic starts below the measured
// high-density limit so it need not allocate larger surfaces after the
// opening. Manual presets are fixed, even when frame time is high.
export const HIGH_PIXELS=2120000
export const BALANCED_PIXELS=1960000
export const AUTO_PIXELS=1760000

export function basePixels(high,width,height,dpr){
  return Math.min(high?HIGH_PIXELS:BALANCED_PIXELS,
    width*height*Math.min(high?1.58:1.12,dpr||1)**2)
}

// On a busy GPU, changing the browser drawing buffer waits for work already
// queued to present. Keep the display at the initial Automatic budget and
// vary only the scene and depth targets read by the final colour pass.
export function renderSizes(high,automatic,width,height,dpr,requested=1){
  const pixels=basePixels(high,width,height,dpr)
  const budget=automatic?Math.min(AUTO_PIXELS,basePixels(true,width,height,dpr)):pixels
  const limit=Math.min(1,Math.sqrt(budget/pixels))
  const scale=Math.min(limit,requested)
  const ratio=Math.sqrt(Math.min(budget,pixels*scale**2)/(width*height))
  const display=automatic?Math.sqrt(budget/(width*height)):ratio
  const even=v=>Math.max(2,Math.floor(v*.5)*2)
  return {x:even(width*ratio),y:even(height*ratio),
    displayX:even(width*display),displayY:even(height*display),scale,limit}
}

export function adaptiveQuality(){
  let pressure=0,spare=0,last=null
  return function sample(ctx,auto,mean,p90,canResize){
    const signature=ctx.quality+' '+ctx.resolution
    if(signature!==last||!auto)pressure=spare=0
    last=signature
    if(!auto)return
    const slow=mean>20.7||p90>38
    const severe=mean>29
    const urgent=mean>40
    pressure=slow?pressure+1:0
    spare=p90<18.65&&mean<17.45?spare+1:0
    if(!canResize&&!severe)return
    // A single expensive bank of cloud doesn't justify recreating the
    // shadows, depth attachment and three intermediate textures.
    if(slow&&!ctx.lightClouds&&!urgent){
      ctx.weatherBudget(true)
      pressure=severe?1:0
      return
    }
    const high=ctx.quality==='high',scale=ctx.resolution
    if(urgent||pressure>=2){
      pressure=0
      if(high&&(scale<=.785||mean>31)){
        const limit=basePixels(false,innerWidth,innerHeight,devicePixelRatio)
        const previousArea=ctx.dimensions.x*ctx.dimensions.y
        ctx.preset('balanced',Math.max(.67,Math.min(1,Math.sqrt(previousArea/limit))))
      }else if(scale>.671){
        ctx.size(innerWidth,innerHeight,Math.max(.67,scale-(mean>25?.11:.065)))
      }
    }else if(spare>=4&&ctx.lightClouds){
      ctx.weatherBudget(false)
      spare=0
    }else if(spare>=9&&scale<ctx.maxScale-.001){
      ctx.size(innerWidth,innerHeight,Math.min(ctx.maxScale,scale+.055))
      spare=0
    }
  }
}
