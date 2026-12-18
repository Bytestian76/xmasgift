import * as T from "three";
import {geom,shader,points,additive,random} from "./util.js";
import {lampGLSL} from "./lamps.js";

// Points with a diffraction cross, tied to the branch tips instead of to
// the viewport. The flares vanish behind baubles on the back of the fir.
export function twinkle(tree,u,tips){
 const position=[],props=[],rng=random(206);
 for(let i=3;i<tips.length;i+=7){
  const p=tips[i];
  position.push(p.x,p.y,p.z);
  props.push(rng(0,28),rng(.24,.58),rng(1.23,2.43),rng());
 }
 points(tree,geom({position,props}),shader(u,`
   uniform float t,px,burst,sec,lightMode;attribute vec4 props;varying float glow;
   void main(){
     vec4 eye=modelViewMatrix*vec4(position,1.);
     gl_Position=projectionMatrix*eye;
     glow=pow(max(0.,sin(props.z*t+props.x)),22.)*(1.-smoothstep(.0,.24,burst));
     if(lightMode==1.||lightMode==3.)glow=0.;
     if(lightMode==2.)glow*=1.+sin(position.y*4.-t*4.);
     float tier=clamp((8.1-position.y)/7.1,0.,1.);
     glow*=smoothstep(.0,.23,sec-max(5.92+2.07*tier,8.26-2.95*tier));
     gl_PointSize=max(1.,props.y*px/(-eye.z)*sqrt(glow));
   }`,`
   varying float glow;
   ${lampGLSL}
   void main(){
     vec2 p=gl_PointCoord*2.-1.;
     float radius=length(p);
     float crossLight=exp(-abs(p.x*p.y)*145.)*max(0.,1.-radius);
     vec3 light=mix(vec3(1.,.79,.37),mix(lampRGB(),vec3(1.),.28),customLight.w);
     gl_FragColor=vec4(light,glow*(crossLight+exp(-radius*6.)*.8));
   }`,additive),7);
}

export function heavens(scene,u,canvas){
 const rng=random(934),position=[],props=[];
 for(let j=0;j<3;j++){
   for(let i=0;i<244;i++){
     position.push(i/244,j,rng(-1,1));
     props.push(rng(),rng(),rng(),rng());
   }
 }
 // Three sparsely timed shooting stars. Dust released by each meteor
 // fans out and decays, with shorter, colder streaks closer to the horizon.
 points(scene,geom({position,props}),shader(u,`
   uniform float t,px,sec;
   uniform vec2 view;
   attribute vec4 props;
   varying vec2 light;
   void main(){
    float k=position.x,id=position.y;
    float elapsed=mod(t+id*9.46+26.2,28.38);
    float progress=elapsed/(1.97-id*.28);
    float life=smoothstep(.0,.3,progress)*(1.-smoothstep(.54,1.,progress));
    float offset=progress-.44*k;
    float len=.43-.05*id;
    vec2 pos=vec2(.665+.21*cos(3.3*id+1.2),.94-id*.018);
    pos+=vec2(-len,len*-.52)*offset*vec2(view.y/view.x,1.);
    pos.y+=position.z*k*k*.011*props.x;
    gl_Position=vec4(pos*2.-1.,.999,1.);
    vec2 focal=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec3 ray=normalize(vec3(gl_Position.xy/focal,-1.)*mat3(viewMatrix));
    life*=smoothstep(.008,.068,ray.y);
    gl_PointSize=clamp(px*(k<.001?.255:.019+.047*props.z)/18.,1.,48.);
    light=vec2(smoothstep(7.48,8.97,sec)*life*(1.-k)*(1.-k),step(.001,k));
   }`,`
   varying vec2 light;
   void main(){
     vec2 p=gl_PointCoord*2.-1.;
     float d=length(p);
     float a=exp(-d*5.)+(1.-light.y)*max(0.,1.-d)*exp(-abs(p.x*p.y)*126.);
     gl_FragColor=vec4(.94,.95,1.,a*light.x);
   }`,{...additive,depthTest:false}),2);
 const size=320;
 const trail=geom({position:new Float32Array(size*3),props:new Float32Array(size*4)});
 const origin=trail.attributes.position,attr=trail.attributes.props;
 origin.setUsage(T.DynamicDrawUsage);attr.setUsage(T.DynamicDrawUsage);
 let lastX,lastY,stamp=0;
 const reduce=matchMedia("(prefers-reduced-motion: reduce)");
 const cursor=points(scene,trail,shader(u,`
   uniform float t,px;uniform vec2 view;
   attribute vec4 props;
   varying float opacity;
   void main(){
     float age=max(0.,t-position.z);
     vec2 coord=position.xy+vec2(props.x,props.y)*age+vec2(0.,-.11)*age*age;
     gl_Position=vec4(coord*2.-1.,0.,1.);
     opacity=props.z>0.&&t>=position.z?1.-smoothstep(0.,props.z,age):0.;
     gl_PointSize=max(1.,props.w*px/18.*opacity);
   }`,`
     varying float opacity;
     ${lampGLSL}
     void main(){
       vec2 p=gl_PointCoord*2.-1.;
       float r=length(p);
       float a=exp(-r*4.)+max(0.,1.-r)*exp(-abs(p.x*p.y)*87.)*.76;
       gl_FragColor=vec4(mix(vec3(1.,.703,.29),lampRGB(),customLight.w),a*opacity);
     }`,{...additive,depthTest:false}),9);
 cursor.visible=false;
 reduce.addEventListener?.("change",()=>{cursor.visible=false;origin.array.fill(0);attr.array.fill(0);});
 const draw=e=>{
   if(reduce.matches||u.sec.value<10.02)return;
   const w=u.view.value.x,h=u.view.value.y;
   const x=e.clientX,y=e.clientY;
   const down=e.type==="pointerdown";
   const len=lastX==null?0:Math.hypot(x-lastX,y-lastY);
   const count=down?36:Math.min(18,Math.ceil(len/3));
   if(down||len>180){lastX=x;lastY=y}
   for(let i=0;i<count;i++){
     const k=down?1:i/count;
     const d=down?109:29;
     origin.setXYZ(stamp,(x*k+lastX*(1-k))/w,1-(y*k+lastY*(1-k))/h,u.t.value);
     attr.setXYZW(stamp,rng(-d,d)/w,rng(-d,d)/h,rng(.23,.76),rng(.05,.18));
     stamp=(stamp+1)%size;
   }
   origin.needsUpdate=attr.needsUpdate=true;
   cursor.visible=true;
   lastX=x;lastY=y;
 };
 canvas.addEventListener("pointerdown",draw);
 canvas.addEventListener("pointermove",draw);
 canvas.addEventListener("pointerleave",()=>lastX=null);
}
