import {test} from 'node:test'
import assert from 'node:assert/strict'
import {adaptiveQuality,AUTO_PIXELS,basePixels,renderSizes} from '../src/rendering/adaptive.js'

function device(){
  Object.assign(globalThis,{innerWidth:1440,innerHeight:900,devicePixelRatio:2})
  const ctx={
    quality:'high',resolution:.91,maxScale:.91,lightClouds:false,changes:0,dimensions:{x:1674,y:1046},
    weatherBudget(lean){this.lightClouds=lean},
    preset(name,scale){this.quality=name;this.maxScale=1;this.size(0,0,scale)},
    size(_,__,scale){this.changes++;this.resolution=scale}
  }
  const sample=adaptiveQuality()
  const count=(n,mean,p90,allowed=true,auto=true)=>{
    while(n-->0)sample(ctx,auto,mean,p90,allowed)
  }
  return {ctx,count}
}
test('One slow measurement lowers weather cost without changing the canvas or the lens',()=>{
  const {ctx,count}=device()
  count(1,24,33);count(1,17,17)
  assert.equal(ctx.lightClouds,true)
  assert.equal(ctx.changes,0)
  count(6,22,33,false)
  assert.equal(ctx.changes,0)
  count(1,22,33)
  assert.equal(ctx.changes,1)
  assert.ok(ctx.resolution<.91)
})
test('Persistent load lowers quality with a floor, then restores detail gradually',()=>{
  const {ctx,count}=device()
  count(1,24,33)
  count(2,24,33)
  count(2,24,33)
  const previous=ctx.resolution
  Object.assign(ctx.dimensions,{x:1556,y:972})
  count(2,25,40)
  assert.equal(ctx.quality,'balanced')
  const balancedArea=1440*900*1.12**2
  assert.ok(ctx.resolution**2*balancedArea<=1556*972+1)
  assert.ok(previous<.785)
  count(50,45,50,false)
  assert.equal(ctx.resolution,.67)
  count(12,16.7,17)
  assert.equal(ctx.resolution,.67)
  count(1,16.7,17)
  assert.ok(ctx.resolution>.67)
  count(120,16.7,17)
  assert.equal(ctx.resolution,1)
})
test('A manual preset is never changed, even during a severe stall',()=>{
  const {ctx,count}=device()
  count(20,55,73,true,false)
  assert.equal(ctx.changes,0)
  count(1,46,51,false)
  assert.equal(ctx.quality,'balanced')
  assert.equal(ctx.changes,1)
})


test('Automatic recovers ray depth first and caps recovery at its starting area',()=>{
  const {ctx,count}=device()
  count(1,33,47,false)
  assert.equal(ctx.changes,0)
  assert.equal(ctx.lightClouds,true)
  count(4,16.7,17)
  assert.equal(ctx.lightClouds,false)
  count(3,23,34)
  assert.equal(ctx.changes,1)
  assert.ok(ctx.resolution<ctx.maxScale)
  count(60,16.7,17)
  assert.equal(ctx.resolution,.91)
  assert.equal(ctx.quality,'high')
})
test('High-density and ordinary displays retain separate limits',()=>{
  const high=basePixels(true,1440,900,2)
  const balanced=basePixels(false,1440,900,2)
  assert.equal(high,2120000)
  assert.ok(balanced<AUTO_PIXELS&&AUTO_PIXELS<high)
  assert.equal(basePixels(true,1600,900,1),1440000)
  assert.equal(basePixels(false,3840,2160,2),1960000)
  assert.equal(basePixels(true,3840,2160,2),high)
})

test('Automatic only resizes the HDR image when the GPU comes under pressure',()=>{
  for(const [w,h,dpr] of [[1440,900,2],[3840,2160,2],[1600,900,1],[681,977,1.5],[1281,719,1],[1536,864,1.25],[1,1,1]]){
    const start=renderSizes(true,true,w,h,dpr)
    assert.equal(start.x,start.displayX)
    assert.equal(start.y,start.displayY)
    assert.ok(start.displayX*start.displayY<=AUTO_PIXELS)
    for(const high of [true,false]){
      for(const request of [1,.91,.846,.781,.67]){
        const {x,y,displayX,displayY,limit,scale}=renderSizes(high,true,w,h,dpr,request)
        assert.deepEqual([displayX,displayY],[start.x,start.y])
        assert.ok(x<=displayX&&y<=displayY&&scale<=limit&&scale<=request)
        assert.ok(x>0&&y>0&&x%2===0&&y%2===0)
      }
      const fixed=renderSizes(high,false,w,h,dpr)
      assert.deepEqual([fixed.x,fixed.y],[fixed.displayX,fixed.displayY])
      assert.equal(fixed.scale,1)
    }
  }
  const normal=renderSizes(true,true,1440,900,2)
  const reduced=renderSizes(true,true,1440,900,2,.781)
  assert.deepEqual([normal.x,normal.y],[1678,1048])
  assert.ok(reduced.x<normal.x&&reduced.y<normal.y)
})
