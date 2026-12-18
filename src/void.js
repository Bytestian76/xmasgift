import * as T from 'three';
import {geom,shader,points,additive,random,tau,hash} from './util.js';

export function makeVoid(parent,u){
 const mat=shader(u,`
  varying vec2 q;
  void main(){q=uv;gl_Position=vec4(position.xy,.9999,1.);}
 `,`
  varying vec2 q;
  uniform vec2 center,view;
  uniform float sec,t,charge;
  ${hash}
  void main(){
    vec2 p=(q-center)*vec2(view.x/view.y,1.);
    float r=length(p);
    float angle=atan(p.y,p.x);
    float rush=smoothstep(1.1,1.6,sec)*(1.-smoothstep(3.18,3.42,sec));
    vec2 v=p+vec2(.023*cos(.13*t),t*.007+sec*rush*.047);
    float dust=noise(v*3.)*.58+noise(v*7.)*.28+noise(v*22.)*.14;
    vec3 col=vec3(.004,.008,.028)+vec3(.026,.078,.147)*exp(-r*1.9)*(.4+.87*dust);
    float veil=exp(-abs(p.y+.195-.185*p.x+.32*(dust-.5))*6.);
    col+=vec3(.034,.049,.139)*veil*dust;
    col+=vec3(.062,.029,.088)*smoothstep(.3,.92,dust)*exp(-r*.95);
    float seam=smoothstep(.0,.28,sec)*(1.-smoothstep(1.24,1.7,sec));
    vec3 accent=mix(vec3(.33,.17,.052),vec3(.24,.23,.77),seam*(1.-smoothstep(.38,.54,sec)));
    col+=accent*exp(-r*4.8)*(.52+seam*.92+charge*.55);
    col+=vec3(.014,.114,.143)*smoothstep(4.1,7.23,sec)*exp(-abs(p.x)*2.35)*exp(-abs(p.y+.23+.18*dust)*3.2);
    float spokes=(noise(vec2(angle*24.,t*.32))*.52+noise(vec2(angle*54.,t*.31))*.48);
    col+=accent*pow(spokes,5.)*exp(-r*3.7)*(.27+seam*1.8);
    col+=vec3(.195,.163,.42)*pow(spokes,8.)*rush*smoothstep(.04,.65,r);
    col+=(hash21(gl_FragCoord.xy)-.5)*.005;
    gl_FragColor=vec4(col,1.);
  }`,{depthWrite:false,depthTest:false});
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),mat);
 sky.frustumCulled=false;sky.renderOrder=-80;parent.add(sky);
 const randomize=random(126344),pos=[],props=[];
 for(let i=0;i<5350;i++){
   const size=i<450?randomize(.004,.023):randomize(.001,.0055);
   const b=i<198?1:0;
   pos.push(randomize(-1.65,1.65),randomize(-.92,.92),randomize());
   props.push(size,b,randomize(0,80),randomize());
 }
 points(parent,geom({position:pos,props}),shader(u,`
  attribute vec4 props;varying vec4 v;
  uniform float t,sec,charge,screenHeight;
  uniform vec2 center,view;
  void main(){
    vec2 p=position.xy;
    float r=length(p),k=props.z;
    float flight=smoothstep(1.12,1.51,sec)*(1.-smoothstep(3.29,3.4,sec));
    float speed=1.+flight*(1.3+position.z);
    p+=vec2(.011*cos(k+t*.22),.018*sin(k+t*.21));
    p.y-=.25*flight;
    float rotate=-.015*t-.54*clamp(sec-1.19,0.,2.21);
    p=mat2(cos(rotate),sin(rotate),-sin(rotate),cos(rotate))*p*speed;
    float bokeh=props.y;
    float f=.52+.41*sin(k+t*(.65+props.w));
    float weight=(1.-smoothstep(7.23,9.05,sec))*(.17+.83*smoothstep(.103,.41,r));
    gl_Position=vec4((center+p*vec2(view.y/view.x,1.))*2.-1.,.99,1.);
    gl_PointSize=max(1.,screenHeight*props.x*mix(.78,5.3,bokeh)*speed);
    v=vec4(props.w,weight*(.34+f),bokeh,props.x);
  }`,`
  varying vec4 v;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float d=length(p);if(d>1.)discard;
    float a=mix(.88*exp(-5.*d*d),.099*(1.-smoothstep(.19,1.,d)),v.z);
    if(v.w>.010&&v.x>.76&&v.z<.5)a+=.53*exp(-abs(p.x*p.y)*125.)*(1.-d);
    gl_FragColor=vec4(mix(vec3(.52,.7,1.),vec3(1.,.66,.288),smoothstep(.18,.73,v.x)),a*v.y);
  }`,{...additive,depthTest:false}),-24);

 // Inbound dust is drawn as short curved streaks with a leading bead,
 // accelerating into the same focal point at slightly different arrivals.
 const field=[],data=[];
 for(let i=0;i<3350;i++){
   const a=randomize(0,tau),r=randomize(1.4,10.1),h=randomize(-.99,.99);
   const t0=randomize(-.21,.43),speed=randomize(.32,.92);
   const id=randomize();
   for(let k=0;k<8;k++){
     field.push(a,r,h);
     data.push(t0,speed,id,k/7);
   }
 }
 points(parent,geom({position:field,props:data}),shader(u,`
  attribute vec4 props;uniform float sec,t,px,charge;
  varying float fade;varying vec3 col;
  void main(){
    float a=position.x,r=position.y,h=position.z;
    float k=props.z,b=props.w;
    float start=max(0.,sec);
    float pull=clamp((start-props.x-.11*b)/props.y,0.,1.)*smoothstep(0.,.206,sec);
    float inwards=pull*pull;
    float rad=r*(1.-inwards)+.19;
    a+=.15*sin(t*.68+k*44.)+.18*t*(1.-k)+2.*inwards;
    vec3 p=rad*vec3(cos(a),h,sin(a));
    p.z*=.66;
    p.y+=.69*inwards;
    p+=vec3(.12*cos(k*51.+t),.21*sin(k*71.+t),0.)*(1.-pull);
    float wind=smoothstep(1.2,1.6,sec)*(1.-smoothstep(3.16,3.42,sec));
    if(sec>1.2) {
       float time=clamp((sec-1.2)/2.2,0.,1.);
       p=vec3(cos(a)*(1.+r),12.*h+4.-time*8.-b*wind*1.85,sin(a)*(1.+r));
    }
    vec4 v=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    float tails=max(smoothstep(.02,.71,pull),wind);
    fade=(b<.01?1.:tails*.60)*(1.-b);
    fade*=sec<1.2?(1.-smoothstep(.88,1.,pull))*(.33+pull+.38*charge):wind*.85;
    fade*=smoothstep(1.,4.,-v.z);
    col=mix(vec3(1.,.6,.145),vec3(.46,.68,1.),step(.86,k));
    col=mix(col,vec3(.53,.38,1.),smoothstep(.02,.18,sec)*(1.-smoothstep(.36,.55,sec)));
    gl_PointSize=clamp(px*(.013+k*k*.062)*(1.+charge*.65)/max(2.,-v.z),1.,49.);
  }`,`varying float fade;varying vec3 col;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);
    gl_FragColor=vec4(col,fade*exp(-d*4.));
  }`,additive),1);

 // Elliptical gold dust orbit below the floating object, in world space.
 const orbit=[],dust=[];
 for(let i=0;i<2400;i++){
   const band=randomize(),jitter=randomize(-1,1);
   orbit.push(randomize(0,tau),1.93+Math.pow(jitter,3)*.81+(band>.91?.28:0),-1.53+randomize(-.046,.046));
   dust.push(randomize(.009,.032),randomize(),randomize(),randomize());
 }
 points(parent,geom({position:orbit,props:dust}),shader(u,`
  attribute vec4 props;uniform float t,sec,px,charge;varying float light;
  void main(){
   float k=props.y,a=position.x+t*(.17+.37*k)+charge+max(0.,sec)*3.;
   float r=position.y*(1.-.54*smoothstep(.0,.99,sec));
   vec3 p=vec3(r*sin(a),position.z+.03*cos(4.*a+.51*t),r*cos(a));
   vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
   gl_PointSize=clamp(px*props.x/(-v.z),1.,6.);
   light=(.38+.36*cos(a*4.+t*.81))*(.75+charge)*(1.-smoothstep(.15,.92,sec));
  }`,`varying float light;void main(){vec2 uv=gl_PointCoord-.5;gl_FragColor=vec4(1.,.601,.17,light*exp(-dot(uv,uv)*18.));}`,additive),2);
}

// Each shaft is a tapered translucent volume emerging from a sampled point
// on the lid seam. Its local axis follows the box even as the camera banks.
export function shafts(box,u){
 const positions=[],info=[],uv=[],rng=random(40551);
 for(let j=0;j<172;j++){
  const side=j%4,corner=rng(-1.3,1.3),q=rng(),a=side*Math.PI/2;
  const x=1.358*Math.sin(a)+corner*Math.cos(a),z=1.358*Math.cos(a)-corner*Math.sin(a);
  const width=rng(.08,.77),k=rng(-.65,1.21),id=rng(1,45);
  for(const [h,v] of [[0,-1],[0,1],[1,-1],[0,1],[1,1],[1,-1]]){
    positions.push(x,.73,z);info.push(q,width,k,id);uv.push(h,v);
  }
 }
 const rays=new T.Mesh(geom({position:positions,props:info,uv}),shader(u,`
   attribute vec4 props;
   uniform float sec,t;
   varying vec2 f;varying float o;
   void main(){
    f=uv;
    float gain=smoothstep(.04,.38,sec)*(.53+.47*smoothstep(.4,.62,sec))*(1.-smoothstep(1.19,1.53,sec));
    float extra=smoothstep(.52,1.21,sec);
    vec3 p=position;
    p.y+=.14*smoothstep(0.,1.21,sec);
    vec3 dir=normalize(vec3(p.x,props.z,p.z));
    vec4 pt=modelViewMatrix*vec4(p,1.);
    vec3 V=normalize(mat3(modelViewMatrix)*dir);
    vec3 normal=normalize(cross(V,vec3(0.,0.,1.)));
    float len=(.26+props.x*4.)*(gain+.47*extra)*(.91+.09*sin(9.*t+props.w));
    pt.xyz+=V*uv.x*len+normal*uv.y*(.014+uv.x*props.y*gain);
    gl_Position=projectionMatrix*pt;
    o=(.14+.16*pow(props.x,3.))*(.86+.14*sin(24.*t+props.w))*gain;
   }`,`
   varying vec2 f;varying float o;uniform float sec;
   void main(){
     vec3 light=mix(vec3(.48,.34,1.),vec3(1.,.655,.19),smoothstep(.385,.53,sec));
     gl_FragColor=vec4(light,o*pow(1.-abs(f.y),1.62)*pow(1.-f.x,1.5));
   }`,{...additive,side:T.DoubleSide}));
 rays.frustumCulled=false;rays.renderOrder=20;box.add(rays);
}
