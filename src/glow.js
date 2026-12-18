import * as T from 'three';
import {shader} from './util.js';
import {lampGLSL} from './lamps.js';

// A highlight pyramid in display space. The input comes directly from the
// current 3D frame. No pre-baked lighting, background, or screen sprites.
export function createGlow(renderer,packages,u,iosWeChat=false){
 const viewport=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const screen=new T.Scene();
 const quad=new T.Mesh(new T.PlaneGeometry(2,2));
 screen.add(quad);
 // Keep full MSAA depth testing for the 3D scene. Bloom and the final quad
 // read only the resolved colour, so depth need not be copied afterwards.
 const source=new T.WebGLRenderTarget(8,8,{depthBuffer:true,resolveDepthBuffer:!iosWeChat,
   samples:Math.min(4,renderer.capabilities.maxSamples)});
 const levels=[2,4,8,16,32].map(()=>new T.WebGLRenderTarget(8,8,{depthBuffer:false}));
 const vertex=`varying vec2 f;void main(){f=uv;gl_Position=vec4(position.xy,0.,1.);}`;
 const customLight=u.customLight??{value:new T.Vector4(0,0,0,0)};
 const box=shader({image:{value:null},offset:{value:new T.Vector2()},cut:{value:0},customLight,sec:u.sec},
 vertex,`
 varying vec2 f;uniform sampler2D image;uniform vec2 offset;uniform float cut;
 uniform vec4 customLight;uniform float sec;
 void main(){
  vec2 x=vec2(offset.x,0.),y=vec2(0.,offset.y);
  vec3 glow=texture2D(image,f).rgb*4.;
  glow+=texture2D(image,f-x-y).rgb+texture2D(image,f+x+y).rgb;
  glow+=texture2D(image,f+x-y).rgb+texture2D(image,f-x+y).rgb;
  glow*=.125;
  if(cut>.5){
    float l=dot(glow,vec3(.41,.46,.13));
    // Allow saturated blue and red bulbs through the bloom threshold.
    float peak=max(max(glow.r,glow.g),glow.b);
    l=mix(l,max(l,.82*peak),customLight.w*smoothstep(3.6,3.98,sec));
    glow*=smoothstep(.43,.915,l);
  }
  gl_FragColor=vec4(glow,1.);
 }`,{depthTest:false,depthWrite:false});
 const combine=shader({sec:u.sec,styleMix:u.styleMix,customLight,center:u.center,baseMap:{value:source.texture},a:{value:levels[1].texture},b:{value:levels[2].texture},c:{value:levels[3].texture},d:{value:levels[4].texture}},vertex,`
 varying vec2 f;uniform sampler2D baseMap,a,b,c,d;
 uniform float sec;
 uniform vec2 styleMix,center;
 ${lampGLSL}
 float pulse(float t,float rise,float width){
   return smoothstep(t-rise,t,sec)*(1.-smoothstep(t,t+width,sec));
 }
 void main(){
  vec4 sampled=texture2D(baseMap,f);
  vec3 rgb=sampled.rgb;
  vec3 halo=.16*texture2D(a,f).rgb+.24*texture2D(b,f).rgb+.33*texture2D(c,f).rgb+.39*texture2D(d,f).rgb;
  float rush=smoothstep(1.14,1.33,sec)*(1.-smoothstep(3.17,3.4,sec));
  if(rush>.0){
    vec2 delta=(center-f)*.0075;
    vec3 streak=vec3(0.);
    for(int j=1;j<=10;j++)streak+=texture2D(baseMap,f+delta*float(j)).rgb;
    rgb=mix(rgb,streak*.118,rush*smoothstep(.08,.75,length(f-center))*.69);
  }
  float radiant=pulse(1.214,.062,.193)*.34+pulse(3.686,.038,.185)*.68;
  float blue=pulse(.284,.21,.22);
  halo*=.86+.14*smoothstep(1.28,1.63,sec);
  // The gift always keeps its black and gold finish. After launch, let
  // the lamps' own spectrum pass through the highlight pyramid.
  float custom=customLight.w*smoothstep(1.32,1.83,sec);
  vec3 filterColor=mix(vec3(.97,.70,.395),vec3(.46,.43,1.),blue);
  filterColor=mix(filterColor,vec3(.81),custom);
  rgb+=halo*filterColor*(1.-rgb*.83);
  rgb+=vec3(.6,.32,.057)*pulse(.495,.061,.14)*(.3+length(halo));
  rgb=mix(rgb,vec3(1.,.947,.802),radiant*(1.-.53*length(f-center)));
  float shade=smoothstep(.011,.24,rgb.r-rgb.b)*smoothstep(.12,.84,sampled.a);
  vec3 frost=vec3(.73*rgb.b+.245*rgb.g,.7*rgb.r+.3*rgb.g,rgb.r*1.16);
  vec3 rose=vec3(rgb.r*1.08,.68*rgb.g+.19*rgb.b,mix(rgb.b,rgb.r,.64));
  vec3 tinted=rgb*(1.-styleMix.x-styleMix.y)+styleMix.x*frost+styleMix.y*rose;
  // The comet is baked in amber. Only translate that warm component
  // until the actual 3D emitters take over. No colour wash over the lake,
  // the village windows or the author's chosen ornaments.
  float flight=custom*(1.-smoothstep(3.51,3.84,sec));
  if(flight>0.){
    vec3 streak=vec3(rgb.b)+lampRGB()*max(.0,rgb.r-rgb.b);
    tinted=mix(tinted,streak,flight);
  }
  rgb=mix(rgb,tinted,shade*smoothstep(1.22,1.69,sec));
  // Subdue the last cropped glints of the dissolving coffer as it
  // passes the bottom of the frame. Never mask the emerging meteor.
  float edge=smoothstep(1.60,1.81,sec)*(1.-smoothstep(1.95,2.18,sec));
  rgb=mix(rgb,vec3(.012,.017,.05),edge*(1.-smoothstep(0.,.165,f.y))*.97);
  rgb*=1.-.62*dot(f-.5,f-.5);
  gl_FragColor=vec4(rgb,1.);
 }`,{depthTest:false,depthWrite:false});
 // Built-in standard materials light the metallic ribbon geometry in linear space.
 packages.traverse(obj=>{
   if(obj.material)obj.material.onBeforeCompile=s=>{
     s.uniforms.timeOfReveal=u.sec;
     s.vertexShader="attribute vec3 parcel;uniform float timeOfReveal;\n"+s.vertexShader.replace("#include <begin_vertex>",`
       #include <begin_vertex>
       float stepUp=smoothstep(0.,.495,timeOfReveal-8.063-parcel.z);
       float grow=stepUp+.181*sin(3.1415926*stepUp);
       transformed.xz=parcel.xy+(transformed.xz-parcel.xy)*grow;
       transformed.y*=grow;
     `);
     s.fragmentShader=s.fragmentShader.replace('#include <colorspace_fragment>','gl_FragColor = sRGBTransferOETF(gl_FragColor);');
   };
 });
 return {
   releaseBuffers(){
     source.dispose();
     for(const level of levels)level.dispose();
   },
   resize(w,h){
     source.setSize(w,h);
     for(const target of levels){
       w=Math.max(1,w>>1);h=Math.max(1,h>>1);target.setSize(w,h);
     }
   },
   paint(scene,camera) {
     renderer.setRenderTarget(source);renderer.render(scene,camera);
     quad.material=box;
     let from=source;
     for(const target of levels) {
       box.uniforms.image.value=from.texture;
       box.uniforms.cut.value=from===source?1:0;
       box.uniforms.offset.value.set(.93/from.width,.93/from.height);
       renderer.setRenderTarget(target);renderer.render(screen,viewport);
       from=target;
     }
     quad.material=combine;
     renderer.setRenderTarget(null);renderer.render(screen,viewport);
   }
 };
}
