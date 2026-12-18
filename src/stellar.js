import * as T from "three";
import {geom,shader,additive,points,random,tau} from "./util.js";

// The motion is purely a function of the show clock. Replays, backgrounding,
// dropping a frame or jumping to the letter never need a particle reset.
export const spectral=`
vec3 tintOf(float lane) {
  if(lane<.5)return vec3(1.,.645,.135);
  if(lane<1.5)return vec3(.163,.63,1.);
  return vec3(1.,.292,.627);
}
`;

export const motes=`
 varying vec4 light;
 void main(){
   vec2 q=gl_PointCoord*2.-1.;
   float d=dot(q,q);
   if(d>1.)discard;
   float glow=exp(-d*4.9)+.13*(1.-d);
   gl_FragColor=vec4(light.rgb,light.a*glow);
 }`;

// Diffraction around a small incandescent source. The white centre is
// restricted to the inner 5% so the heads read as different coloured stars.
export const glints=`
 varying vec4 light;
 varying float rays;
 void main(){
   vec2 q=gl_PointCoord*2.-1.;
   float d=length(q);
   if(d>1.)discard;
   float axis=min(abs(q.x),abs(q.y));
   float diag=abs(abs(q.x)-abs(q.y));
   float tail=exp(-axis*168.)*(1.-d)+.58*exp(-diag*142.-2.*d);
   float soft=exp(-d*5.7)*.56+exp(-d*d*49.)*.67;
   vec3 white=mix(light.rgb,vec3(1.),.83);
   vec3 c=white*1.86*exp(-410.*d*d)+light.rgb*soft
           +mix(white,light.rgb,d)*rays*(1.19*tail+.52*exp(-abs(q.y)*215.));
   gl_FragColor=vec4(c*light.a*(1.-smoothstep(.64,1.,d)),1.);
 }`;

// The first impact and the coronation share the same sparkle profile.
// A screen-aligned quad avoids the hardware point size limit on phones.
export function flare(parent,u,y,at,span,hue){
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),shader(u,`
   uniform float sec,screenHeight;
   uniform vec2 size;
   varying vec2 q;varying float strength;
   void main(){
     float age=sec-${at.toFixed(3)};
     float peak=smoothstep(-.048,.008,age)*(1.-smoothstep(.013,.287,age));
     vec4 c=projectionMatrix*modelViewMatrix*vec4(0.,0.,0.,1.);
     vec2 scale=min(size.x,size.y)/size;
     c.xy+=position.xy*c.w*vec2(1.68,.91)*scale*(.79+.27*peak);
     gl_Position=c;
     q=position.xy;
     strength=peak*${span.toFixed(3)};
   }`,`
   varying vec2 q;varying float strength;
   void main(){
     vec2 p=q*vec2(1.846,1.);
     float r=length(p);
     float a=atan(p.y,p.x);
     float blade=pow(abs(cos(a*4.)),52.)+.63*pow(abs(cos(a*7.+.25)),21.);
     float beam=exp(-abs(p.y)*260.)*(1.-smoothstep(0.,1.77,abs(p.x)));
     vec3 c=vec3(${hue.join(",")})*(.43*exp(-r*4.6)+.89*beam+blade*exp(-r*7.));
     gl_FragColor=vec4(c+vec3(1.,.96,.90)*exp(-r*r*79.),strength*(1.-smoothstep(.8,1.,abs(q.y))));
   }`,{...additive,depthTest:false}));
 mesh.position.y=y;mesh.renderOrder=36;mesh.frustumCulled=false;
 parent.add(mesh);
 return sec=>{mesh.visible=sec>at-.06&&sec<at+.45};
}

export function coronation(parent,u,small){
 const root=new T.Group();
 parent.add(root);
 const flash=flare(root,u,8.575,8.72,.67,["1.",".822",".525"]);
 const rnd=random(42851),position=[],props=[];
 for(let i=0;i<(small?4000:8350);i++){
   const a=rnd(0,tau),z=rnd(-.8,1),r=Math.sqrt(1-z*z);
   const speed=rnd(1.6,9.7),lift=rnd()<.37?.24:1.;
   position.push(Math.sin(a)*r*speed,z*speed*lift,Math.cos(a)*r*speed);
   props.push(rnd(),rnd(.013,.073),i%3,rnd());
 }
 points(root,geom({position,props}),shader(u,`
  uniform float sec,px;
  attribute vec4 props;
  varying vec4 light;
  ${spectral}
  void main(){
    float time=sec-8.68-props.x*.056;
    float age=max(time,0.);
    vec3 p=vec3(0.,8.575,0.)+position*(1.-exp(-age*4.74));
    p.y-=2.09*age*age;
    vec4 eye=viewMatrix*vec4(p,1.);
    float f=.46+.54*pow(.5+.5*sin(14.*age+264.*props.w),2.);
    float alpha=smoothstep(.0,.054,time)*(1.-smoothstep(.16,.56+props.w*.85,age));
    float d=px*props.y*(.68+f)/max(.89,-eye.z);
    alpha*=smoothstep(.57,2.55,-eye.z)*min(1.,d);
    vec3 jewel=(viewMatrix*vec4(.0,8.575,.0,1.)).xyz;
    float gap=length(eye.xy*(jewel.z/eye.z)-jewel.xy);
    alpha*=.05+.95*smoothstep(.48,1.12,gap);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(d,1.,22.);
    light=vec4(mix(tintOf(props.z),vec3(1.,.995,.98),.59*props.x),alpha*f);
  }`,motes,additive),15);
 return sec=>{
   root.visible=sec>=8.63&&sec<10.24;
   flash(sec);
 };
}
