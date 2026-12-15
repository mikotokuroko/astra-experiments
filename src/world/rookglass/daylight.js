import {ShaderChunk} from 'three'

// The western arch casts across the landing circle. Estimate how far the
// nearest obscuring edge is above each stone, widening the filter for the
// high arch while keeping Sable's claws and a chain's shadow sharp.
// The shadow camera is orthographic, so depth differences scale linearly.
const penumbra=`
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform vec2 rkShadowSize;
  float rkDaylight(sampler2D depths,vec2 resolution,float strength,float bias,float radius,vec4 coord) {
    vec3 suv=coord.xyz/coord.w;
    if(rkReach<.03||rkNormal.y<.94)
      return getShadow(depths,resolution,strength,bias,radius,coord);
    if(min(suv.x,suv.y)<.0||max(suv.x,suv.y)>1.||suv.z>1.)return 1.;
    float units=rkShadowSize.x;
    float depthRange=rkShadowSize.y;
    float stepSize=units/resolution.x;
    // Tilt the receiver plane to keep the low sun from producing acne.
    // The directional shadow camera is level in x. Its up vector makes
    // a fixed angle with the normal of the horizontal landing stones.
    vec2 grad=vec2(0.,.875/.48);
    vec2 probe=vec2(.29,.15);
    mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
    float obstruction=0.;
    float hits=0.;
    for(int i=0;i<8;i++){
      vec2 off=probe*(.03+.316*float(i));
      float depth=unpackRGBAToDepth(texture2D(depths,suv.xy+off/units));
      float block=(suv.z-depth)*depthRange+dot(off,grad);
      float present=smoothstep(.4,.87,block);
      obstruction+=min(46.,block)*present;
      hits+=present;
      probe=turn*probe;
    }
    if(hits<.01)return getShadow(depths,resolution,strength,bias,radius,coord);
    float spread=clamp(.0205*obstruction/max(hits,.05),stepSize*1.22,.81);
    float angle=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec2 axis=vec2(cos(angle),sin(angle));
    float shade=0.;
    for (int i=0;i<18;i++){
      vec2 off=axis*(sqrt((float(i)+.5)/18.)*spread);
      float z=suv.z+bias+dot(off,grad)/depthRange;
      shade+=texture2DCompare(depths,suv.xy+off/units,z);
      axis=turn*axis;
    }
    return mix(1.,shade/18.,strength);
  }
#endif
`
const lights=ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap','rkDaylight( directionalShadowMap')
export function diffuseDaylight(source){
  return source
    .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n'+penumbra)
    .replace('#include <lights_fragment_begin>',lights)
}
