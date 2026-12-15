// Integrate neighbouring rays at atmosphere resolution. Each receives its
// own blue-noise depth offset. Depth rejection keeps wisps behind the crown
// and prevents an approaching wing from borrowing light from the horizon.
varying vec2 vUv;
uniform sampler2D depthBuffer,atmosphere;
uniform vec2 airSize,clipRange;
float jointDepth(vec2 p){
    float z=texture2D(depthBuffer,p).x;
    return clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x));
}
void main(){
    float d=jointDepth(vUv);
    vec4 primary=texture2D(atmosphere,vUv);
    if(d<12.){
        gl_FragColor=primary;
        return;
    }
    float scale=max(3.,d*.087);
    vec4 result=primary;
    float sum=1.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        if(i==0&&j==0)continue;
        vec2 k=vec2(float(i),float(j));
        vec2 uv=vUv+k/airSize;
        float dz=(jointDepth(uv)-d)/scale;
        float w=(i==0||j==0?.63:.38)/(1.+dz*dz);
        sum+=w;
        result+=texture2D(atmosphere,uv)*w;
    }
    gl_FragColor=result/sum;
}

