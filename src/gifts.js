import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// x, z, yaw, width, depth, height to lid, paper, satin, gilding
const layout = [
  [-2.33, 0.91, -0.22, 0.78, 0.72, 0.96, 'pine', 'gold', 1],
  [-1.55, 2.07, -0.32, 1.01, 0.72, 0.675, 'ruby', 'champagne', 0],
  [-2.45, 1.77, -0.1, 0.49, 0.44, 0.58, 'ivory', 'red', 2],
  [-0.65, 2.71, 0.22, 0.54, 0.5, 0.465, 'wine', 'gold', 1],
  [-0.08, 2.2, 0.22, 0.63, 0.6, 0.79, 'ivory', 'gold', 1],
  [0.58, 2.88, -0.15, 0.6, 0.53, 0.39, 'pine', 'champagne', 0],
  [1.3, 1.79, 0.29, 0.86, 0.735, 0.93, 'ruby', 'gold', 1],
  [2.28, 1.14, -0.17, 0.76, 0.69, 0.61, 'champagne', 'red', 0],
  [2.18, 1.98, 0.08, 0.52, 0.46, 0.39, 'wine', 'gold', 2],
  [2.65, -0.46, 0.25, 0.85, 0.74, 0.75, 'pine', 'gold', 1],
  [2.07, -1.65, -0.43, 0.86, 0.78, 0.55, 'ruby', 'champagne', 0],
  [1.04, -2.48, 0.3, 0.7, 0.68, 0.87, 'wine', 'gold', 2],
  [-0.04, -2.78, -0.23, 0.78, 0.68, 0.46, 'ivory', 'red', 1],
  [-1.46, -2.16, 0.42, 1.03, 0.83, 0.7, 'ruby', 'gold', 1],
  [-2.27, -1.26, 0.17, 0.73, 0.76, 0.93, 'pine', 'gold', 2],
  [-2.74, -0.32, -0.19, 0.74, 0.72, 0.42, 'ivory', 'red', 0],
];

const palette = {
  pine: 0x075342, ruby: 0xca122a, wine: 0x8e1026, ivory: 0xffedcb,
  champagne: 0xffde96, gold: 0xffbb45, red: 0xd4162c
};
const {sin, cos, PI} = Math;
const vec = (x,y,z) => new THREE.Vector3(x,y,z);
const up = vec(0,1,0);
const color = key => new THREE.Color(palette[key]);

// Bake all parcels together. The two-sided cloth needs a separate material
// from the painted boxes, but no parcel requires its own draw call.
function batch(alpha=false) {
  const xyz = [], colors = [], faces = [], bevels=[], anchors=[];
  let center;
  return {
    get size() {return xyz.length/3},
    anchor(x,z,delay){center=[x,z,delay]},
    vertex(p,c,shade=1) {
      xyz.push(p.x,p.y,p.z);anchors.push(...center);
      if (alpha) colors.push(c.r,c.g,c.b,shade);
      else colors.push(c.r*shade,c.g*shade,c.b*shade);
    },
    triangle(a,b,c) {faces.push(a,b,c)},
    quad(a,b,c,d) {faces.push(a,b,c,c,d,a)},
    bevelNormals(normals) {bevels.push([xyz.length,normals])},
    render(group,name,mat) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(colors,alpha?4:3));
      g.setAttribute('parcel',new THREE.Float32BufferAttribute(anchors,3));
      g.setIndex(faces);
      if(!alpha) {
        g.computeVertexNormals();
        for(const [offset,normals] of bevels)g.attributes.normal.array.set(normals,offset);
      }
      const mesh = new THREE.Mesh(g,mat);
      mesh.name=name;
      group.add(mesh);
      return mesh;
    }
  };
}

export function makeGifts() {
  const group = new THREE.Group();
  group.name = 'Presents';
  const paper=batch(), satin=batch(), shadow=batch(true);
  const edge=new THREE.Color(0xffe9b0), dark=new THREE.Color(0x060b1d);

  for (const [index,[x,z,yaw,w,d,h,paperKey,bowKey,pattern]] of layout.entries()) {
    for(const part of [paper,satin,shadow])part.anchor(x,z,((index*7)%16)*.041);
    const base = vec(x,0,z);
    const world = p => p.applyAxisAngle(up,yaw).add(base);
    const place = (x,y,z) => world(vec(x,y,z));
    const size = Math.sqrt(w*d);
    const skirt = Math.min(.21*h,.145*size);
    const seam = h-skirt;
    const wrap=color(paperKey), ribbon=color(bowKey);
    const foil=color('gold').lerp(ribbon,.19);
    const facing=z<-.25?-1:1;

    function rounded(target,W,H,D,center,radius,c,shade) {
      const geom=new RoundedBoxGeometry(W,H,D,1,radius).rotateY(yaw);
      const pos=geom.attributes.position;
      const first=target.size;
      target.bevelNormals(geom.attributes.normal.array);
      const origin=world(center);
      for(let i=0;i<pos.count;i++) {
        const p=vec().fromBufferAttribute(pos,i);
        const f=shade(p);
        target.vertex(p.add(origin),c,f);
        if(i%3===2)target.triangle(first+i-2,first+i-1,first+i);
      }
      geom.dispose();
    }
    // Recessed seam, slight darkening under the lid and near the snow.
    rounded(paper,w,seam+.004,d,vec(0,seam/2,0),size*.019,wrap,
      p=>p.y<0?.52:p.y>seam/2-.003?.50:1.03);
    rounded(paper,w*1.036,skirt,d*1.036,vec(0,h-skirt/2,0),size*.015,wrap,
      p=>p.y<0?.84:1.19);

    // Gilt foil is actual geometry, without a texture atlas.
    for(let side=0;side<4;side++) {
      const a=side*PI/2, W=side%2?d:w, D=side%2?w:d;
      const point=(u,y,r)=>world(vec(u,y,r).applyAxisAngle(up,a));
      const stripe=(y,r,H,L)=>{
        const n=satin.size;
        for(const [u,v] of [[-L,0],[L,0],[L,H],[-L,H]])satin.vertex(point(u,y+v,r),foil);
        satin.quad(n,n+1,n+2,n+3);
      };
      stripe(seam+.17*skirt,D*.518+.0016,skirt*.087,.496*W);
      if(pattern===2)stripe(h*.08,D/2+.0015,size*.011,.48*W);
      if(!pattern)continue;
      function emboss(u,v,r) {
        const start=satin.size;
        satin.vertex(point(u,v,D/2+.0017),foil);
        for(let i=0;i<8;i++){
          const f=i%2?.30:1;
          satin.vertex(point(u+cos(i*PI/4)*f*r*.72,v+sin(i*PI/4)*f*r,D/2+.0017),foil);
          satin.triangle(start,start+1+i,start+1+(i+1)%8);
        }
      }
      for(const sign of [-1,1]){
        if(pattern===2) {
          emboss(sign*.28*W,.55*seam,size*.085);
          emboss(sign*.385*W,.66*seam,size*.031);
          emboss(sign*.185*W,.41*seam,size*.027);
        }else{
          for(const j of [0,1,2])for(const k of [0,1])
            emboss(sign*(.165+.172*k+.061*(j%2))*W,(.225+.28*j)*seam,size*(j===1?.033:.024));
        }
      }
    }

    // A narrow hem and a bowed cross-section give the silk two moving,
    // continuous highlights even on a flat stretch of ribbon.
    const hem=ribbon.clone().lerp(edge,bowKey==='red'?.2:.54);
    const profile=[-1,-.885,0,.885,1];
    function strip(steps,path,width,axis,twist=()=>0,fishtail=false) {
      const first=satin.size;
      for(let j=0;j<=steps;j++){
        const t=j/steps, p=path(t);
        const tangent=path(Math.min(1,t+.001)).sub(path(Math.max(0,t-.001))).normalize();
        const across=axis.clone().addScaledVector(tangent,-axis.dot(tangent)).normalize();
        across.applyAxisAngle(tangent,twist(t));
        const normal=vec().crossVectors(tangent,across);
        const half=width(t)/2;
        for(let k=0;k<profile.length;k++) {
          const s=profile[k], rim=Math.abs(s)===1;
          const pt=p.clone().addScaledVector(across,s*half)
            .addScaledVector(normal,(1-s*s)*half*.09);
          if(fishtail&&j===steps)pt.addScaledVector(tangent,Math.abs(s)*half*.72);
          const n=first+j*profile.length+k;
          satin.vertex(world(pt),rim?hem:ribbon,rim?1.12:1-.12*Math.abs(s));
          if(j&&k)satin.quad(n-profile.length-1,n-1,n,n-profile.length);
        }
      }
    }
    const band=size*.152;
    for(const horizontal of [false,true]){
      const len=(horizontal?w:d)/2, over=horizontal?.013:.023;
      const r=len+.01*size, lip=len*1.036+.01*size;
      const top=h+over*size;
      const left=[[-r,.008],[-r,seam-.048*size],[-lip,seam+.003*size],[-lip,top-.018*size],[-lip+.018*size,top]];
      const points=[...left,...left.slice().reverse().map(([u,y])=>[-u,y])];
      // Use a polyline round the stepped lid so the taut ties stay flat.
      const corners=points.map(([u,y])=>vec(horizontal?u:0,y,horizontal?0:u));
      const line=t=>{
        const f=t*(corners.length-1),i=Math.min(corners.length-2,Math.floor(f));
        return corners[i].clone().lerp(corners[i+1],f-i);
      };
      strip(corners.length-1,line,()=>band,horizontal?vec(0,0,-1):vec(1,0,0));
    }

    // Each loop has two independently twisted spans and a pinched throat.
    // The pointed tails tumble over the front edge and lift off the box.
    const turn=yaw*.43+.12*sin(7*x);
    for(const sign of [-1,1]) {
      const tall=sign>0?1.1:1;
      for(const inner of [0,1]){
        const dir=turn+(inner?sign*.72:-sign*.23);
        const factor=inner?.78:1;
        const path=new THREE.CatmullRomCurve3([
          [.026,.075,0],[.113,.16,-.02],[.258,.232,.004],
          [.344,.176,.016],[.31,.078,.022],[.177,.044,.01],[.038,.048,0]
        ].map(([u,y,v])=>vec(sign*u*size*factor,h+y*size*factor*tall+.018*size,v*size)
          .applyAxisAngle(up,dir)));
        strip(19,t=>path.getPoint(t),t=>size*(.072+.076*sin(PI*t))*factor,
          vec(0,0,1).applyAxisAngle(up,dir),t=>sign*(.2+.75*cos(PI*2*t)));
      }
      const tail=new THREE.CatmullRomCurve3([
        vec(.02*size,h+.075*size,0), vec(.132*size,h+.074*size,.23*d),
        vec(.21*w,h+.048*size,.475*d), vec(.234*w,h-.022*size,.558*d),
        vec(.25*w,h-.16*h,.585*d), vec(.304*w,h-(sign>0?.24:.32)*h,.57*d)
      ].map(p=>vec(p.x*sign,p.y,p.z*facing)));
      strip(13,t=>tail.getPoint(t),t=>size*(.092+.036*t),vec(1,0,0),
        t=>sign*facing*(.18+.38*sin(t*PI*2)),true);
    }
    rounded(satin,size*.174,size*.138,size*.17,vec(0,h+.102*size,0),
      .042*size,ribbon,p=>p.y<0?.7:1.06);

    // Vertex opacity rings under each box approximate the contact shadow.
    const start=shadow.size, count=20;
    const rings=[[0,.72],[.05,.48],[.16,.17],[.37,0]];
    for(let j=0;j<rings.length;j++){
      const [extra,opacity]=rings[j];
      for(let i=0;i<count;i++){
        const a=i*PI*2/count;
        const u=cos(a),v=sin(a);
        const point=place((w*.48+extra*size)*u/Math.max(Math.abs(u),Math.abs(v)),.009,
          (d*.48+extra*size)*v/Math.max(Math.abs(u),Math.abs(v)));
        const radius=Math.hypot(point.x,point.z);
        const fade=THREE.MathUtils.clamp((3.52-radius)/.18,0,1);
        if(radius>3.5){point.x*=3.5/radius;point.z*=3.5/radius}
        shadow.vertex(point,dark,opacity*fade);
        const a0=start+j*count+i,a1=start+j*count+(i+1)%count;
        if(j)shadow.quad(a0-count,a1-count,a1,a0);
      }
    }
  }
  paper.render(group,'Lacquer & paper',new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.43,metalness:.14
  }));
  satin.render(group,'Silk & foil',new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.285,metalness:.55,side:THREE.DoubleSide
  }));
  shadow.render(group,'Contact shadows',new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide
  }));
  return group;
}
