import * as T from "three";
import {geom,shader,random,hash,additive,points} from "./util.js";
import {village} from "./village.js";
import {nightSky,farLens} from "./atmosphere.js";
import {lampGLSL} from "./lamps.js";

const mist={blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor};

// The lake shader below rejects z < -9.8 and the surface never rises above
// y = 0. Project that far edge as a line in clip space, including camera
// roll and off-axis framing. Keep a margin for waves and bilinear taps.
export function mirrorRows(camera,matrix,height){
 if(camera.position.y<=0||camera.position.z<=0)return height;
 const m=matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
 const bx=m[12]-9.8*m[8],by=m[13]-9.8*m[9],bw=m[15]-9.8*m[11];
 const x=by*m[3]-bw*m[1],y=bw*m[0]-bx*m[3],z=bx*m[1]-by*m[0];
 if(y<=.0001)return height;
 const edge=.5*(1+(Math.abs(x)-z)/y);
 return Math.max(0,Math.min(height,Math.ceil(height*edge)+8));
}

function ground(scene,u){
 const plane=new T.PlaneGeometry(125,75,48,72);
 plane.rotateX(-Math.PI*.5);plane.translate(0,0,-22);
 const mesh=new T.Mesh(plane,shader(u,`
 varying vec3 v;
 void main(){
   v=position;
   // Flat around the gifts so the mirror joins at the contact shadows.
   // A .286 slope was parallel to the hero viewing ray (6.3 / 22).
   // Keep a finite strip of shoreline in screen space for the fog blend.
   v.y-=max(-5.75-v.z,0.)*.10;
   gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
 }`,`
 varying vec3 v;
 uniform float t,burst,sec,shape;
 uniform vec2 size,styleMix;
 uniform sampler2D pool;
 ${lampGLSL}
 ${hash}
 float orbit(float d,float width,float aa){
   return exp(-abs(d)/(width+aa*.37))*width/(width+aa*.37);
 }
 void main(){
   vec2 p=v.xz;
   float r=length(p),aa=min(.3,fwidth(r));
   if(sec<=7.2||v.z< -9.8)discard;
   float n=noise(p*1.45),b=noise(p*6.);
   float bearing=atan(p.x,p.y);
   vec3 ice=mix(vec3(.033,.076,.153),vec3(.116,.205,.316),.62*n+.16*b);
   float circle=exp(-pow(abs(r-2.26)*.63,2.));
   float band=.5+.5*sin(bearing*10.+b);
   vec3 spill=mix(vec3(.59,.342,.089),lampRGB()*.59,customLight.w);
   ice+=spill*circle*(.49+.18*band+.34*n)*(1.-burst);
   ice*=mix(.32+.68*smoothstep(.82,3.15,r+.24*n),1.,burst);
   ice+=burst*vec3(.53,.073,.106)*exp(-length(p*vec2(.54,1.)))*(.94+.17*sin(t*4.5));
   ice+=burst*vec3(.29,.027,.06)*exp(-abs(p.x)*1.2)*smoothstep(2.,4.,p.y)*(.57+.43*sin(p.y*27.+b*4.));
   ice*=mix(.97,.49,smoothstep(3.1,7.2,p.y));
   vec2 uv=gl_FragCoord.xy/size;
   vec2 film=uv*vec2(size.x/size.y,1.)*900.;
   // Long horizontal capillary waves. Offsets are in image pixels so
   // DPR or a wider frustum cannot turn the surface into mosaic tiles.
   float swell=noise(film*vec2(.009,.171)+vec2(.09,-.38)*t);
   float silk=noise(film*vec2(.057,.61)+vec2(-.26,.18)*t+.42*swell);
   float line=.58*swell+.42*silk;
   float shore=smoothstep(2.28,6.9,r);
   float thaw=smoothstep(7.78,8.76,sec-.27*smoothstep(2.,8.,r));
   float strength=thaw;
   vec3 ray=normalize(cameraPosition-v);
   float fresnel=pow(1.-clamp(ray.y,0.,1.),4.);
   float mirror=strength*mix(smoothstep(.84,2.63,r),1.,burst);
   if(mirror>.001){
     vec2 px=1./size;
     vec2 bend=vec2((swell-.5)*2.9+(silk-.5)*2.2,(line-.5)*1.68)*(.48+shore*3.75);
     vec2 pos=uv+bend*px;
     vec2 blur=px*vec2(.78,.21)*(.51+4.1*shore);
     vec3 refl=texture2D(pool,pos).rgb*.54;
     refl+=(texture2D(pool,pos-blur).rgb+texture2D(pool,pos+blur).rgb)*.23;
     float clarity=mirror*(.67+.36*fresnel)*(1.-.42*shore);
     clarity*=mix(1.,.89,burst*(1.-smoothstep(3.,6.,r)));
     ice=ice*(1.-clarity*.59)+refl*clarity*(.94+.25*line);
   }
   ice+=vec3(.053,.084,.113)*(line-.45)*(.62+fresnel);
   float shimmer=sin(bearing*3.-t*.54+r*.6);
   float dist=r+.026*shimmer+.019*(silk-.5);
   // Dim glints over blue ice do not cross the highlight threshold of
   // the final colour pass. Give those lines their own matching pigment.
   float glint=orbit(dist-3.29,.027,aa)*.64+orbit(dist-4.16,.052,aa)
              +orbit(dist-4.29,.013,aa)*.61+orbit(dist-5.36,.026,aa)*.53;
   glint+=exp(-abs(dist-4.18)*5.8)*.22;
   vec3 gold=vec3(1.,.624,.193);
   vec3 pigment=gold+styleMix.x*(vec3(.24,.739,1.)-gold)+styleMix.y*(vec3(1.,.44,.636)-gold);
   pigment=mix(pigment,vec3(1.,.277,.248),shape*.87);
   pigment=mix(pigment,lampRGB(),customLight.w);
   float beat=pow(.5+.5*sin(t*4.5),4.);
   float echo=fract(t*.3581+.25);
   glint+=shape*(orbit(dist-1.76-.125*beat,.034,aa)*.86+
       orbit(dist-.28-echo*4.9,.052,aa)*sin(echo*3.14159));
   // Rings of suspension bubbles and hairline facets embedded in the ice.
   float cells=abs(fract(bearing*15.278875+.5)-.5);
   glint+=orbit(r-4.62,.024,aa)*(.18+1.34*(1.-smoothstep(.028,.139,cells)));
   float vein=abs(sin(p.x*3.5+p.y*1.4+3.5*n+noise(p*2.)));
   float edgeIce=smoothstep(3.88,8.8,r)*(.42+.58*b);
   ice+=edgeIce*vec3(.112,.24,.317)*(.22+.57*n*n+.28*exp(-vein*27.));
   // Windblown snow softens the outside shore into one continuous bank.
   float shelf=length(p*vec2(1.,.901))+1.35*noise(p*.49)+.42*n+.13*b;
   float powder=smoothstep(8.24,10.62,shelf);
   vec3 drift=vec3(.155,.25,.355)*(.40+.41*noise(p*.64)+.23*n+.09*b);
   ice=mix(ice,drift,powder);
   ice+=pigment*glint*strength*(.39+.19*shimmer)*(.41+1.22*silk);
   vec2 grid=p*vec2(15.4,22.);
   float id=hash21(floor(grid));
   vec2 speck=fract(grid)-.5;
   float facets=smoothstep(.978,1.,id)*exp(-dot(speck,speck)*15.);
   ice+=mix(vec3(.38,.64,.94),vec3(.98,.74,.32),circle)*facets*(1.-.83*powder)*
     (.49+.39*sin(t*1.7+id*753.))*(.54+.46*strength);
   float mist=noise(p*vec2(.48,.59)+vec2(t*.088,0.));
   float bank=-p.y+.67*mist+.48*sin(.97*p.x+.75*mist);
   ice=mix(ice,vec3(.158,.276,.394),smoothstep(2.03,7.86,bank)*(.44+.54*mist));
   ice+=(hash21(gl_FragCoord.xy)-.5)*.016;
   float reveal=smoothstep(7.2,8.4,sec-.24*smoothstep(0.,14.,r)-.06*n);
   gl_FragColor=vec4(ice,reveal*(1.-smoothstep(4.9,8.78,bank)));
 }`,{side:T.FrontSide,transparent:true}));
 mesh.frustumCulled=false;mesh.renderOrder=-40;scene.add(mesh);
}

function forest(scene,u){
 const rnd=random(1255623),position=[],color=[];
 // Several ranks at actual depths, with irregular stepped boughs.
 for(let layer=0;layer<4;layer++){
   for(let i=0;i<145;i++) {
     const x=rnd(-32,27),z=-8.2-layer*5.4-rnd(0,4);
     const h=(rnd(.66,2.66)+.24*layer)*(.91+.23*Math.cos(x*1.23)+.16*Math.sin(x*6.3));
     const blue=rnd(.83,1.13);
     const col=[.024+.022*layer,.069+.036*layer,.135+.044*layer].map(n=>n*blue);
     const base=(z+4)*.286;
     for(let k=0;k<17;k++){
       const y=base+h*(k/17-.04);
       const w=h*(.181-.0098*k)*rnd(.59,1.18);
       const top=base+h*Math.min(1.,k/17+.29-.011*k);
       const shift=rnd(-.06,.06)*w;
       for(let j=0;j<2;j++){
         let a=j===0?-1:1;
         const tip=x+a*w*rnd(.76,1.17),drop=y-w*rnd(.06,.53);
         const knee=x+(tip-x)*.7, bend=drop+.29*w;
         position.push(x+shift,top,z,x,y-w*.22,z,knee,bend,z,
             x,y-w*.22,z,tip,drop,z,knee,bend,z);
         const lit=col.map(v=>v*rnd(1.24,1.66));
         color.push(...col,...col,...lit,...col,...col,...lit);
       }
     }
   }
 }
 const mesh=new T.Mesh(geom({position,color}),shader(u,`
 uniform float sec;
 attribute vec3 color; varying vec3 c; varying float y,visibility;
 void main(){
   c=color;y=position.y-(position.z+4.)*.286;
   float delay=.24*(1.-smoothstep(8.,27.,-position.z));
   visibility=smoothstep(7.41,8.36,sec-delay);
   gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
 }`,`
 varying vec3 c; varying float y,visibility;
 void main(){
   if(visibility<=0.)discard;
   gl_FragColor=vec4(mix(vec3(.115,.208,.326),c,smoothstep(.05,1.61,y)),visibility);
 }`,{...mist,side:T.DoubleSide}));
 mesh.renderOrder=-49;
 scene.add(mesh);
}

function flakes(scene,u){
 const position=[],props=[],rnd=random(4290);
 // Keep stars optically independent of the defocused village lamps.
 const emit=(x,y,z,s,i)=>{position.push(x,y,z);props.push(s,i,rnd(0,100),rnd())};
 for(let i=0;i<3550;i++)emit(rnd(-44,44),rnd(1.2,21),rnd(-29,-19),.024+.131*rnd()**4,0);
 for(let i=0;i<1590;i++)emit(rnd(-19,19),rnd(-1,16),rnd(-14,11),rnd(.032,.098),1);
 for(let i=0;i<65;i++)emit(rnd(-6,6),rnd(1,10),rnd(8,14),rnd(.036,.12),4);
 for(let i=0;i<1200;i++)emit(rnd(-13,13),.033,rnd(-3,9),rnd(.018,.065),3);
 for(let i=0;i<1750;i++)emit(rnd(-19,19),rnd(-1,16),rnd(-14,11),rnd(.048,.122),5);
 points(scene,geom({position,props}),shader(u,`
 attribute vec4 props;
 uniform float t,px,wind,sec,snowLevel;
 varying vec4 v;
 void main(){
   vec3 p=position;float k=props.y;float f=props.z;
   if((k==5.&&snowLevel<2.)||((k==1.||k==4.)&&snowLevel<1.)){
     gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;v=vec4(0.);return;
   }
   if(k==5.)k=1.;
   if(k==1.||k==4.){
     p.y=mod(p.y-(.22+props.w*.55)*t,16.)-.3;
     p.x+=.37*sin(.69*t+f)+.15*cos(p.y*2.+f)+.3*sin(.27*t)+wind*(.18+props.w*.38);
     p.z+=.53*cos(.3*t+f);
   }
   vec4 view=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*view;
   float radius=props.x*px/(-view.z);
   gl_PointSize=clamp(radius,1.,80.);
   float blink=.65+.35*cos(t*(.43+props.w*1.5)+f);
   // Distant stars carry through the sky dissolve. Snow begins at the
   // treeline, then reaches the lens as the last cottage windows light.
   float reveal=smoothstep(7.2,8.42,sec-.28*props.w);
   if(k==1.)reveal=smoothstep(7.72,8.56,sec-.45*props.w);
   if(k==0.){
     // Match the aurora's celestial sphere, ignoring lens shift and
     // camera translation. Stars can only occupy the upper hemisphere.
     vec3 d=normalize(vec3(p.x,p.y-1.2,p.z));
     vec3 sky=mat3(viewMatrix)*d;
     gl_Position=vec4(projectionMatrix[0][0]*sky.x,projectionMatrix[1][1]*sky.y,-.9999*sky.z,-sky.z);
     reveal*=smoothstep(.004,.099,d.y);
   }
   if(k==3.)reveal=smoothstep(7.56,8.39,sec-.31*props.w);
   if(k==4.)reveal=smoothstep(8.08,8.85,sec-.36*props.w);
   v=vec4(k,blink,props.w,min(radius,1.)*reveal*smoothstep(.36,1.68,-view.z));
 }`,`
 varying vec4 v;
 void main(){
   vec2 uv=gl_PointCoord*2.-1.;
   float d=length(uv);
   if(d>=1.)discard;
   float alpha=exp(-d*d*4.)*v.y;
   vec3 c=vec3(.74,.862,1.);
   float type=floor(v.x+.5);
   if(type==0.||type==3.){
     alpha*=.7;
     if(v.z>.942)alpha+=(exp(-abs(uv.x*uv.y)*44.)*.51)*(1.-d)*v.y;
   }
   if(type==1.)alpha*=.25+.62*v.z;
   if(type==0.)c=mix(vec3(.55,.72,1.),vec3(.99,.93,.78),v.z);
   if(type==4.)alpha*=.23;
   gl_FragColor=vec4(c,alpha*v.w);
 }`,additive),4);
}
export function winter(scene,u,small){
 const far=new T.Scene();
 const air={...u,farHeight:{value:0}};
 nightSky(far,air);forest(far,air);village(far,air);
 ground(scene,u);flakes(scene,u);
 return farLens(scene,far,air,small);
}
