varying vec2 vUv;
uniform sampler2D scenePlate,depthBuffer,weatherBuffer,sampleMask,holdFrame;
uniform float holdWeight;
uniform vec2 rect,airSize,clipRange;
uniform float indoors, clockTime, flash, ambientOcclusion, grain, eye, rolloff, fogMix;
uniform int mapMode;
uniform vec3 lightSpot;
float linearDepth(vec2 uv){
    float z=texture2D(depthBuffer,uv).x;
    return clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x));
}
float luma(vec3 c){return dot(c,vec3(.25,.61,.14));}
float rand(vec2 p){return texture2D(sampleMask,p/128.).r;}
// Reconstruct half-resolution atmosphere using the scene depth at the
// centre of each contributing sample to keep fog off foreground silhouettes.
vec4 retrieve(vec2 uv, float d){
    vec2 cell=uv*airSize-.5, f=fract(cell);
    vec2 corner=(floor(cell)+.5)/airSize;
    float sum=0.;
    vec4 c=vec4(0.);
    for(int j=0;j<2;j++)for(int i=0;i<2;i++){
        vec2 ij=vec2(float(i),float(j));
        vec2 o=corner+ij/airSize;
        float delta=(linearDepth(o)-d)/max(4.,d*.16);
        vec2 b=mix(1.-f,f,ij);
        float weight=(b.x*b.y+.0001)/(1.+delta*delta);
        sum+=weight;
        c+=texture2D(weatherBuffer,o)*weight;
    }
    if(sum<.008&&d<36.)return vec4(0.,0.,0.,1.);
    return c/max(.000001,sum);
}
float contact(vec2 uv,float center){
    if(center>165.||ambientOcclusion<.001)return 1.;
    float weight=0.;
    float scale=clamp(rect.y*.21/max(center,.85),3.5,33.);
    float start=rand(gl_FragCoord.xy)*6.28;
    vec2 axis=vec2(sin(start),cos(start));
    const mat2 turn=mat2(-.7374,.6755,-.6755,-.7374);
    for(int i=0;i<9;i++){
        float r=(float(i)+.65)/9.;
        vec2 xy=uv+axis*r*scale/rect;
        float dz=center-linearDepth(xy);
        weight+=smoothstep(.015+center*.0019,.12+center*.009,dz)*(1.-smoothstep(.19,1.9,dz));
        axis=turn*axis;
    }
    return 1.-weight*.052*ambientOcclusion*(1.-smoothstep(86.,164.,center));
}
vec3 filterImage(vec2 uv,out vec3 glint){
    vec2 px=1./rect;
    vec3 c=texture2D(scenePlate,uv).rgb;
    vec3 n=texture2D(scenePlate,uv+vec2(0.,px.y)).rgb;
    vec3 s=texture2D(scenePlate,uv-vec2(0.,px.y)).rgb;
    vec3 e=texture2D(scenePlate,uv+vec2(px.x,0.)).rgb;
    vec3 w=texture2D(scenePlate,uv-vec2(px.x,0.)).rgb;
    vec3 avg=(n+s+w+e)*.25;
    glint=max(vec3(0.),avg-1.05)*.08;
    vec2 edge=vec2(luma(s)-luma(n),luma(e)-luma(w));
    float strength=length(edge);
    if(strength>.09){
        vec2 stepUV=edge*px/max(.005,strength)*.48;
        vec3 curved=(texture2D(scenePlate,uv+stepUV).rgb+texture2D(scenePlate,uv-stepUV).rgb)*.5;
        c=mix(c,curved,.54);
    }else c=max(vec3(0.),c+(c-avg)*.18);
    return c;
}
void main(){
    vec2 uv=vUv,px=1./rect;
    float d=linearDepth(uv);
    vec3 bloom;
    vec3 c=filterImage(uv,bloom);
    c*=contact(uv,d);
    vec4 air=indoors>.998?vec4(0.,0.,0.,1.):retrieve(uv,d);
    air=mix(air,vec4(0.,0.,0.,1.),indoors);
    // Height-integrated light through moisture and backscatter near the sun.
    float haze=(1.-exp(-min(d,3400.)*.000125))*fogMix*(1.-indoors);
    c=mix(c,vec3(.384,.468,.593),haze);
    c=c*air.a+air.rgb;
    vec2 toLight=lightSpot.xy-uv;
    float glare=lightSpot.z*max(0.,1.-length(toLight)*1.15);
    if(glare>.012&&indoors<.5){
        vec2 stepUV=toLight*.047;
        vec2 tap=uv+stepUV*rand(gl_FragCoord.xy);
        float light=0.;
        for(int i=0;i<14;i++){
            tap+=stepUV;
            float openSky=texture2D(weatherBuffer,tap).a;
            light+=(1.-float(i)/19.)*smoothstep(120.,1050.,linearDepth(tap))*(.18+openSky*.95);
        }
        c+=vec3(1.,.812,.56)*light*glare*glare*.024*rolloff*(.19+.81*smoothstep(15.,140.,d));
    }
    // Only strong practicals and tiny metallic highlights contribute to glow.
    for(int j=0;j<7;j++){
        vec2 axis=vec2(cos(float(j)*2.4),sin(float(j)*2.4));
        vec2 p=axis*px*(2.+float(j)*1.47);
        bloom+=clamp(texture2D(scenePlate,uv+p).rgb-1.25,0.,4.)*.015;
    }
    c+=bloom*air.a;
    c*=1.+flash*.44;
    float dist=dot(uv-.5,uv-.5);
    c*=1.-smoothstep(.085,.61,dist)*.32;
    c*=eye;
    c+=vec3(.014,.016,.021)*(1.-smoothstep(.002,.025,luma(c)))*.39;
    vec3 result=mapMode==1?AgXToneMapping(c):ACESFilmicToneMapping(c);
    float lum=luma(result);
    result=mix(vec3(lum),result,.927);
    result=(result-.135)*1.023+.135;
    result+=vec3(.002,.004,.007)*(1.-smoothstep(.01,.31,lum));
    result+=vec3(.014,.005,-.006)*smoothstep(.54,1.,lum);
    gl_FragColor=vec4(clamp(result,0.,1.),1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(rand(gl_FragCoord.xy+vec2(47.,67.)*mod(floor(clockTime*18.),128.))-.5)*grain;
    if(holdWeight>0.)gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(holdFrame,uv).rgb,holdWeight);
}
