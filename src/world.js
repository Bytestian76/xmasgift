import * as T from "three";
import {ease,flight,progress,pauseClock,stageLens,revealEnd} from "./lens.js";
import {makeTreasure} from "./treasure.js";
import {makeFlight} from "./comet.js";
import {makeVoid,shafts} from "./void.js";
import {winter,mirrorRows} from "./winter.js";
import {createShore} from "./shore.js";
import {makeFir} from "./fir.js";
import {magic} from "./magic.js";
import {makeGifts} from "./gifts.js";
import {ornaments,pinPosition} from "./ornaments.js";
import {pinOffset} from "./trimmings.js";
import {treeRadius} from "./profiles.js";
import {DEFAULT_DESIGN} from "../shared/design.js";
import {createGlow} from "./glow.js";
import {heavens,twinkle} from "./stardust.js";

function lighting(scene) {
 const fill=new T.HemisphereLight(0xc2daff,0xffb064,.87);
 const light=new T.DirectionalLight(0xffebc0,1.65);
 light.position.set(-5,9,7);
 const rim=new T.DirectionalLight(0xc6e7ff,1.85);
 rim.position.set(4,6,-3);
 const shine=new T.PointLight(0xffad41,12,7);
 shine.position.set(0,2.8,2.6);
 const glimmer=new T.PointLight(0xffc058,11,6);
 glimmer.position.set(-3.2,1.86,1.);
 scene.add(fill,light,rim,shine,glimmer);
 // Build a small spherical light probe mathematically. The bright arcs reflect
 // in the ribbons as the gifts turn under the fairy lights.
 const w=128,h=64,buffer=new Float32Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const sky=.12+.26*y/h;
   const strip=Math.pow(Math.max(0,Math.sin(25*x/w+2*y/h)),13);
   const key=strip*Math.exp(-Math.abs(y/h-.65)*7)*6;
   buffer.set([sky+key,sky+key*.85,sky*1.3+key*.58,1],4*(y*w+x));
 }
 const env=new T.DataTexture(buffer,w,h,T.RGBAFormat,T.FloatType);
 env.mapping=T.EquirectangularReflectionMapping;
 env.needsUpdate=true;
 scene.environment=env; scene.environmentIntensity=.47;
}

function releaseGroup(group){
 const resources=new Set();
 group.traverse(o=>{
   if(o.isInstancedMesh)o.dispose();
   if(o.geometry)resources.add(o.geometry);
   if(o.material)for(const mat of [].concat(o.material))resources.add(mat);
 });
 for(const resource of resources)resource.dispose();
 group.clear();
}

export function createWorld(canvas,gl,initial=DEFAULT_DESIGN,{iosWeChat=false}={}){
 const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:false,powerPreference:"high-performance"});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.15,110);
 const tree=new T.Group(),gift=new T.Group(),night=new T.Group(),trail=new T.Group(),village=new T.Group();
 const small=matchMedia("(pointer:coarse)").matches||navigator.hardwareConcurrency<=4;
 scene.add(tree,village,night,trail,gift);
 const reflection=new T.WebGLRenderTarget(8,8);
 const u={};
 for(const key of ["t","px","burst","shape","wind","charge","sec","lead","story","screenHeight"])u[key]={value:0};
 for(const key of ["view","center","styleMix","size"])u[key]={value:new T.Vector2()};
 u.target={value:new T.Vector3()};
 u.customLight={value:new T.Vector4(0,0,0,0)};
 u.pool={value:reflection.texture};
 for(const key of ['lightMode','garlandMode','snowLevel'])u[key]={value:0};
 const valley=winter(village,u,small);
 const shore=createShore(scene,u,small,iosWeChat);
 const projectionView=new T.Matrix4();
 const projected=new T.Vector3(),starHit={};
 const foliage=new T.Group(),trim=new T.Group();
 tree.add(foliage,trim);
 let fir,spin,star,species,trimKey,recolorPins,previewPin,lightColor;
 function setDesign(next){
   lightColor=next.lightColor;
   u.lightMode.value=['twinkle','steady','chase','off'].indexOf(next.lights);
   u.garlandMode.value=['spiral','pearls','none'].indexOf(next.garland);
   u.snowLevel.value=next.snow;
   const {model,topper,ornaments:kinds,palette,density,seed,pins}=next;
   if(species!==model){
     releaseGroup(foliage);
     fir=makeFir(foliage,u,small,model);
     magic(foliage,u,fir.tips,model);
     twinkle(foliage,u,fir.tips);
     species=model;
   }
   const locations=pins.map(({kind,y,a,size})=>[kind,y,a,size]);
   const key=JSON.stringify([model,topper,kinds,palette,density,seed,locations]);
   if(key!==trimKey){
     releaseGroup(trim);
     ({spin,star,recolorPins,previewPin}=ornaments(trim,u,next));
     trimKey=key;
   }else recolorPins(pins);
 }
 setDesign(initial);
 heavens(village,u,canvas);
 const gifts=makeGifts();
 const contact=gifts.getObjectByName("Contact shadows");
 tree.add(gifts);
 lighting(scene);
 const moveBox=makeTreasure(gift,u);
 shafts(gift,u);makeVoid(night,u);
 const chase=makeFlight(trail,u,small);
 const filters=createGlow(renderer,gifts,u,iosWeChat);
 let w,h,ratio,prepared=false,introResident=true;
 // Release the opening's vertex buffers and VAOs after their final draw.
 // Keep the original arrays and compiled shaders for lazy re-upload on replay.
 function releaseIntro(){
   for(const group of [gift,night,trail])group.traverse(o=>o.geometry?.dispose());
   introResident=false;
 }
 function resize(width,height,dpr){
   if(w===width&&h===height&&ratio===dpr)return;
   renderer.setDrawingBufferSize(width,height,dpr);
   w=width;h=height;ratio=dpr;
   const rw=canvas.width,rh=canvas.height;
   filters.resize(rw,rh);
   const mirrorScale=small ? .5 : 2/3;
   reflection.setSize(Math.ceil(rw*mirrorScale),Math.ceil(rh*mirrorScale));
   valley.resize(rw,rh);
   camera.aspect=w/h;
   u.view.value.set(w,h);
   u.size.value.set(rw,rh);
   u.screenHeight.value=rh;
 }
 function render(time,rotation,burst,tilt,pose){
   const {sec,charge,shape,wind,blue,pink}=pose;
   const {ax,ay,yaw}=stageLens(camera,{...pose,time},w,h,tilt);
   u.center.value.set(ax,1-ay);
   u.px.value=camera.projectionMatrix.elements[5]*u.screenHeight.value*.5;
   u.t.value=time;u.wind.value=wind;
   u.shape.value=shape;u.burst.value=burst;
   u.sec.value=sec;u.charge.value=charge;
   u.lead.value=progress(sec);u.story.value=pauseClock(sec);
   u.target.value.copy(flight(u.lead.value));
   u.styleMix.value.set(blue,pink);
   const hex=pose.customColor===undefined?lightColor:pose.customColor;
   const custom=u.customLight.value;
   if(hex){
     const rgb=parseInt(hex.slice(1),16);
     custom.set((rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255,pose.customWeight??1);
   }else custom.w=0;
   night.visible=sec<9.06;
   gift.visible=sec<2.62;
   trail.visible=sec>.035&&sec<10.68;
   tree.visible=sec>=3.65;
   village.visible=sec>=6.8;
   shore.visible=sec>=7.91;
   if(gift.visible){
     const force=(charge+.7*ease(.45,1.16,sec))*(1-ease(1.2,1.33,sec));
     gift.rotation.y=-.485+.151*Math.sin(time*.46)+.016*force*Math.sin(time*73.);
     gift.position.set(.023*force*Math.sin(time*122),.054*Math.sin(time*1.56)+.019*force*Math.sin(time*94),0);
     moveBox(time,sec,charge);
   }
   if(trail.visible)chase(sec);
   if(iosWeChat){
     if(sec<10.68)introResident=true;
     else if(introResident)releaseIntro();
   }
   if(tree.visible){
     spin(time,rotation,burst,yaw,sec);
     tree.rotation.y=rotation;
     fir.mesh.visible=burst<.80&&sec>5.47;
     fir.ether(sec);
     const lift=ease(.025,.82,burst);
     const appear=ease(8.03,8.22,sec);
     gifts.position.y=lift*3.92;
     gifts.rotation.y=lift*1.64;
     gifts.scale.setScalar((1.-lift));
     gifts.visible=lift<.997&&appear>.001;
     if(contact)contact.visible=lift<.003;
   }
   // Keep the live planar mirror entirely separate from the distant lens.
   const rows=iosWeChat&&sec>=revealEnd?mirrorRows(camera,projectionView,reflection.height):reflection.height;
   if(sec>=7.66&&rows>0){
     const active=trail.visible,stars=night.visible;
     village.visible=trail.visible=night.visible=false;
     tree.scale.y=shore.scale.y=-1;
     reflection.scissorTest=rows<reflection.height;
     if(reflection.scissorTest)reflection.scissor.set(0,0,reflection.width,rows);
     shore.cullTrees?.(camera,true);
     renderer.setRenderTarget(reflection);
     renderer.render(scene,camera);
     if(iosWeChat)gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH_ATTACHMENT]);
     tree.scale.y=shore.scale.y=1;village.visible=true;trail.visible=active;night.visible=stars;
   }
   if(village.visible)valley.draw(renderer,camera);
   if(shore.visible)shore.cullTrees?.(camera,false);
   filters.paint(scene,camera);
   // Match the actual star mesh, including the asymmetric camera frustum.
   star.getWorldPosition(projected).applyMatrix4(camera.matrixWorldInverse);
   starHit.r=star.scale.x*camera.projectionMatrix.elements[5]*h*.5/-projected.z;
   projected.applyMatrix4(camera.projectionMatrix);
   starHit.x=(projected.x+1)*w*.5;
   starHit.y=(1-projected.y)*h*.5;
 }
 function warmup(pose){
   if(prepared)return;
   prepared=true;
   for(const sec of [1.28,5.13,8.85])render(0,0,0,0,{...pose,sec});
 }
 // Dispose targets while their original context is lost. Three rebuilds
 // them lazily on restore, without stale disposal handlers on next resize.
 function releaseBuffers(){
   ratio=undefined;
   reflection.dispose();
   valley.releaseBuffers();
   filters.releaseBuffers();
 }
 // Intersect the front of the species profile, in the rotating tree's
 // coordinates. Persist just latitude and azimuth, never viewport pixels.
 function pickPin(x,y,size=2){
   if(!w||!h)return null;
   const caster=new T.Raycaster(),axis=new T.Vector3(0,1,0);
   caster.setFromCamera(new T.Vector2(x*2/w-1,1-y*2/h),camera);
   const {ray}=caster,p=new T.Vector3(),offset=pinOffset({size});
   ray.origin.applyAxisAngle(axis,-tree.rotation.y);
   ray.direction.applyAxisAngle(axis,-tree.rotation.y);
   let best=.20,result=null;
   for(let d=12;d<21;d+=.023){
     ray.at(d,p);
     if(p.y<1.16||p.y>7.77)continue;
     const h=Math.max(1.34,Math.min(7.6,p.y));
     const distance=Math.hypot(p.x,p.z)-treeRadius(h,species)-offset;
     if(distance>=best)continue;
     best=distance;
     result={a:(Math.round(Math.atan2(p.x,p.z)*180/Math.PI)+360)%360,y:Math.round((h-1.34)*1000/6.26)};
     if(best<=0)break;
   }
   return result;
 }
 function projectPin(pin){
   const p=pinPosition(pin,species).applyMatrix4(tree.matrixWorld);
   const visible=p.z>0;
   p.project(camera);
   return {x:(1+p.x)*w*.5,y:(1-p.y)*h*.5,visible};
 }
 return {resize,render,warmup,starHit,releaseBuffers,setDesign,pickPin,projectPin,
   previewPin:(index,pin)=>previewPin(index,pin)};
}
