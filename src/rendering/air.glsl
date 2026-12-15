precision highp sampler3D;
varying vec2 vUv;
uniform sampler3D field;
uniform sampler2D depthBuffer,sampleMask;
uniform mat4 viewWorld;
uniform mat4 invProjection;
uniform vec3 eyePos;
uniform vec3 sunDir;
uniform vec2 clipRange;
uniform float clockTime, storm, samples, opening, strength, afterglow, lightning;
const vec3 golden = vec3(1.,.691,.465);
const vec3 diffuse = vec3(.395,.513,.797);

float metric(float d){return clipRange.x*clipRange.y/(clipRange.y-d*(clipRange.y-clipRange.x));}
float bell(vec3 p,vec3 c,vec3 scale){vec3 r=(p-c)/scale;return max(0.,1.-dot(r,r));}

float wet(vec3 p,float lod){
    vec3 adv=vec3(clockTime*1.76,0.,clockTime*.54);
    vec3 u=(p-adv)*vec3(.00097,.00133,.00097);
    float h=(p.y-240.)/374.;
    float shoulder=smoothstep(0.,.21,h)*(1.-smoothstep(.47,.99,h));
    float coverage=texture(field,vec3(u.xz*.47,.311)).r;
    float body=texture(field,u*.69+vec3(.33,.18,.67)).r;
    float base=body*.67+coverage*.33+.096*storm-.579;
    base-=(1.-shoulder)*.33;
    // The valley carries individual low clouds, with a clear lee immediately
    // around the terrace. Larger banks gather along the western mountain face.
    float clear=1.-smoothstep(50.,250.,distance(p.xz,vec2(12.,615.)));
    base-=clear*.175*(1.-smoothstep(325.,480.,p.y));
    base+=.18*bell(p,vec3(-483.,349.,-116.),vec3(436.,128.,670.));
    base+=.16*bell(p,vec3(432.,381.,453.),vec3(332.,164.,472.));
    if(opening>.001){
        // The camera begins inside this moving bank. Integrate it in
        // the upper layer so a level view never crosses the order of two
        // overlapping slabs. Thin patches reveal the belfry first.
        vec3 origin=vec3(150.,296.,388.);
        vec3 turbulence=(texture(field,(p-adv)*.0091).rgg-.5)*81.;
        float mass=bell(p+turbulence,origin,vec3(141.,74.,103.));
        // Opposing eddies shear a gap across the top of the watchtower.
        vec2 gap=(p.xy+turbulence.xy*.24-vec2(128.,322.))/vec2(41.,19.);
        float tear=max(0.,1.-dot(gap,gap));
        base+=mass*opening*(.554-.223*tear);
    }
    if(base<-.11)return 0.;
    vec2 fine=texture(field,(p-adv*1.2)*.0039).rg;
    base+=(fine.g-.5)*.188+(fine.r-.5)*.114;
    if(lod<.9)base+=(texture(field,(p-adv*1.11)*.0134).g-.5)*.077*(1.-lod);
    return clamp(base*3.76,0.,1.)*shoulder;
}
float drift(vec3 p){
    vec3 u=(p-vec3(clockTime*2.21,0.,clockTime*.73))*vec3(.00178,.00556,.00191);
    float wisps=texture(field,u).r;
    float cover=.39*bell(p,vec3(14.,48.,-31.),vec3(308.,42.,115.));
    cover+=.35*bell(p,vec3(-38.,136.,323.),vec3(264.,66.,112.));
    cover+=.27*bell(p,vec3(-315.,117.,-428.),vec3(514.,78.,355.));
    cover+=.23*bell(p,vec3(202.,82.,-424.),vec3(340.,56.,313.));
    cover+=.13*storm+.42*bell(p,vec3(49.,154.,526.),vec3(416.,84.,146.));
    cover+=.31*bell(p,vec3(347.,138.,887.),vec3(579.,72.,338.));
    float shape=1.-smoothstep(105.,226.,p.y);
    float breakup=texture(field,u*2.23+vec3(.46,.07,.5)).g;
    return clamp((wisps*.71+breakup*.29+cover-.617)*1.02,0.,1.)*shape;
}
vec2 slab(vec3 ro,vec3 rd,float a,float b,float limit){
    float dy=abs(rd.y)<1.e-5?1.e-5:rd.y;
    vec2 ab=(vec2(a,b)-ro.y)/dy;
    return clamp(vec2(min(ab.x,ab.y),max(ab.x,ab.y)),0.,limit);
}
// Broad sunlit breaks in the high layer. The intersection with the same
// advected cloud field keeps light on the mist and the ground in register.
float wisplight(vec3 p){
    vec3 q=p+sunDir*max(0.,(386.-p.y)/sunDir.y);
    vec3 u=(q-vec3(clockTime*1.76,0.,clockTime*.54))*vec3(.00097,.00133,.00097);
    float cover=.67*texture(field,u*.69+vec3(.33,.18,.67)).r+.33*texture(field,vec3(u.xz*.47,.311)).r;
    return 1.-smoothstep(.463,.641,cover+.096*storm);
}
// A broken, higher deck catches the last light above the navigable cloud.
// Use a longer step on this broad layer and stop behind terrain or fog.
float mantle(vec3 p){
    vec3 drift=vec3(clockTime*6.57,0.,clockTime*2.35);
    vec3 uv=(p-drift)*vec3(.00029,.00054,.00029);
    vec2 cell=texture(field,uv+vec3(.59,.311,.167)).rg;
    float bank=texture(field,vec3(uv.zx*.46,.617)).r;
    float body=.65*cell.r+.35*bank-.551+.042*storm;
    float h=(p.y-1065.)/476.;
    float shape=smoothstep(0.,.235,h)*(1.-smoothstep(.36,1.,h));
    if(body<-.12||shape<.01)return 0.;
    vec2 grain=texture(field,uv*3.84+vec3(-.176,.235,.049)).rg;
    body+=(cell.g-.5)*.163+(grain.g-.46)*.146+(grain.r-.5)*.151;
    body+=(texture(field,uv*10.6).g-.49)*.081;
    return smoothstep(-.024,.079,body-(1.-shape)*.142)*shape;
}
void upper(inout vec4 accum,vec3 ro,vec3 rd,float reach,float jitter,float scatter){
    if(rd.y<=.006||accum.a<.053||ro.y+reach*rd.y<1065.)return;
    vec2 span=slab(ro,rd,1065.,1541.,min(7780.,reach));
    if(span.y-span.x<.5)return;
    float n=samples>39.?15.:10.;
    float stepSize=(span.y-span.x)/n;
    for(int i=0;i<15;i++){
        if(float(i)>=n||accum.a<.02)break;
        float t=span.x+(float(i)+jitter)*stepSize;
        vec3 p=ro+rd*t;
        float water=mantle(p)*(1.-smoothstep(3920.,7720.,t));
        if(water<.006)continue;
        float loss=1.-exp(-water*stepSize*.00736);
        float solar=exp(-1.41*water-2.69*mantle(p+sunDir*196.));
        float top=smoothstep(1110.,1490.,p.y);
        vec3 radiance=vec3(.125,.157,.24)*(.76+.51*top)
          +vec3(1.,.84,.674)*solar*(.39+1.96*scatter);
        radiance=mix(radiance,vec3(.45,.503,.693),smoothstep(1840.,6680.,t)*.47);
        radiance*=mix(vec3(.86,.91,.99),vec3(1.13,1.,.94),afterglow);
        accum.rgb+=radiance*accum.a*loss;
        accum.a*=1.-loss;
    }
}
// Volume RGB is premultiplied radiance. The fourth channel stores transmittance.
void integrate(inout vec4 accum,vec3 ro,vec3 rd,vec2 section,float n,float jitter,float lobes,bool low){
    float range=section.y-section.x;
    if(range<.15||accum.a<.016)return;
    float count=ceil(min(n,max(5.,range/(low?14.:12.))));
    float stepSize=range/count;
    for(int i=0;i<56;i++){
        if(float(i)>=count||accum.a<.015)break;
        float walk=(float(i)+jitter)*stepSize;
        float t=section.x+walk;
        vec3 p=ro+rd*t;
        float rho=low?drift(p):wet(p,smoothstep(550.,2100.,t));
        if(rho<.004)continue;
        float decay=exp(-rho*stepSize*(low?.0045:.020)*strength);
        float sun=low?.48+.25*wisplight(p):exp(-2.2*wet(p+sunDir*32.,1.)-1.5*wet(p+sunDir*99.,1.)-.7*rho);
        float top=low?.42:smoothstep(244.,612.,p.y);
        vec3 color=diffuse*(.21+top*.46)+golden*sun*(.31+lobes*1.52);
        color*=vec3(1.+afterglow*.15,1.+afterglow*.07,1.);
        color+=vec3(.30,.38,.53)*lightning*smoothstep(145.,410.,p.y);
        color+=vec3(.046,.047,.055)*smoothstep(0.,.3,rho);
        color=mix(color,vec3(.31,.397,.515),smoothstep(1150.,3550.,t)*.64);
        accum.rgb+=accum.a*(1.-decay)*color;
        accum.a*=decay;
    }
}
void main(){
    vec4 view=invProjection*vec4(vUv*2.-1.,1.,1.);
    vec3 local=normalize(view.xyz);
    vec3 rd=normalize(mat3(viewWorld)*local);
    float reach=metric(texture2D(depthBuffer,vUv).x)/max(.005,-local.z);
    float cap=min(reach,3400.);
    float jitter=texture2D(sampleMask,gl_FragCoord.xy/128.).r*.94+.03;
    vec4 vol=vec4(0.,0.,0.,1.);
    vec2 lo=slab(eyePos,rd,1.,216.,min(1440.,cap));
    vec2 hi=slab(eyePos,rd,240.,624.,cap);
    float scatter=pow(max(dot(rd,sunDir),0.),6.);
    if(rd.y>=0.)integrate(vol,eyePos,rd,lo,samples*.48,jitter,scatter,true);
    integrate(vol,eyePos,rd,hi,samples,jitter,scatter,false);
    if(rd.y<0.)integrate(vol,eyePos,rd,lo,samples*.48,jitter,scatter,true);
    upper(vol,eyePos,rd,reach,jitter,scatter);
    if(reach<3100.){
        vec3 hit=eyePos+rd*reach;
        float amount=(1.-smoothstep(236.,352.,hit.y))*(1.-smoothstep(1600.,3020.,reach));
        amount*=.225+.068*storm-.062*afterglow;
        if(amount>.001)vol.a*=1.-amount*(1.-wisplight(hit));
    }
    gl_FragColor=vol;
}
