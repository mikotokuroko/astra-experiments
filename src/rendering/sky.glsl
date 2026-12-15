varying vec3 direction;
uniform sampler2D horizon;
uniform vec3 sunDir;
uniform float time,weather,afterglow,lightning;
void main(){
    vec3 d=normalize(direction);
    float above=clamp(d.y,-1.,1.);
    vec2 uv=vec2(atan(d.z,d.x)/6.2831853+.962855+time*.000023,
      clamp(.5+asin(above)/3.141593,.504,1.));
    // Wrapping the longitude in the sampler avoids a discontinuity at
    // zero. Remove the remaining 2π jump from the anisotropic footprint
    // where atan wraps, or a single column selects the coarsest mip.
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    dx.x-=round(dx.x);dy.x-=round(dy.x);
    vec3 c=textureGrad(horizon,uv,dx,dy).rgb;
    float warmth=pow(max(dot(normalize(vec3(d.x,.16,d.z)),normalize(vec3(sunDir.x,.16,sunDir.z))),0.),8.);
    c*=mix(vec3(1.34,1.4,1.56),vec3(.50,.63,.8),smoothstep(.0,.92,d.y));
    c=mix(c,c.bgr*vec3(.71,.84,1.),weather*.14);
    vec3 amber=vec3(1.,.715,.413);
    float sundot=clamp(dot(sunDir,d),0.,1.);
    float altitude=smoothstep(126.,876.,cameraPosition.y);
    float blue=smoothstep(.012,.47,d.y);
    float halo=pow(sundot,112.);
    // The cooler zenith emerges above the haze. Compress the photographic
    // hot spot before placing the sun at its actual lighting direction.
    c/=1.+max(0.,dot(c,vec3(.24,.67,.09))-.44)*1.35;
    c*=mix(vec3(.99,1.,1.),vec3(.47,.61,.84),blue*(.35+.65*altitude));
    c+=amber*(.173*warmth+.19*pow(sundot,16.)+1.07*halo+4.91*pow(sundot,2690.));
    c+=vec3(9.,7.59,6.23)*smoothstep(.99996,.99999,sundot);
    c=mix(c,vec3(.415,.489,.586),1.-smoothstep(-.12,.075,d.y));
    c*=mix(vec3(.798,.805,.829),vec3(1.058,.972,.911),afterglow);
    c+=vec3(.23,.29,.46)*lightning*mix(.46,1.,pow(max(0.,-d.x),4.));
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
