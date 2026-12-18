import {additive,points,geom,random,shader,tau,radiusAt} from "./util.js";
import {glints,motes,spectral} from "./stellar.js";

// A loose cast of each real bough, before the needles catch the light.
// The wave supplies the particles. A particle rises to the exact branch
// it came from and fades into its needles as the solid geometry unfurls.
const sprout=`
  uniform float sec,px;
  attribute vec4 props;
  varying vec4 light;
  varying float rays;
  ${spectral}
  void main(){
    float h=position.y, tier=props.x,seed=props.y;
    float sproutTime=5.45+.133*tier;
    float emerge=sec-4.835-.145*seed;
    float k=clamp(emerge/(.47+.027*h+.27*props.w),0.,1.);
    float up=k*k*(3.-2.*k);
    float age=sec-sproutTime;
    vec3 p=position;
    float r=length(p.xz);
    float a=atan(p.x,p.z)+(.4+.49*props.z)*(1.-up)+(.03+.23*seed)*max(0.,-age);
    float ice=2.94+1.68*props.w;
    float radius=mix(ice,r,up);
    // Soft rise from the disc, then a twist into the solid tree.
    p.xz=radius*vec2(sin(a),cos(a));
    p.y=mix(.14,h,up)+.23*(1.-up)*sin(6.*a+seed);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*eye;
    float phase=.5+.5*cos(35.*seed+13.*sec);
    float lightup=smoothstep(.02,.66,k)*(1.-smoothstep(.025,.43,age));
    vec3 c=mix(vec3(.034,.49,.61),vec3(.16,1.,.784),props.z);
    c=mix(c,vec3(.68,.95,1.),.29*phase+.38*pow(seed,11.));
    float d=px*(.013+.04*props.w)/max(.3,-eye.z);
    float opacity=lightup*(.28+.62*phase)*(.33+.61*up);
    #ifdef GUIDE_LIGHT
      float ignite=smoothstep(.56,.96,k);
      float peak=pow(.5+.5*sin(sec*(3.7+seed)+props.w*79.),6.);
      d=px*(.18+.59*peak+.22*props.w)/max(.3,-eye.z);
      opacity=lightup*ignite*(.16+peak*1.26);
      c=tintOf(floor(props.z*3.));
      rays=1.;
    #else
      rays=.0;
    #endif
    light=vec4(c,opacity*min(1.,d));
    gl_PointSize=clamp(d,1.,111.);
  }
`;

export function tracerNeedles(parent,u,shoots,small){
 const rng=random(31962);
 const position=[],props=[],gems=[],meta=[];
 for(const [p,q,tier] of shoots){
   if(tier<0||tier>16)continue;
   const f=rng(.25,1.),id=rng();
   for(let j=0;j<(small?4:9);j++){
     const s=rng(),offset=rng(-.017,.017);
     position.push(p.x+(q.x-p.x)*s+offset,p.y+(q.y-p.y)*s+offset*.6,p.z+(q.z-p.z)*s);
     props.push(tier,id,f,rng());
   }
   if(rng()<.041 && Math.hypot(q.x,q.z)>.36){
     gems.push(q.x,q.y,q.z);
     meta.push(tier,id,rng(),rng());
   }
 }
 const dust=points(parent,geom({position,props}),shader(u,sprout,motes,additive),6);
 const lights=points(parent,geom({position:gems,props:meta}),shader(u,sprout,glints,{...additive,defines:{GUIDE_LIGHT:1}}),7);
 // The ascending light leaves a few bright diffraction stars in the air.
 // They orbit at different depths instead of gliding over the projected tree.
 const night=[],spark=[];
 for(let i=0;i<84;i++){
   const h=rng(.94,7.96),angle=(i/84)*tau*11.31;
   night.push(angle,radiusAt(h)+rng(.29,.93),h);
   spark.push(rng(.43,1.31),rng(0,tau),rng(2.3,5.4),i%3);
 }
 const glitter=points(parent,geom({position:night,props:spark}),shader(u,`
   uniform float sec,px;
   attribute vec4 props;
   varying vec4 light;
   varying float rays;
   ${spectral}
   void main(){
     float a=position.x+sec*.48;
     float h=position.z+.11*sin(sec*2.+props.y);
     float wake=smoothstep(.0,.43,sec-4.93-.369*h);
     float gather=smoothstep(8.73,9.77,sec);
     float width=position.y*(1.+.06*sin(props.y+sec*1.51))+.88*gather;
     vec3 p=vec3(sin(a)*width,h-.51*(1.-wake)+gather*1.36,cos(a)*width);
     vec4 eye=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*eye;
     float blink=pow(.5+.5*cos(props.y+sec*props.z),4.);
     float strength=wake*(1.-gather)*blink;
     gl_PointSize=clamp(px*props.x*(.22+.78*strength)/max(-eye.z,1.),1.,149.);
     light=vec4(mix(tintOf(props.w),vec3(1.),.16),strength*1.05);
     rays=1.4;
   }`,glints,additive),7);
 return sec=>{
   dust.visible=lights.visible=sec>4.83&&sec<8.05;
   glitter.visible=sec>5.21&&sec<9.77;
 };
}
