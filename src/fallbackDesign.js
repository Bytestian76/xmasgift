import {treeRadius} from "./profiles.js";
import {pinSize,pinHeight,pinOffset} from "./trimmings.js";
import {lampRGB} from "./lamps.js";

const tau=2*Math.PI;
const {sin,cos,min,max}=Math;

// Match 1.04..7.648 in the 3D fir to the first and last Canvas tiers.
// Angles remain in tree space. The projection snapshot is in CSS pixels.
export const localY=h=>4.28-.972*h;
export const worldY=y=>(4.28-y)/.972;
export function pinPoint(pin,model){
  const h=pinHeight(pin);
  return {angle:pin.a*tau/360,r:treeRadius(h,model)+pinOffset(pin),y:localY(h),size:pinSize(pin)};
}

export function project(pin,model,view){
  if(!view)return {x:0,y:0,visible:false};
  const point=pinPoint(pin,model),a=point.angle+view.angle;
  const z=point.r*cos(a);
  const x=view.cx+view.scale*point.r*sin(a)*(1+.019*z);
  const y=view.cy+view.scale*(point.y+z*view.pitch);
  const visible=view.ready&&z>=0&&x>=0&&x<=view.w&&y>=0&&y<=view.h;
  return {x,y,visible};
}

export function pick(x,y,size,model,view){
  if(!view?.ready||!Number.isFinite(x+y)||x<0||y<0||x>view.w||y>view.h)return null;
  const u=(x-view.cx)/view.scale,v=(y-view.cy)/view.scale;
  const offset=pinOffset({size});
  // March in from the camera. A tiered fir can give several intersections
  // at a single pixel, especially in the high-angle shot. Keep the nearest.
  const dist=z=>{
    const height=worldY(v-view.pitch*z);
    const radius=treeRadius(height,model)+offset;
    return z*z+(u/(1+.019*z))**2-radius*radius;
  };
  let near=4;
  for(let step=1;step<=64;step++){
    let far=4-step/16;
    if(dist(far)>0){near=far;continue}
    for(let j=0;j<14;j++){
      const z=(near+far)*.5;
      if(dist(z)>0)near=z;else far=z;
    }
    const z=(near+far)*.5;
    const height=worldY(v-view.pitch*z);
    if(height<1.3399||height>7.6001)return null;
    const a=Math.atan2(u/(1+.019*z),z)-view.angle;
    return {y:Math.round((height-1.34)*1000/6.26),a:(Math.round(a*360/tau)%360+360)%360};
  }
  return null;
}

export const foliage={
  classic:[
    ["#021118","#032328","#0b3836","#166156","#47806a"],
    ["#041a21","#083732","#0e5143","#267365","#75a69a"],
    ["#09212c","#14423a","#276247","#618348","#ecad4d"]
  ],
  alpine:[
    ["#031927","#062432","#0b3643","#145565","#427777"],
    ["#032332","#093743","#125660","#1f837a","#81c6aa"],
    ["#0c2d3d","#10444f","#267069","#52a688","#b2e0c7"]
  ],
  frost:[
    ["#071931","#152d42","#2d4861","#51778d","#aec6d4"],
    ["#113747","#295067","#55829d","#9bc2d1","#e6faff"],
    ["#294564","#4a7292","#7ca2bc","#bbdbea","#ffffff"]
  ],
  rose:[
    ["#321331","#581f44","#813058","#a85570","#e5919f"],
    ["#5c1d49","#8f375a","#cf5e82","#ff9caf","#ffcfcc"],
    ["#682149","#a63e64","#e37989","#ffb5b5","#fff1da"]
  ]
};

// Paint the tiny ornaments once at high resolution. The silhouettes,
// mirrored highlights and carved facets stay legible at close range.
export const finishes={
  red:["#fff3cb","#ffa597","#da251b","#950413","#400313","#cb1f14"],
  gold:["#fffffc","#fff3bb","#e69e31","#b56514","#522508","#f0a533"],
  white:["#ffffff","#fffbeb","#d9cab4","#96877f","#473331","#eac395"],
  blue:["#ffffff","#c4f7ff","#46b6f7","#226eb7","#082947","#98ecff"],
  pink:["#ffffff","#ffeaf7","#ed79bc","#bb246d","#440f41","#ffadd7"],
  teal:["#ffffff","#b7fff4","#20d2bc","#087570","#032e3d","#25ecd4"]
};

// The same picked colour has two physical roles. Pigment keeps the selected
// value (including black), while an emitter needs a luminous core.
function shade(rgb,amount=0){
  return "#"+rgb.map(value=>{
    const v=amount<0?value*(1+amount):value+(1-value)*amount;
    return Math.round(255*v).toString(16).padStart(2,"0");
  }).join("");
}
export function enamel(hex){
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  return [shade(rgb,.94),shade(rgb,.61),hex,shade(rgb,-.31),shade(rgb,-.72),shade(rgb,.26)];
}

// Only one mutable set of light brushes is needed for the colour picker.
// The six named finishes and three original light presets are immutable.
export function customLights(make,paintBloom,ornament){
  const theme={};
  function refresh(key,stops,flare){
    if(!theme[key])theme[key]=make(128,128,()=>{});
    const c=theme[key].getContext("2d");
    c.clearRect(0,0,128,128);c.save();
    paintBloom(c,stops,flare);c.restore();
  }
  return (hex,topper,garland)=>{
    if(theme.hex!==hex){
      const rgb=lampRGB(hex);
      const core=shade(rgb,.65),white=shade(rgb,.95),pale=shade(rgb,.34);
      const tint=shade(rgb,.15),color=shade(rgb),edge=shade(rgb,-.14);
      const power=1-.15*Math.min(...rgb);
      const alpha=f=>Math.round(power*f*255).toString(16).padStart(2,"0");
      refresh("bulb",[[0,white],[.1,core],[.22,tint+alpha(.83)],[.48,color+alpha(.42)],[1,edge+"00"]]);
      refresh("point",[[0,white],[.24,core],[.5,color+alpha(.76)],[1,edge+"00"]]);
      refresh("ruby",[[0,white],[.21,pale],[.34,tint+alpha(.9)],[.55,color+alpha(.47)],[1,edge+"00"]]);
      refresh("halo",[[0,pale+alpha(.64)],[.36,color+alpha(.34)],[1,edge+"00"]]);
      refresh("shine",[[0,white],[.21,core+alpha(.68)],[.58,color+alpha(.17)],[1,edge+"00"]],white);
      theme.hex=hex;theme.color=color;
      theme.ice=rgb.map(v=>Math.round(255*(.15+.85*v)));
      theme.trail=[core,tint,color+"42",edge+"00"];
      theme.facets=[.81,-.16,.42,-.48,.23,-.27,.93,-.05,.62,-.19].map(a=>shade(rgb,a));
      theme.rgb=theme.facets.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
      theme.wave={
        themes:[theme,theme,theme],
        light:[tint,pale,color],frost:[core,white,shade(rgb,.79)],
        glowTint:[color,edge,tint]
      };
    }
    if(topper!=="star")theme[topper]=ornament(topper,theme.color,"crown");
    if(garland==="pearls")theme.accent=theme.pearl=ornament("ball",theme.color,"pearl");
    return theme;
  };
}

export function ornaments(make,line,oval,polygon,baubles,paintBall){
  const cache=new Map();
  const slots=new Map();
  function paint(c,kind,metal){
    c.translate(96,96);c.scale(1.5,1.5);
    c.lineJoin=c.lineCap="round";
    const [white,pale,base,shade,dark,glow]=metal;
    const gloss=c.createLinearGradient(-58,-30,48,30);
    [shade,base,pale,base,shade,dark,glow].forEach((s,i)=>gloss.addColorStop(i/6,s));
    const gold=c.createLinearGradient(-43,0,48,0);
    ["#793010","#e69522","#fff8c7","#cc781a","#ffe47d","#a05316"].forEach((s,i)=>gold.addColorStop(i/5,s));
    const fill=(color,border,width=1.8)=>{
      c.fillStyle=color;c.fill();
      if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}
    };
    const edge=(color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.stroke()};
    if(kind==="star"||kind==="crystal"){
      const star=kind==="star";
      const vertices=star?Array.from({length:10},(_,i)=>{
        const r=i%2?27:62;
        return [r*sin(i*tau/10),-r*cos(i*tau/10)];
      }):[[0,-61],[33,-25],[30,14],[0,61],[-30,14],[-33,-25]];
      const center=star?[-3,-6]:[2,-13];
      for(let j=0;j<vertices.length;j++){
        const p=vertices[j],q=vertices[(j+1)%vertices.length];
        polygon(c,[white,shade,pale,dark,glow,shade,base,dark,pale,base][j],[...center,...p,...q]);
        line(c,...p,...q,2.1,white);
        if(!star){
          line(c,...center,...q,1.1,pale);
          polygon(c,j%2?pale:base,[...p,...q,(p[0]+q[0])/3,(p[1]+q[1])/3]);
        }
      }
      line(c,center[0],center[1],...vertices[0],2.1,white);
    }else if(kind==="snow"){
      for(let j=0;j<6;j++){
        c.rotate(tau/6);
        for(const [color,width] of [[dark,8.6],[gloss,6.9],[pale,2.7]]){
          line(c,0,0,0,-56,width,color);
          for(const side of [1,-1]){
            line(c,0,-17,side*14,-29,width,color);
            line(c,0,-33,side*14,-45,width,color);
          }
        }
        polygon(c,white,[-4,-54,0,-62,4,-54,0,-48]);
        line(c,-1,-9,-1,-51,1.4,white);
      }
      oval(c,0,0,13,13,gloss);oval(c,-2,-2,6,6,white);
    }else if(kind==="bell"){
      oval(c,0,45,13,13,gold);
      c.beginPath();c.arc(0,-49,9,0,tau);edge("#fff4b7",5.5);
      c.beginPath();c.moveTo(0,-45);
      c.bezierCurveTo(47,-45,22,3,56,36);
      c.lineTo(56,38);c.lineTo(-56,38);
      c.bezierCurveTo(-22,3,-47,-45,0,-45);
      fill(gloss,pale);
      oval(c,0,37,56,9,dark);
      c.beginPath();c.ellipse(0,36,56,8,0,0,tau);edge(gold,5);
      c.beginPath();c.moveTo(-40,18);c.quadraticCurveTo(0,12,40,18);edge(gold,5);
      c.beginPath();c.moveTo(-11,-33);c.quadraticCurveTo(-24,-28,-27,8);edge(white,5);
    }else if(kind==="bow"){
      for(let j=0;j<2;j++){
        c.scale(-1,1);
        polygon(c,gloss,[0,0,22,-2,49,42,29,37,18,56]);
        c.beginPath();c.moveTo(0,0);
        c.bezierCurveTo(52,-68,60,-36,56,11);
        c.bezierCurveTo(54,34,17,4,0,0);fill(gloss,pale,2.7);
        c.beginPath();c.moveTo(6,0);c.quadraticCurveTo(55,-11,55,10);
        c.quadraticCurveTo(49,24,6,0);fill(dark,base);
        c.beginPath();c.moveTo(16,-9);c.quadraticCurveTo(32,-31,45,-31);edge(pale,3.6);
      }
      oval(c,0,1,13,15,gold);
      oval(c,-2,-3,7,8,glow);oval(c,-4,-6,3,3,white);
    }else if(kind==="candy"){
      c.rotate(.37);
      c.beginPath();c.moveTo(-17,54);c.lineTo(-17,-29);
      c.bezierCurveTo(-17,-65,34,-64,34,-25);
      edge(dark,23);edge("#fffbea",20);
      c.setLineDash([12,13]);edge(base,20);c.setLineDash([]);
      c.translate(-4,-1);c.beginPath();c.moveTo(-17,50);c.lineTo(-17,-29);
      c.bezierCurveTo(-17,-67,36,-64,36,-25);edge("#ffffffc7",4);
    }else if(kind==="heart"){
      const ruby=c.createRadialGradient(-26,-29,0,-2,-2,58);
      [white,pale,base,shade,dark,glow].forEach((color,i)=>ruby.addColorStop([0,.14,.44,.73,.9,1][i],color));
      c.beginPath();c.moveTo(0,57);
      c.bezierCurveTo(-112,-17,-37,-80,0,-32);
      c.bezierCurveTo(37,-80,112,-17,0,57);
      fill(ruby,pale,3.2);
      c.beginPath();c.moveTo(-47,-16);c.quadraticCurveTo(-46,-38,-25,-39);edge(white,5);
      c.beginPath();c.moveTo(15,33);c.quadraticCurveTo(50,6,49,-7);edge(pale,2);
    }
  }
  return (kind,color,slot)=>{
    if(color[0]==="#"){
      // Store a surface per pin position (plus crown and pearl), never
      // per hex value. Repainting a swatch must not recolour any other pin.
      if(!slots.has(slot))slots.set(slot,{image:make(192,192,()=>{})});
      const entry=slots.get(slot);
      if(entry.kind!==kind||entry.color!==color){
        const c=entry.image.getContext("2d");
        c.clearRect(0,0,192,192);c.save();
        if(kind==="ball"){
          c.scale(192/128,192/148);
          paintBall(c,enamel(color));
        }else paint(c,kind,enamel(color));
        c.restore();
        entry.kind=kind;entry.color=color;
      }
      return entry.image;
    }
    if(kind==="ball")return baubles[color];
    const key=kind+"."+color;
    if(!cache.has(key))cache.set(key,make(192,192,c=>paint(c,kind,finishes[color])));
    return cache.get(key);
  };
}
