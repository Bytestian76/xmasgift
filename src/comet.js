import * as T from 'three';
import {random,geom,shader,points,additive,tau} from './util.js';
import {weave} from "./weave.js";
import {flight} from './lens.js';

function ribbon(scene,u){
 const position=[],tangent=[],props=[];
 const steps=484;
 // Build continuous camera-facing strips on the analytic path. A fine
 // filament within a soft falloff gives each ribbon a luminous hot edge.
 for(let strand=0;strand<6;strand++)for(let i=0;i<steps;i++){
   for(const [index,side] of [[0,-1],[0,1],[1,-1],[1,-1],[0,1],[1,1]]){
    const k=(i+index)/steps;
    const p=flight(k);
    const dir=flight(k+.0003).sub(flight(k-.0003)).normalize();
    position.push(p.x,p.y,p.z);tangent.push(dir.x,dir.y,dir.z);
    props.push(k,side,strand,strand===0?.131:strand===1?.33:.036);
   }
 }
 const mesh=new T.Mesh(geom({position,tangent,props}),shader(u,`
   attribute vec3 tangent;
   attribute vec4 props;
   uniform float lead,sec,story;
   varying vec4 v;
   void main(){
    float a=props.x,n=props.z;
    float d=lead-a;
    float flow=(1.-smoothstep(3.38,3.62,sec));
    float amp=flow*(1.-smoothstep(.01,.6,d))+.093*(1.-smoothstep(3.45,3.62,sec));
    float wave=sin(a*38.+n*1.69-story*7.)*.11+sin(a*61.+2.14*n+story*2.)*.044;
    vec3 base=position;
    vec4 p=viewMatrix*vec4(base,1.);
    vec3 axis=mat3(viewMatrix)*tangent;
    vec2 right=normalize(vec2(-axis.y,axis.x)+vec2(.00001));
    float width=props.w*mix(.18,1.,min(amp,1.));
    float separate=smoothstep(0.,.09,max(d,0.));
    float offset=n<1.5?0.:wave*(.76+.27*n)*separate;
    p.xy+=right*(props.y*width+offset);
    gl_Position=projectionMatrix*p;
    v=vec4(d,props.y,amp,n);
   }`,`
   varying vec4 v;
   void main(){
    if(v.x<0.||v.z<.002)discard;
    float profile=pow(1.-abs(v.y),v.w<.5?2.8:1.67);
    vec3 c=mix(vec3(1.,.37,.045),vec3(1.,.91,.49),profile);
    if(v.w>3.5)c=vec3(1.,.61,.21);
    float strength=(v.w<.5?1.4:v.w<1.5?.193:.70)*v.z;
    gl_FragColor=vec4(c,strength*profile);
   }`,{...additive,side:T.DoubleSide}));
 mesh.frustumCulled=false;mesh.renderOrder=8;
 scene.add(mesh);
}

function embers(scene,u){
 const position=[],cloud=[],props=[],rnd=random(802);
 for(let i=0;i<14300;i++){
   const k=rnd(),p=flight(k);
   const d=rnd()**2*2.8+.05, a=rnd(0,tau);
   position.push(p.x,p.y,p.z);
   cloud.push(d*Math.cos(a),rnd(-1.21,1.67),d*Math.sin(a));
   props.push(k,rnd(),rnd(.013,.069),rnd());
 }
 points(scene,geom({position,cloud,props}),shader(u,`
   attribute vec3 cloud;
   attribute vec4 props;
   uniform float story,sec,px;
   varying vec4 c;
   void main(){
     float k=props.x,id=props.y;
     float age=story-(1.2+2.2*k);
     float duration=.43+props.w*1.11;
     if(age<0.||age>duration){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
     float phase=age/duration;
     vec3 p=position+cloud*(age*.67+.032);
     p.y-=age*age*1.68;
     float sparkle=.5+.5*cos(42.*age+133.*id);
     float a=(1.-phase)*(.41+sparkle*.71);
     a*=1.-smoothstep(3.41,3.61,sec);
     vec4 view=viewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*view;
     a*=smoothstep(.27,1.13,-view.z);
     float dia=px*props.z*(.79+.37*sparkle)/max(.6,-view.z);
     gl_PointSize=clamp(dia,1.,38.);
     vec3 shade=mix(vec3(1.,.41,.045),vec3(1.,.965,.55),id);
     c=vec4(shade,a*min(1.,dia));
   }`,`
    varying vec4 c;
    void main(){
     vec2 p=gl_PointCoord*2.-1.;
     float r=dot(p,p);
     gl_FragColor=vec4(c.rgb,c.a*(exp(-r*4.)+.3*exp(-r*12.)));
    }`,additive),9);
}
function core(scene,u){
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),shader(u,`
    uniform vec3 target;
    uniform vec2 view;
    uniform float sec;
    varying vec2 v;
    varying vec3 tint;
    varying vec3 energy;
    void main(){
     vec4 focus=projectionMatrix*viewMatrix*vec4(target,1.);
     float aspect=view.x/view.y;
     vec2 screen=vec2(min(1.,1./aspect),min(1.,aspect));
     float born=smoothstep(.12,.55,sec);
     float rush=smoothstep(1.06,1.21,sec);
     float collapse=smoothstep(3.4,3.642,sec);
     float boom=smoothstep(3.645,3.68,sec)*(1.-smoothstep(3.68,4.09,sec));
     float flare=mix(.27,.57,rush)*(1.-.83*collapse)+1.53*boom;
     gl_Position=vec4(focus.xy/focus.w+position.xy*screen*flare,0.,1.);
     tint=mix(vec3(.45,.36,1.),vec3(1.,.56,.095),smoothstep(.38,.52,sec));
     energy=vec3(born*(1.-smoothstep(3.78,3.97,sec)),boom,rush);
     v=position.xy;
    }`,`
    uniform float story;
    varying vec2 v;varying vec3 tint;varying vec3 energy;
    void main(){
     float a=atan(v.y,v.x),d=length(v);
     float glows=exp(-d*4.7)*.73+exp(-d*14.)*.68;
     float rays=pow(abs(cos(2.*a)),86.)*.91+pow(abs(cos(5.*a+story*1.4)),27.)*.37;
     float beam=exp(-abs(v.y)*160.)*.61*exp(-abs(v.x)*2.);
     float inner=1.39*exp(-d*d*309.);
     vec3 col=tint*(glows+rays*exp(-5.*d)+beam)+vec3(1.,.957,.793)*inner;
     float exitBeat=smoothstep(1.02,1.22,story)*(1.-smoothstep(1.28,1.65,story));
     col=mix(col,1.08*(1.-exp(-col*.97)),exitBeat*.72);
     gl_FragColor=vec4(col*energy.x*(.64+.36*energy.z+energy.y)*(1.-smoothstep(.56,1.,d)),1.);
    }`,{...additive,depthTest:false}));
 quad.frustumCulled=false;quad.renderOrder=39;
 scene.add(quad);
}
function supernova(scene,u){
 const location=[],velocity=[],props=[],rng=random(10342);
 for(let i=0;i<4400;i++){
   const az=rng(0,tau),e=rng(-1,1),k=Math.sqrt(1-e*e),velocityScale=rng(2.,15.2);
   location.push(0,8.575,0);
   velocity.push(k*Math.cos(az)*velocityScale,e*velocityScale,k*Math.sin(az)*velocityScale);
   props.push(rng(),rng(.014,.085),rng(),rng(0,1.));
 }
 points(scene,geom({position:location,velocity,props}),shader(u,`
   attribute vec4 props;
   attribute vec3 velocity;
   uniform float sec,px;
   varying vec4 col;
   void main(){
     float age=clamp(sec-3.65,0.,2.);
     vec3 p=position+velocity*(1.-exp(-age*2.2))*.65;
     p.y-=age*age*1.92;
     vec4 v=viewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*v;
     gl_PointSize=clamp(px*props.y/max(.7,-v.z),1.,30.);
     float brightness=smoothstep(.002,.067,age)*(1.-smoothstep(.07,.39+props.x*1.56,age))*smoothstep(.48,1.46,-v.z);
     col=vec4(mix(vec3(1.,.58,.095),vec3(.95,.97,1.),props.z*props.z),brightness);
   }`,`
    varying vec4 col;
    void main(){vec2 p=gl_PointCoord*2.-1.;gl_FragColor=vec4(col.rgb,exp(-dot(p,p)*4.)*col.a);}
    `,additive),18);
}
// Expanding rings travel in 3D. The star shock front tilts into camera,
// whereas the final pair skims the snow beneath the tree.
function shock(scene,u,base,delay,tilt){
 const g=new T.RingGeometry(.73,1.16,220,7);
 const m=new T.Mesh(g,shader(u,`
   uniform float sec;
   varying vec3 p;
   void main(){
     float age=max(sec-${delay.toFixed(3)},0.);
     float r=1.-exp(-age*${base?"3.1":"4.7"});
     vec3 q=position*${base?"6.8":"8.85"}*r;
     vec4 v=modelViewMatrix*vec4(q,1.);
     gl_Position=projectionMatrix*v;
     p=vec3(position.xy,smoothstep(.0,.029,age)*(1.-smoothstep(.12,${base?"0.92":"0.81"},age)));
   }`,`
    varying vec3 p;
    void main(){
      float d=abs(length(p.xy)-1.);
      vec3 c=vec3(1.,.65,.21)*(.32*exp(-d*39.)+.96*exp(-d*314.));
      gl_FragColor=vec4(c,p.z);
    }`,{...additive,side:T.DoubleSide,depthTest:base}));
 m.rotation.order="YXZ";
 m.rotation.x=base?-Math.PI*.5:tilt;
 m.rotation.y=base?0:-1.;
 m.position.y=base?.067:8.575;m.renderOrder=14;m.frustumCulled=false;scene.add(m);
}
export function makeFlight(parent,u,small){
 const head=new T.Group(),nova=new T.Group(),base=new T.Group(),tail=new T.Group();
 parent.add(head,nova,base,tail);
 ribbon(tail,u);embers(tail,u);core(head,u);supernova(nova,u);
 shock(nova,u,false,3.65,.87);shock(nova,u,false,3.718,.22);
 shock(base,u,true,8.12,0);shock(base,u,true,8.42,0);
 const drawWeave=weave(parent,u,small);
 return sec=>{
   drawWeave(sec);
   tail.visible=sec<3.63;
   head.visible=sec>.06&&sec<3.99;
   nova.visible=sec>=3.65&&sec<5.65;
   base.visible=sec>=8.12&&sec<9.36;
 };
}
