import * as T from "three";
import {shader,polar,tau} from "./util.js";
import {treeRadius} from "./profiles.js";
import {autoOrnaments,enamelRGB,pinHeight,pinOffset,pinSize} from "./trimmings.js";
import {jewellery} from "./jewellery.js";
import {lampGLSL} from "./lamps.js";
import {DEFAULT_DESIGN} from "../shared/design.js";

export {pinSize};
export function pinPosition(pin,model){
  const y=pinHeight(pin);
  return polar(pin.a*tau/360,treeRadius(y,model)+pinOffset(pin),y);
}

function hangingShader(u){
 return shader(u,`
   attribute vec3 cut;attribute vec4 aParams,enamel;
   uniform float burst,t,sec;
   varying vec3 n,l,c;
   varying vec4 v,paint;
   void main(){
     v=aParams;
     mat3 orient=mat3(instanceMatrix);
     vec3 center=instanceMatrix[3].xyz;
     vec3 delta=orient*position;
     n=normalize(normalMatrix*orient*normal);
     l=position;
     c=cut;paint=enamel;
     float a=aParams.x;
     float fly=burst*(.64+.36*sin(a*47.));
     center+=vec3(sin(a*13.1),sin(a*75.21)*.8+.41,cos(a*13.1))*fly*4.;
     float delay=.23*fract(aParams.x*13.13);
     float tier=clamp((8.1-v.w)/7.1,0.,1.);
     // The two fronts meet in the centre. Never hang metal in mid-air.
     float ready=max(5.92+2.07*tier,8.26-2.95*tier);
     float appear=smoothstep(.0,.36,sec-ready-delay);
     v.w=sin(appear*3.14159);
     center.xz*=appear+.14*sin(appear*3.14159);
     delta*=(1.-smoothstep(.14,.87,burst))*(appear+.25*sin(appear*3.14159));
     gl_Position=projectionMatrix*modelViewMatrix*vec4(center+delta,1.);
   }`,`
   varying vec3 n,l,c;
   varying vec4 v,paint;
   uniform float t;
   float shine(vec3 norm,vec3 dir,float power){
     return pow(max(0.,dot(norm,normalize(dir))),power);
   }
   void main(){
     vec3 N=normalize(n);
     int finish=int(c.g+.5);
     if(finish==3 && N.z<0.)N=-N;
     float h=N.y*.5+.5;
     float facing=clamp(N.z,0.,1.);
     float fresnel=pow(1.-facing,2.);
     vec3 brass=vec3(1.,.613,.136);
     vec3 tint=paint.rgb;
     if(finish==2)tint=brass;
     if(finish==0&&v.z>.56&&v.y==1.){
        float band=abs(l.y-.053*sin(atan(l.z,l.x)*13.));
        if(band<.025||abs(abs(l.y)-.151)<.016)tint=vec3(1.,.76,.28);
     }
     if(finish==4){
       float stripe=abs(fract(c.b)-.5);
       vec3 sugar=tint.b>.60&&tint.g>.79?brass:vec3(1.,.978,.867);
       tint=mix(tint,sugar,smoothstep(.19,.24,stripe));
       tint=mix(tint,paint.rgb,1.-smoothstep(.025,.051,abs(stripe-.36)));
     }
     if(finish==6){
       if(l.y<-.496||abs(l.y+.314)<.039||abs(l.y+.22)<.016)tint=brass;
       if(l.y>.289&&l.y<.331)tint=vec3(1.,.76,.28);
     }
     vec3 refl=reflect(vec3(0.,0.,-1.),N);
     float softbox=shine(N,vec3(-.46,.52,.82),51.);
     float sun=shine(N,vec3(-.40,.43,.83),215.);
     float bounce=shine(N,vec3(.71,-.24,.69),22.);
     float glint=shine(N,vec3(.39,.31,.72),102.);
     float lit=.20+.73*h+.33*max(0.,N.x*.64-N.y*.76);
     float trees=.5+.5*cos(atan(refl.x,refl.z)*21.+refl.y*7.);
     lit+=.20*(1.-smoothstep(.025,.35,abs(refl.y+.17)))*(.51+.49*trees);
     vec3 ink=tint*(lit-.22*exp(-abs(refl.y)*5.));
     ink+=vec3(.21,.34,.52)*fresnel*max(h,.28);
     ink+=vec3(1.,.74,.50)*bounce*.64;
     ink+=vec3(1.,.92,.77)*(.53*softbox+1.85*sun+.71*glint);
     ink+=tint*pow(max(-refl.y,0.),6.)*.42;
     if(finish==1||finish==5){
       vec3 body=tint;
       if(v.y>4.5&&paint.a>.5)body=vec3(.90,.51,.13);
       ink=body*(.6+.72*h+.34*N.x)*c.r;
       ink+=vec3(1.,.73,.33)*shine(N,vec3(.59*sin(t*.7),.24,.85),8.);
       ink+=vec3(.43,.27,.08)*pow(1.-min(1.,length(l.xy)),3.);
       if(finish==5){
         float bend=sin(11.*refl.x-6.*refl.y);
         ink+=vec3(.14+.14*bend,.17,.14-.14*bend)*(.4+fresnel);
         ink+=vec3(.59,.91,1.)*shine(N,vec3(-.65,.2,.8),16.);
       }
     }
     if(finish==3){
       // Red velvet has a broad, soft pile sheen. The piping and clasp
       // stay metallic even where the outer ribbon turns away from us.
       float hem=smoothstep(.857,.94,abs(c.b));
       float nap=shine(N,vec3(-.61,.37,1.),12.);
       vec3 cloth=tint*(.376+.57*h+.25*nap-.076*cos(52.*c.b));
       cloth+=vec3(1.,.687,.57)*(.249*nap+.27*fresnel);
       ink=mix(cloth,brass*(.81+.29*h)+vec3(.51,.44,.34)*nap,hem);
     }
     if(finish==6){
       float stripe=pow(max(0.,.5+.5*sin(refl.x*7.+refl.y)),5.);
       ink+=tint*(.23*stripe+.17*fresnel);
       if(N.z<0.)ink*=.41;
     }
     ink+=v.w*vec3(.95,.64,.24);
     // Opaque pass. Alpha masks the later light-theme grade. A pin keeps
     // the exact enamel selected by its author, even on a blue-lit tree.
     gl_FragColor=vec4(ink,paint.a);
   }`,{side:T.DoubleSide});
}

function makeTopper(group,u,kind){
 const star=new T.Mesh(jewellery(kind,true),shader({...u,crown:{value:kind==="snow"?1:kind==="heart"?2:0}},`
   attribute vec3 cut;
   varying vec3 N;varying float c; varying vec3 p;
   void main(){
    N=normalMatrix*normal;c=cut.r;p=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,`
   varying vec3 N; varying float c; varying vec3 p;
   uniform float t,crown;
   ${lampGLSL}
   void main(){
    vec3 n=normalize(N);
    vec3 key=normalize(vec3(.54*sin(.83*t),.49,1.));
    float a=pow(max(0.,dot(n,key)),9.);
    float light=c*(.73+n.y*.31+n.x*.27)+.19*a;
    vec3 col=mix(vec3(.63,.19,.024),vec3(1.,.82,.32),smoothstep(.23,.95,light));
    col+=vec3(1.,.89,.58)*(.24*a+.042+.15*pow(1.-min(1.,length(p.xy)),2.));
    if(c>1.08)col=vec3(1.,.928,.61);
    if(crown>.5&&crown<1.5){
      col=mix(vec3(.21,.436,.692),vec3(.934,.985,1.),smoothstep(.18,1.09,light));
      col+=vec3(.37,.61,.85)*a*.27;
    }
    if(crown>1.5&&c<1.08){
      col=mix(vec3(.46,.005,.058),vec3(1.,.168,.246),smoothstep(.24,.88,light));
      col+=vec3(.58,.784,.661)*pow(a,2.)*.77;
      col+=vec3(.26,.104,.05)*pow(1.-min(1.,length(p.xy)),2.);
    }
    if(crown<1.5 && customLight.w>0.){
      // Preserve the cuts, the amber pin-light and the bright bevel. The
      // faceted heart is ruby enamel and stays independent of the lamps.
      vec3 gem=lampRGB();
      float face=smoothstep(.18,1.1,light);
      vec3 crystal=gem*(.41+.60*face);
      crystal=mix(crystal,vec3(1.),.31*a+.13*face);
      if(c>1.08)crystal=mix(gem,vec3(1.),.75);
      col=mix(col,crystal,customLight.w);
    }
    gl_FragColor=vec4(col,crown>1.5?0.:1.);
   }`,{side:T.DoubleSide}));
 star.position.y=8.575;star.scale.setScalar(.605);
 group.add(star);
 return star;
}

export function ornaments(group,u,design=DEFAULT_DESIGN){
 const {model,pins,palette}=design;
 const arranged=autoOrnaments(design,y=>treeRadius(y,model));
 const bins=new Map();
 function add(item,position,pin=-1){
   if(!bins.has(item.kind))bins.set(item.kind,[]);
   bins.get(item.kind).push({item,position,pin});
 }
 for(const item of arranged)add(item,polar(item.a,item.radius,item.y));
 pins.forEach((pin,i)=>add({
    ...pin,a:pin.a*tau/360,size:pinSize(pin),bands:.75,id:457+i,lean:0,tilt:-.061
 },pinPosition(pin,model),i));

 const pieces=[],slots=[];
 function paint(enamel,i,color,allowTheme){
   const rgb=enamelRGB(color);
   enamel.setXYZW(i,(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255,allowTheme?1:0);
 }
 const matrix=new T.Matrix4(),q=new T.Quaternion(),rotation=new T.Euler(),scale=new T.Vector3();
 function place(mesh,i,kind,position,size,a,tilt,lean){
   rotation.set(tilt,a,lean,kind==='ball'?'XYZ':'YXZ');
   q.setFromEuler(rotation);
   mesh.setMatrixAt(i,matrix.compose(position,q,scale.setScalar(size)));
 }
 const mat=bins.size?hangingShader(u):null;
 for(const [kind,items] of bins){
   const geo=jewellery(kind);
   const mesh=new T.InstancedMesh(geo,mat,items.length);
   const params=new T.InstancedBufferAttribute(new Float32Array(4*items.length),4);
   const enamel=new T.InstancedBufferAttribute(new Float32Array(4*items.length),4);
   items.forEach(({item,position,pin},i)=>{
     const {size,a,tilt,lean,color,bands,id}=item;
     place(mesh,i,kind,position,size,a,tilt,lean);
     paint(enamel,i,color,pin<0&&palette==='festive');
     if(pin>=0){
       enamel.setUsage(T.DynamicDrawUsage);
       mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
       params.setUsage(T.DynamicDrawUsage);
       slots[pin]={enamel,i,color,kind,mesh,params};
     }
     params.setXYZW(i,id,kind==='star'?5:kind==='ball'?1:0,bands,position.y);
   });
   geo.setAttribute("aParams",params);
   geo.setAttribute("enamel",enamel);
   mesh.name='Ornament: '+kind;
   mesh.frustumCulled=false;
   pieces.push(mesh);
   group.add(mesh);
 }
 function markInstance(attribute,i){
   const length=attribute.itemSize,start=i*length;
   if(!attribute.updateRanges.some(range=>range.start===start))attribute.addUpdateRange(start,length);
   attribute.needsUpdate=true;
 }
 // The editor commits the new arrangement on drop. During a drag leave
 // all surrounding ornaments alone, updating just this object's transform.
 function previewPin(index,pin){
   const slot=slots[index];
   if(!slot||!pin||slot.kind!==pin.kind)return false;
   const {mesh,i,kind,params}=slot;
   const position=pinPosition(pin,model);
   place(mesh,i,kind,position,pinSize(pin),pin.a*tau/360,-.061,0);
   markInstance(mesh.instanceMatrix,i);
   if(Math.abs(params.getW(i)-position.y)>.00001){
     params.setW(i,position.y);
     markInstance(params,i);
   }
   return true;
 }
 // Instances are batched by shape, not by editor order. Update the four
 // channels of a changed pin without rebuilding the mesh or the layout.
 function recolorPins(pins){
   slots.forEach((slot,index)=>{
     const color=pins[index].color;
     if(slot.color===color)return;
     const {enamel,i}=slot;
     paint(enamel,i,color,false);
     markInstance(enamel,i);
     slot.color=color;
   });
 }
 const star=makeTopper(group,u,design.topper);
 function spin(t,rot,burst,yaw,sec){
   pieces.forEach(p=>p.visible=burst<.88&&sec>=6.86);
   // Keep the gem readable as the tree spins; it still tilts in response to a drag.
   star.rotation.y=yaw-rot+.29*Math.sin(t*.65)+.36*Math.sin(rot*2.1)+burst*tau;
   star.rotation.z=.065*Math.sin(t*.74);
   const birth=T.MathUtils.smoothstep(sec,3.65,3.895);
   star.scale.setScalar(.605*(1-.6*burst)*(birth+.32*Math.sin(Math.PI*birth)));
 }
 return {spin,star,recolorPins,previewPin};
}
