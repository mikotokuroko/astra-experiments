// One raked system of beds and clefts spans the main survey, cliff bands
// and individual rocks. Two skew projections keep near-vertical surfaces
// legible even when the view looks along one set of fractures.
export const weathering=/* glsl */`
uniform sampler2D tbFaults;
vec3 brokenBeds(vec3 p,vec3 n,vec4 a,vec4 b,float amount,inout vec3 colour) {
  // The same tilted layer passes through adjoining cliffs. Its mapped
  // sky exposure attenuates light in joints even outside the shadow map.
  float bed=p.y+.184*p.x-.085*p.z+3.7*(a.g-.5)+1.7*(b.b-.5);
  vec2 st=vec2(-p.z+.14*p.x+.15*bed,p.x-.088*p.z+.097*bed)+a.rr*3.8;
  vec4 left=texture2D(tbFaults,vec2(st.x/146.,bed/116.));
  vec4 right=texture2D(tbFaults,vec2(st.y/146.,bed/116.)+vec2(.391,.047));
  float x=n.x*n.x,z=n.z*n.z;
  float t=x*x/(x*x+z*z+.0001);
  vec4 field=mix(right,left,t);
  vec3 normal=mix(vec3(right.rg*2.-1.,0.),vec3(0.,left.g*2.-1.,1.-left.r*2.),t);
  normal-=n*dot(n,normal);
  float weight=amount*smoothstep(.04,.48,b.r*.43+a.r*.57);
  vec3 mineral=mix(vec3(.62,.744,.871),vec3(1.13,1.03,.92),smoothstep(.15,.84,field.a));
  colour*=mix(vec3(1.),mineral*(.46+.72*field.b+.19*(b.g-.5)),weight);
  return normalize(n+weight*.857*normal);
}
vec2 stoneBeds(vec3 p) {
  return vec2(p.x-.43*p.z-.28*p.y,p.y+.18*p.x-.077*p.z)*vec2(.012,.016);
}
vec3 stoneRelief(vec3 p, vec3 n, float amount, vec4 a, vec4 b, inout vec3 colour) {
  float vein=.64*a.r+.36*b.b;
  float cut=1.-smoothstep(.01,.088,abs(vein-.48));
  float lip=b.g+.25*(a.g-.5)+.09*(b.r-.5);
  float shelf=smoothstep(.35,.62,lip);
  float stain=smoothstep(.31,.72,.55*b.r+.45*a.b);
  float h=1.55*a.g+.35*shelf+.57*b.b-.26*cut;

  // Convert relief to a surface gradient. Limit the slope in oblique
  // views and taper off the small relief as a pixel approaches one metre.
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 s=cross(dy,n),t=cross(n,dx);
  float det=dot(dx,s);
  vec3 slope=(s*dFdx(h)+t*dFdy(h))*sign(det)/max(abs(det),.00001);
  float detail=1.-smoothstep(.35,3.,abs(det));
  slope*=inversesqrt(1.+2.0*dot(slope,slope));
  vec3 oxide=mix(vec3(.63,.74,.82),vec3(1.05,.94,.86),stain);
  colour*=mix(vec3(1.),oxide*(.84+.32*shelf-.29*cut+.31*(b.b-.5)),amount);
  vec3 worn=normalize(n-slope*amount*detail);
  return brokenBeds(p,worn,a,b,amount*mix(.62,1.,detail),colour);
}
`
