import * as T from 'three';
import {geom,shader,random,hash,additive,points,vec,polar,tau} from './util.js';

// The banks are a second, stationary assembly on the same y=0 mirror
// as the tree. All positions (including lights and shadows) are in metres.
const banks=[
 // x, z, width, depth, height, tallest fir
 [-13.6, 2.7,4.48,2.14,.56,3.76],[-9.6,1.7,2.85,1.76,.37,1.82],
 [-10.3,-3.05,3.47,2.34,.49,3.59],[-7.6,-4.1,2.24,1.83,.35,2.31],
 [-5.08,-6.38,2.6,1.43,.28,1.7],[-1.5,-7.1,2.46,1.15,.19,1.12],
 [3.77,-6.91,2.19,1.14,.28,1.77],[7.5,-4.05,2.41,2.06,.34,3.06],
 [10.55,-2.8,3.48,2.24,.62,3.9],[9.62,1.19,2.01,1.64,.43,2.18],
 [13.1,1.56,3.44,2.25,.66,3.6],[-7.23,5.53,2.85,1.43,.27,1.82],
 [7.39,5.46,1.47,1.18,.21,.91],[-16.2,-1.9,4.7,2.55,.61,3.55],
 [-4.72,8.78,2.92,1.55,.27,1.94],[5.4,8.85,2.46,1.29,.21,.73],
 [-11.7,6.3,4.6,3.17,.54,3.16],[-8.8,8.8,3.83,3.4,.43,2.32],
 [-6.4,11.8,4.47,3.36,.72,2.48],[-16.3,6.1,4.4,3.74,.87,3.48],
 [-15.2,10.25,4.9,3.69,.73,3.08],[-10.54,11.57,3.1,2.4,.53,2.25],
 [9.28,-.88,1.49,1.77,.37,1.96],[10.82,4.45,3.23,2.53,.61,1.78]
];
const lamps=[[-7.2,1.5],[-11.16,5.28],[-8.55,7.97],[4.55,-5.95],
 [5.97,-3.18],[8.34,-.91],[6.19,5.4],[-5.28,5.42],[-10.,3.1],[-11.64,-1.26]];
const up=vec(0,1,0);

// A reusable 3-D spruce. Needles and snow loads share the drooping boughs,
// so the forms remain volumetric seen from the crane or in the reflection.
function spruce(small){
 const rnd=random(66173),position=[],color=[];
 function tri(a,b,c,shade,brightness=1){
   position.push(...a,...b,...c);
   for(const k of [.65,.89,brightness])color.push(...shade.map(v=>v*k));
 }
 const dark=[.023,.084,.113];
 for(let j=0;j<6;j++)tri(polar(j*tau/6,.019,0),polar((j+1)*tau/6,.019,0),vec(0,.97,0),dark);
 const tiers=small?8:12;
 for(let j=0;j<tiers;j++){
   const f=j/tiers,arms=7-Math.floor(3*f);
   for(let i=0;i<arms;i++){
     const a=i*tau/arms+j*2.4+rnd(-.21,.21);
     const r=(.191*(1.-f)+.015)*rnd(.76,1.18);
     const side=polar(a+Math.PI/2,1,0),origin=vec(0,.262+f*.78+rnd(-.02,.02),0);
     const span=polar(a,r,-r*rnd(.62,.94));
     const tip=origin.clone().add(span);
     const cover=rnd(.7,1.21);
     tri(origin.clone().addScaledVector(side,r*.32),origin.clone().addScaledVector(side,-r*.32),tip,dark);
     for(const sign of [-1,1]){
       const count=small?3:4;
       for(let h=0;h<count;h++){
         const d=h/count, scale=(1.-.56*d)*r;
         const start=origin.clone().addScaledVector(span,d*.86);
         const end=start.clone().addScaledVector(span,.51-.24*d).addScaledVector(side,scale*sign*rnd(.19,.48));
         end.y+=scale*rnd(-.14,.135);
         const mid=start.clone().lerp(end,.58);
         const b=side.clone().multiplyScalar(.21*scale);
         const top=mid.clone().addScaledVector(up,.088*scale);
         const left=mid.clone().sub(b),right=mid.clone().add(b);
         const snow=[.315,.468,.63].map(v=>v*cover*rnd(.86,1.14));
         const frost=rnd()>.16?snow:dark;
         tri(start,left,top,frost);tri(start,top,right,frost);
         tri(left,top,end,frost,1.17);tri(top,right,end,frost,1.04);
         const bottom=mid.clone().addScaledVector(up,-.135*scale);
         tri(left,end,bottom,dark);tri(right,end,bottom,dark);
         for(let n=0;n<(small?1:3);n++){
           const v=mid.clone().addScaledVector(side,rnd(-.22,.22)*scale);
           const shoot=end.clone().addScaledVector(side,rnd(-.18,.18)*scale);
           shoot.y-=rnd(.01,.22)*scale;
           tri(v,v.clone().addScaledVector(up,-.076*scale),shoot,dark,1.3);
         }
       }
     }
   }
 }
 return geom({position,color});
}

// The spruces are static. Keep full-detail geometry and original blending
// order, but submit only instances whose bounds can reach this pass.
function cullSpruces(root,firs){
 const source=firs.instanceMatrix.array.slice(),trees=[];
 const matrix=new T.Matrix4(),frustum=new T.Frustum(),flip=new T.Vector3(1,-1,1);
 firs.geometry.computeBoundingBox();
 for(let i=0;i<firs.count;i++){
   const data=source.subarray(i*16,i*16+16);
   const bounds=firs.geometry.boundingBox.clone().applyMatrix4(matrix.fromArray(data));
   trees.push({data,bounds:bounds.expandByScalar(.01)});
 }
 // The reflection and main pass see different subsets. Keep their instance
 // buffers separate so a steady camera never needs to upload them again.
 const reflected=new T.InstancedMesh(firs.geometry,firs.material,firs.count);
 reflected.renderOrder=firs.renderOrder;
 reflected.visible=false;
 root.add(reflected);
 function batch(mesh){
   mesh.frustumCulled=false;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   return {mesh,indices:new Int16Array(trees.length).fill(-1)};
 }
 const direct=batch(firs),mirror=batch(reflected);
 return (camera,mirrored)=>{
   matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   if(mirrored)matrix.scale(flip);
   frustum.setFromProjectionMatrix(matrix);
   const {mesh,indices}=mirrored?mirror:direct;
   const eye=camera.position,reach=Math.hypot(eye.x,eye.z);
   let count=0,changed=false;
   for(let i=0;i<trees.length;i++){
     const {data,bounds}=trees[i];
     if(!frustum.intersectsBox(bounds))continue;
     // appear() uses the unreflected root in both passes. Stay inside the
     // constant-zero region so partially fading trees are never culled.
     if(eye.y<=3.34&&reach>.01&&eye.x*data[12]+eye.z*data[14]>=5.83*reach)continue;
     if(indices[count]!==i){
       indices[count]=i;
       mesh.instanceMatrix.array.set(data,count*16);
       changed=true;
     }
     count++;
   }
   if(changed)mesh.instanceMatrix.needsUpdate=true;
   mesh.count=count;
   firs.visible=!mirrored&&count>0;
   reflected.visible=mirrored&&count>0;
 };
}

export function createShore(parent,u,small,iosWeChat=false){
 const root=new T.Group();
 root.name='Snowbound shore';
 parent.add(root);
 const rng=random(40418),trees=[],drifts=[],light=[],properties=[];
 const emit=(p,size,power,warm=1)=>{light.push(...p);properties.push(size,power,warm,rng(0,tau))};
 for(const [x,z,w,d,h,height] of banks){
   drifts.push([x,0,z,w,h,d]);
   for(let n=0;n<10;n++){
     const a=n*.628+rng(-.21,.21),s=rng(.12,.47);
     drifts.push([x+Math.sin(a)*w*.84,-.021,z+Math.cos(a)*d*.79,w*s,h*rng(.31,.86),d*s]);
   }
   for(let j=0;j<(height>1.5?5:3);j++){
     const ox=j?rng(-.68,.68):0,oz=j?rng(-.47,.43):0;
     const size=height*(j?rng(.39,.89):1);
     trees.push([x+ox*w,h*(.65-.27*Math.abs(ox)),z+oz*d,size,rng(0,tau)]);
   }
 }
 // Build vertex lighting once, including the firelight pools, cool skylight
 // and soft occlusion under the conifers. Snow never tracks the view.
 const position=[],color=[],indices=[];
 const vertex=(p,c)=>{position.push(...p);color.push(...c)};
 const idx=()=>position.length/3;
 function strip(i,n){
   indices.push(i,i-n,i-n-1,i,i-n-1,i-1);
 }
 for(const [x,y,z,w,h,d] of drifts){
   const major=w>1.45, sides=major?34:14,rows=major?11:5;
   const a0=rng(0,tau);
   for(let j=0;j<=rows;j++){
     const s=j/rows,theta=s*Math.PI*.5;
     for(let i=0;i<=sides;i++){
       const a=i/sides*tau;
       const swell=(.081*Math.sin(3*a+a0)+.069*Math.sin(5*a+a0)+.036*Math.sin(11*a-a0))*s;
       const r=Math.sin(theta)*(1+swell);
       const px=x+Math.sin(a)*w*r,pz=z+Math.cos(a)*d*r;
       const py=y+h*Math.cos(theta)*(1+swell*1.66)-.031*s;
       const light=.34+.53*Math.cos(theta)+.18*Math.sin(a-.57)*s;
       let shade=1,heat=0;
       if(major)for(const [tx,,tz,size] of trees){
         const dx=(px-tx),dz=(pz-tz);
         if(Math.abs(dx)<1.2&&Math.abs(dz)<1.2)shade*=1-.62*Math.exp(-13*(dx*dx+dz*dz)/(size*size*.39+.05));
       }
       for(const [lx,lz] of lamps)heat+=.81*Math.exp(-1.71*((px-lx)**2+(pz-lz)**2));
       const c=light*shade;
       vertex([px,py,pz],[.035+.29*c+.74*heat,.08+.394*c+.363*heat,.139+.46*c+.066*heat]);
       if(i&&j)strip(idx()-1,sides+1);
     }
   }
 }
 // Turned bronze lanterns along the water. Short strings of lights connect
 // just a few pairs instead of closing the lake with a continuous fence.
 for(const [x,z] of lamps){
   const base=.099;
   const profile=[[.11,-.09],[.112,.09],[.083,.145],[.049,.17],[.035,.47],[.12,.51],
     [.119,.55],[.137,.826],[.17,.84],[.16,.88],[.041,.995],[.022,1.028],[.0,1.076]];
   for(let j=0;j<profile.length;j++){
     const [r,y]=profile[j];
     for(let n=0;n<=8;n++){
       const a=n/8*tau,k=.6+.32*Math.cos(a-.8);
       const c=j===6||j===7?[1,.77,.387]:j===9||j===10?[.38*k,.5*k,.71*k]:[.23*k,.154*k,.075*k];
       vertex([x+r*Math.cos(a),y+base,z+r*Math.sin(a)],c);
       if(n&&j)strip(idx()-1,9);
     }
   }
   for(let i=0;i<5;i++){
     const a=tau*i/5;
     for(const h of [0,1])for(const side of [-1,1]){
       const angle=a+side*.096;
       vertex([x+(.123+h*.018)*Math.sin(angle),base+.533+.31*h,z+(.123+h*.018)*Math.cos(angle)],[.16,.092,.04]);
     }
     strip(idx()-1,2);
   }
   emit([x,.756,z],2.21,.42);emit([x,.78,z],.69,.88);
   emit([x-.09,.225,z+.12],1.6,.18);
 }
 for(const [a,b] of [[0,8],[1,2],[3,4],[4,5],[8,9],[2,7]]){
   const [x,z]=lamps[a],[tx,tz]=lamps[b];
   const n=Math.ceil(Math.hypot(x-tx,z-tz)/.24);
   for(let j=0;j<n;j++){
     const f=(j+.5)/n;
     const p=[x+(tx-x)*f,.92-1.72*f*(1.-f),z+(tz-z)*f];
     emit(p,.137,rng(.77,1.42));emit(p,.52,.31);
   }
 }
 const cue=`
   uniform float sec;
   float appear(vec3 p){
     // The low lens sweeps across the near bank. Clear the camera's side
     // before the lens can enter a spruce, keeping the opposite shore.
     float front=dot(p.xz,normalize(cameraPosition.xz));
     float nearBank=smoothstep(3.65,5.82,front)*(1.-smoothstep(3.35,5.9,cameraPosition.y));
     float clearance=smoothstep(1.6,3.6,distance(cameraPosition,p));
     return smoothstep(7.91,8.96,sec-.22*min(1.,abs(p.x)*.1))*(1.-nearBank)*clearance;
   }`;
 const surface=shader(u,`
   ${cue}
   attribute vec3 color;
   varying vec3 c; varying vec3 place;
   varying float alpha;
   void main(){
     vec4 local=vec4(position,1.);
     #ifdef USE_INSTANCING
       local=instanceMatrix*local;
     #endif
     place=local.xyz;
     vec4 eye=modelViewMatrix*local;
     float haze=smoothstep(19.,36.,-eye.z);
     c=mix(color,vec3(.083,.167,.28),haze*.52);
     c=mix(c,vec3(.076,.132,.19),.34*smoothstep(7.,12.,place.z));
     #ifdef USE_INSTANCING
       alpha=appear(instanceMatrix[3].xyz);
     #else
       alpha=appear(place);
     #endif
     gl_Position=projectionMatrix*eye;
   }`,`
   varying vec3 c; varying vec3 place;
   varying float alpha;
   ${hash}
   void main(){
     if(alpha<.001)discard;
     float powder=noise(place.xz*12.+place.y*4.)-.5;
     gl_FragColor=vec4(c*(.92+.15*powder)+(hash21(gl_FragCoord.xy)-.5)*.016,alpha);
   }`,{side:T.DoubleSide,transparent:true,forceSinglePass:true});
 const terrain=geom({position,color});terrain.setIndex(indices);
 const drift=new T.Mesh(terrain,surface);
 drift.renderOrder=-37;
 root.add(drift);
 const firs=new T.InstancedMesh(spruce(small),surface,trees.length);
 const dummy=new T.Object3D();
 for(const [i,[x,y,z,h,a]] of trees.entries()){
   dummy.position.set(x,y,z);dummy.rotation.y=a;dummy.scale.set(h*rng(.85,1.25),h,h);
   dummy.updateMatrix();firs.setMatrixAt(i,dummy.matrix);
 }
 firs.renderOrder=-36;
 root.add(firs);
 if(iosWeChat)root.cullTrees=cullSpruces(root,firs);
 points(root,geom({position:light,props:properties}),shader(u,`
    ${cue}
    uniform float t,px;
    attribute vec4 props;
    varying float power;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(px*props.x/max(.2,-eye.z),1.,225.);
      power=props.y*(.94+.06*sin(t*1.7+props.w))*appear(position);
    }`,`
    varying float power;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float d=dot(p,p);
      if(d>1.)discard;
      gl_FragColor=vec4(1.,.538,.146,power*(.69*exp(-5.5*d)+.70*exp(-41.*d)));
   }`,{...additive,depthTest:true}),-33);
 return root;
}
