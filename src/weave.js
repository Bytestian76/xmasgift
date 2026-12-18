import * as T from "three";
import {geom,shader,random,points,additive} from "./util.js";
import {spectral,glints,motes,coronation} from "./stellar.js";
import {starTide} from "./starTide.js";

// Three flights, one 3D path definition for every emitter, strand and bead.
// kind 0: downward braid, 1: helix from the wave, 2: two inclined crown orbits.
const paths=`
 uniform float sec,px;
 ${spectral}
 float clockAt(float kind,float lane){
   if(kind<.5)return (sec-3.723-.031*lane)/(.887-.031*lane);
   if(kind<1.5)return (sec-5.01-.047*lane)/(3.446-.07*lane);
   return (sec-8.161)/1.005;
 }
 float fadeAt(float kind,float k){
   if(kind<.5)return smoothstep(.0,.058,k)*(1.-smoothstep(.95,1.105,k));
   if(kind<1.5)return smoothstep(-.012,.046,k)*(1.-smoothstep(.965,1.018,k));
   return smoothstep(0.,.185,k)*(1.-smoothstep(.492,1.,k));
 }
 vec3 pointAt(float kind,float lane,float k){
   k=clamp(k,0.,1.);
   if(kind<.5){
     float a=-1.01+2.094395*lane+7.29*k;
     float r=2.14*pow(max(0.,sin(k*3.141593)),.77);
     return vec3(sin(a)*r,mix(8.575,.161,smoothstep(0.,1.,k)),cos(a)*r);
   }
   if(kind<1.5){
     float a=1.85+lane*3.141593+17.76*(k*.76+.24*k*k);
     float rise=k*(1.09-.09*k);
     float r=3.62*pow(max(0.,1.-rise),.84)+.24*sin(3.14159*k);
     float y=mix(.325,8.575,rise)+.093*sin(a*2.)*sin(3.14159*k);
     return vec3(sin(a)*r,y,cos(a)*r);
   }
   float age=clamp((sec-8.161)/1.005,0.,1.);
   float a=k*16.65+lane*1.87;
   float radius=(.59+.64*smoothstep(.0,.32,age)+1.27*smoothstep(.53,.97,age))*(1.-lane*.076);
   float turn=(lane<.5?1.:-1.)*(.2+.36*age);
   vec3 p=vec3(sin(a),.342*cos(a),.94*cos(a))*radius;
   p.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xy;
   vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
   vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
   return vec3(0.,8.575,0.)+p.x*right+p.y*up+p.z*cross(right,up);
 }
 vec3 shade(float kind,float lane){
   return tintOf(kind>1.5?2.*lane:lane);
 }
 float trailLength(float kind){
   return kind<.5?.394:kind<1.5?.469:.505;
 }
`;

function streams(parent,u,small,kind){
 const root=new T.Group(),rnd=random(42131+kind*442);
 parent.add(root);
 const lanes=kind===0?3:2,steps=kind===1?390:216;
 // A fine thread and its wider halo. The fine threads separate as a bead
 // cools. Computing the tangent after projection removes twists edge-on.
 const position=[],props=[];
 for(let lane=0;lane<lanes;lane++)for(let s=0;s<(kind===2?2:4);s++){
   for(let i=0;i<steps;i++)for(const [j,edge] of [[0,-1],[0,1],[1,-1],[1,-1],[0,1],[1,1]]){
     position.push((i+j)/steps,lane,kind);
     props.push(s,edge,0,0);
   }
 }
 const cloth=new T.Mesh(geom({position,props}),shader(u,paths+`
  attribute vec4 props;
  varying vec4 light;varying float side;
  void main(){
    float kind=position.z,lane=position.y,k=position.x,thread=props.x;
    float front=clockAt(kind,lane),age=front-k;
    float len=trailLength(kind);
    float behind=smoothstep(.0,len,max(age,0.));
    float power=(1.-behind)*smoothstep(-.002,.005,age)*fadeAt(kind,min(front,.85));
    if(kind>1.5)power*=1.-smoothstep(.49,1.,front);
    else power*=1.-smoothstep(1.,1.31,front);
    if(kind>.5&&kind<1.5)power*=1.-.73*smoothstep(.86,1.,k);
    vec3 p=pointAt(kind,lane,k);
    vec3 dir=pointAt(kind,lane,k+.00075)-pointAt(kind,lane,k-.00075);
    vec4 eye=viewMatrix*vec4(p,1.);
    vec3 tangent=mat3(viewMatrix)*dir;
    vec2 d=tangent.xy-tangent.z*eye.xy/eye.z;
    vec2 normal=normalize(vec2(d.y,-d.x)+vec2(.000001));
    float wave=sin(k*30.+sec*2.8+4.74*thread)*.109+sin(k*71.+sec*3.2+thread)*.045;
    float width=(thread<.5?.041:thread<1.5?.179:.014)*(kind>1.5?.59:1.);
    width*=1.-.65*behind;
    float shift=thread>1.5?wave*smoothstep(.0,.12,age):0.;
    side=props.y;
    eye.xy+=normal*(shift+width*side);
    gl_Position=projectionMatrix*eye;
    float hot=.72+.28*cos(age*46.+lane*1.5+thread);
    vec3 c=mix(shade(kind,lane),vec3(1.,1.,.91),thread<.5?.55*hot:.08);
    light=vec4(c,power*(thread<.5?1.12:thread<1.5?.26:.72)*(.6+.5*hot));
  }`,`
  varying vec4 light;varying float side;
  void main(){gl_FragColor=vec4(light.rgb,light.a*pow(max(0.,1.-abs(side)),2.1));}
 `,{...additive,side:T.DoubleSide}));
 cloth.frustumCulled=false;cloth.material.forceSinglePass=true;cloth.renderOrder=9;root.add(cloth);
 // Circular emitters sample the last fraction of a flight. The beads lag
 // in space, scatter and drop, independent of display refresh rate.
 const dust=[],meta=[],offset=[],heads=[];
 const amount=[9600,17000,3850][kind]*(small?.57:1);
 for(let i=0;i<amount;i++){
   const age=rnd()**1.46,spread=rnd()**2;
   dust.push(age,i%lanes,kind);
   meta.push(spread,rnd(.011,.052),rnd(),rnd());
   offset.push(rnd(-1,1),rnd(-1,1),rnd(-1,1));
 }
 points(root,geom({position:dust,meta,offset}),shader(u,paths+`
  varying vec4 light; attribute vec3 offset; attribute vec4 meta;
  void main(){
    float kind=position.z,lane=position.y,age=position.x;
    float f=clockAt(kind,lane);
    float k=f-age*trailLength(kind)*(kind>1.5?1.15:1.47);
    if(k<=.0||k>1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
    vec3 p=pointAt(kind,lane,k);
    float tail=kind>1.5?.32:1.;
    float width=(.045+.14*age+.68*age*meta.x)*tail;
    p+=offset*width;
    p.y-=age*age*meta.x*tail*(kind<.5?1.73:.97);
    vec4 eye=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*eye;
    float blink=.5+.5*sin(meta.w*123.+sec*(13.+13.*meta.x));
    float d=px*meta.y*(.45+.82*blink)/max(.45,-eye.z);
    gl_PointSize=clamp(d,1.,17.);
    float alpha=(1.-smoothstep(.04,.94,age))*(.52+.57*blink)*min(d,1.);
    alpha*=smoothstep(.0,.08,k)*smoothstep(.6,1.5,-eye.z);
    if(kind<.5)alpha*=1.-smoothstep(.98,1.35,f);
    if(kind>1.5)alpha*=.61*(1.-smoothstep(.56,1.,f));
    if(kind>.5&&kind<1.5)alpha*=(.86-.74*smoothstep(.76,1.,k))*(1.-smoothstep(.985,1.3,f));
    vec3 tint=mix(shade(kind,lane),vec3(1.,.964,.811),.44*pow(meta.z,2.));
    light=vec4(tint,alpha);
  }`,motes,additive),10);
 for(let i=0;i<lanes;i++)heads.push(0,i,kind);
 points(root,geom({position:heads}),shader(u,paths+`
   varying vec4 light;varying float rays;
   void main(){
     float kind=position.z,lane=position.y;
     float front=clockAt(kind,lane);
     vec3 p=pointAt(kind,lane,front);
     vec4 eye=viewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*eye;
     float diameter=(kind>1.5?.74:kind>.5?2.2:1.54)*(.95+.059*sin(15.*sec));
     gl_PointSize=clamp(px*diameter/max(.5,-eye.z),1.,384.);
     light=vec4(shade(kind,lane),fadeAt(kind,front)*1.47);
     rays=kind<.5?.88:kind>1.5?.76:.63;
   }`,glints,additive),13);
 return root;
}

export function weave(parent,u,small){
 const fall=streams(parent,u,small,0),rise=streams(parent,u,small,1),crown=streams(parent,u,small,2);
 const floor=starTide(parent,u,small),star=coronation(parent,u,small);
 return sec=>{
   fall.visible=sec>3.71&&sec<4.95;
   rise.visible=sec>4.96&&sec<9.74;
   crown.visible=sec>8.16&&sec<9.17;
   floor(sec);star(sec);
 };
}
