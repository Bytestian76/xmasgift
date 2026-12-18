import {createIntro} from "./fallbackIntro.js";
import {createWave,top,iceY} from "./fallbackWave.js";
import {createWinter} from "./fallbackWinter.js";
import {DEFAULT_DESIGN,normalizeDesign,normalizeHex} from "../shared/design.js";
import {treeRadius} from "./profiles.js";
import {autoOrnaments,overlap,pinHeight} from "./trimmings.js";
import {customLights,enamel,finishes,foliage,ornaments,pick,project,pinPoint,localY,worldY} from "./fallbackDesign.js";

// A software renderer for browsers that cannot create a WebGL 2 context.
// All reusable brush marks are drawn here, in memory, from curves and strokes.
export function createFallback(canvas,design=DEFAULT_DESIGN) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const tau = Math.PI * 2;
  const {sin, cos, abs, sqrt, floor, max, min} = Math;
  const clamp = n => max(0, min(1, n));
  function ease(x) {
    const t=clamp(x);
    return t*t*(3-2*t);
  }
  function random(seed) {
    return () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  }
  const rand = random(618340);
  const make = (w, h, paint) => {
    const c = typeof OffscreenCanvas !== "undefined"
      ? new OffscreenCanvas(w,h) : canvas.cloneNode(false);
    c.width=w; c.height=h;
    paint(c.getContext("2d"));
    return c;
  };
  const colorRamp = (g, colors) => {
    colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
    return g;
  };
  function line(c,x,y,x2,y2,w,color) {
    c.strokeStyle=color; c.lineWidth=w;
    c.beginPath(); c.moveTo(x,y); c.lineTo(x2,y2); c.stroke();
  }
  function polygon(c,fill,points) {
    c.fillStyle=fill;
    c.beginPath(); c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath(); c.fill();
  }
  function oval(c,x,y,a,b,color) {
    c.fillStyle=color;
    c.beginPath(); c.ellipse(x,y,a,b,0,0,tau); c.fill();
  }
  function paintBloom(c,stops,flare) {
    const g=c.createRadialGradient(64,64,0,64,64,64);
    stops.forEach(([t,col])=>g.addColorStop(t,col));
    c.fillStyle=g;c.fillRect(0,0,128,128);
    if(flare) {
      c.translate(64,64);
      for(let i=0;i<4;i++){
        polygon(c,flare===true?"#fff7ce":flare,[0,-64,3,-7,10,0,-10,0,-3,-7]);
        c.rotate(tau/4);
      }
    }
  }
  function bloom(stops,flare) {
    return make(128,128,c=>paintBloom(c,stops,flare));
  }
  const lamp=bloom([[0,"#fffffd"],[.085,"#fffccd"],[.12,"#ffe1a0"],[.2,"#ffb434af"],[.45,"#ff8b325b"],[1,"#f9571100"]]);
  const ruby=bloom([[0,"#fff6d5"],[.23,"#ff9880"],[.33,"#ff4d38e6"],[.5,"#ff261079"],[1,"#ed021000"]]);
  const dust=bloom([[0,"#fff"],[.26,"#fffddb"],[.44,"#ffdb80cf"],[.63,"#ffb53642"],[1,"#ffa52900"]]);
  const glint=bloom([[0,"#fff"],[.18,"#fff7c89e"],[.54,"#ffc1422a"],[1,"#ffa31a00"]],true);
  const flake=bloom([[0,"#fff"],[.3,"#f8fbff"],[.6,"#f1faff7d"],[1,"#badfff00"]]);
  const aura=bloom([[0,"#ffecc8a8"],[.21,"#ffb84676"],[.48,"#ffad3539"],[.8,"#fda32b0f"],[1,"#f7973100"]]);
  const shadow=bloom([[0,"#03091be3"],[.52,"#01081d96"],[.8,"#08132940"],[1,"#09102500"]]);
  const themes=[
    {bulb:lamp,point:dust,halo:aura,shine:glint,metal:"gold"},
    {bulb:bloom([[0,"#fff"],[.1,"#dbffff"],[.22,"#9eeaffcb"],[.51,"#51aaff6f"],[1,"#547eff00"]]),
     point:bloom([[0,"#fff"],[.26,"#e7ffff"],[.52,"#75e3ffb5"],[1,"#369bff00"]]),
     halo:bloom([[0,"#bbffffab"],[.4,"#8ac2ff59"],[1,"#3562f700"]]),
     shine:bloom([[0,"#fff"],[.24,"#ceffffa6"],[1,"#94e0ff00"]],true),metal:"blue"},
    {bulb:bloom([[0,"#fff"],[.1,"#ffe2f6"],[.22,"#ffadcfcd"],[.51,"#ff638661"],[1,"#d931aa00"]]),
     point:bloom([[0,"#fff"],[.26,"#fff3ff"],[.52,"#ffbbf8b6"],[1,"#ff74ae00"]]),
     halo:bloom([[0,"#ffdce5bb"],[.4,"#ff7eb759"],[1,"#b317a900"]]),
     shine:bloom([[0,"#fff"],[.24,"#ffd5ffa6"],[1,"#ff71ce00"]],true),metal:"pink"}
  ];
  const intro=createIntro(ctx,{stamp,lamp,glint,dust,aura,flake,random,bloom});
  const wave=createWave(ctx,themes,stamp,random);
  function stamp(img,x,y,r,alpha=1) {
    if(r<=0||alpha<.01)return;
    ctx.globalAlpha=clamp(alpha);
    ctx.drawImage(img,x-r,y-r,r*2,r*2);
  }

  // A small spray has a woody spine, side shoots and rows of tapered needles.
  function makeSprays(model){
    const rand=random(618340);
    return Array.from({length:18},(_,i)=>make(176,120,c=>{
      const tone=foliage[model][floor(i/6)];
      const bend=rand()*24-12;
      c.translate(10,60); c.lineCap="round";
      line(c,0,0,137,bend,4,tone[1]);
      for(let j=0;j<21;j++){
        const u=j/21, s=j%2?1:-1;
        const x=u*126,y=u*bend+s*3;
        const dx=28+rand()*19-u*17, dy=(1-u*.73)*(25+rand()*19)*s;
        line(c,x,y,x+dx,y+dy,3,tone[1]);
        for(let k=0;k<38;k++){
          const t=rand(), v=rand()*2-1;
          const bx=x+t*dx, by=y+t*dy;
          const l=rand()*.33+.25;
          const ex=bx+(dx+dy*v)*l,ey=by+(dy-dx*v)*l;
          const col=tone[min(4,floor(rand()*2.8+t*1.48+(s<0?.15:0)))];
          polygon(c,col,[bx-1,by-1.5,bx+1,by+1.5,ex,ey]);
        }
      }
      const snowy=model==="frost",rose=model==="rose";
      if(snowy||rose||i%3===2){
        const count=snowy?164:rose?76:126;
        for(let j=0;j<count;j++){
          const t=rand(),x=18+124*t,y=bend*t-(1-t*.7)*(13+rand()*22);
          c.globalAlpha=.35+rand()*.52;
          const color=rose?(rand()>.23?"#ffbed1":"#fff3d6"):
            rand()>(snowy?.66:.25)?"#9db9c9":"#f4f5ee";
          oval(c,x,y,1.1+rand()*5,1+rand()*2.8,color);
        }
      }
    }));
  }

  function paintBall(c,colors,rand=random(51483)){
    c.fillStyle="#c38d41"; c.fillRect(50,13,28,15);
    for(let k=0;k<6;k++)line(c,53+k*4,14,53+k*4,25,1.8,"#ffe49c");
    c.beginPath(); c.arc(64,10,7,0,tau); c.strokeStyle="#e2bd6f"; c.lineWidth=2;c.stroke();
    const g=c.createRadialGradient(40,46,2,65,85,61);
    [0,.09,.36,.67,.88,1].forEach((stop,i)=>g.addColorStop(stop,colors[i]));
    oval(c,64,85,61,61,g);
    c.save(); c.translate(43,47); c.rotate(-.55);
    oval(c,0,0,17,6,"#fffcedc9"); c.restore();
    for(let j=0;j<12;j++){
      const x=rand()*104-52;
      oval(c,64+x,72+rand()*23+(x/40)**2*6,1+rand()*2,1+rand()*2,"#ffdc8ab8");
    }
    c.strokeStyle="#ffecab9e"; c.lineWidth=2.7;
    c.beginPath();c.arc(64,85,57,.08,1.68);c.stroke();
  }
  const baubles={};
  for(const [color,colors] of Object.entries(finishes))baubles[color]=make(128,148,c=>paintBall(c,colors,rand));
  const ornament=ornaments(make,line,oval,polygon,baubles,paintBall);
  const sampleCustom=customLights(make,paintBloom,ornament);

  const boxes=[["#c72c24","#7a0c19","#420e1b"],["#f4dfb6","#caa076","#87542f"],["#166959","#133f36","#062c2b"]]
    .map(([light,mid,dark])=>make(164,162,c=>{
      polygon(c,colorRamp(c.createLinearGradient(0,70,44,151),[light,mid]),[8,52,107,59,107,157,8,143]);
      polygon(c,dark,[107,59,156,48,156,132,107,157]);
      for(let i=0;i<80;i++)oval(c,12+rand()*90,73+rand()*69,1,1,"#faea9591");
      polygon(c,light,[4,42,65,29,160,41,108,59]);
      polygon(c,mid,[4,42,108,59,108,76,4,60]);
      polygon(c,dark,[108,59,160,41,160,56,108,76]);
      const gold=colorRamp(c.createLinearGradient(45,0,68,0),["#9a4c14","#ffeaa2","#c38322","#fff598"]);
      polygon(c,gold,[45,49,93,34,114,36,68,53,68,152,45,149]);
      polygon(c,"#d69231",[34,36,47,33,144,46,144,138,129,146,129,51]);
      c.translate(83,43); c.lineWidth=8;
      for(const s of [1,-1]){
        c.beginPath(); c.moveTo(0,0);
        c.bezierCurveTo(s*58,-84,s*76,6,0,0);
        c.strokeStyle=colorRamp(c.createLinearGradient(0,-38,0,4),["#fffbbb","#c7721f","#fff3a6","#975118"]);
        c.stroke();
      }
      oval(c,0,-3,10,8,"#ffd771");
    }));

  let width,height,scale,cx,cy,dpr,snow,stars;
  const winter=createWinter(canvas,ctx,{make,random,bloom,stamp,line,oval});

  const objects=[],tiers=Array.from({length:17},()=>[]);
  let motion,pattern,bodyCount=0,autoKey,bodyKey;
  const automatic=[];
  let sprays,foliageModel,projection;
  const rnd=a=>(motion()*2-1)*a;
  function reseed(seed){
    motion=random(seed);pattern=random(169443^seed);
  }
  function add(kind,angle,r,y,size,index,layer=clamp((y+3.67)/7)) {
    const phi=pattern()*tau, d=3.02*(pattern()<.55?.92+.12*pattern():sqrt(pattern()));
    const hx=sin(phi)**3*d+.1*(pattern()-.5);
    const hy=-(13*cos(phi)-5*cos(phi*2)-2*cos(phi*3)-cos(phi*4))*d/16-.91;
    const p={kind, angle, r, y, size, index, layer, spin:motion(), pulse:motion()*tau,
      fly:motion()*4.5+1, lift:motion()*7-3.5, depth:0, x:0, yy:0, side:0, stretch:1,
      hx,hy,hz:(pattern()-.5)*.86, scatter:pattern()};
    objects.push(p);
    return p;
  }
  function makeBody(model,garland){
    objects.length=0;
    for(const tier of tiers)tier.length=0;
    if(foliage[model]&&foliageModel!==model){
      sprays=makeSprays(model);
      foliageModel=model;
    }
    const ribbon=model==="ribbon",dust=model==="starlight";
    reseed(783911);
    for(let row=0;row<=16;row++){
      const u=row/16,ring=7+floor(u*22);
      const y=-3.15+u*6.42,h=worldY(y);
      const radius=model==="classic"?.39+u*2.53:treeRadius(h,model);
      for(let j=0;j<ring;j++){
        const angle=j*tau/ring+row*2.381+rnd(.07);
        const length=radius*(1+rnd(.07)),level=y+rnd(.13);
        if(ribbon||dust){
          // Preserve the rise of all seventeen tiers, replacing the
          // individual needles with stars in the two leafless models.
          const count=ribbon?4:13;
          for(let k=0;k<count;k++){
            const yy=level+rnd(.28),rad=treeRadius(worldY(yy),model);
            const fill=motion()<.81?.87+.16*motion():sqrt(motion());
            const a=dust&&k%3===0?tau*(3.81*(1-u)+k%5/5)+rnd(.21):angle+rnd(.39);
            const p=add("spark",a,rad*fill,yy,.017+.066*motion()**2,k,u);
            tiers[row].push(p);
          }
        }else{
          const segments=3+floor(u*3);
          for(let k=0;k<segments;k++){
            const v=(k+1)/segments;
            tiers[row].push(add("spray",angle+rnd(.08),length*v,level+(v-1)*(.58+u*.44),
              (.58+.46*u)*(1+rnd(.13)),floor(motion()*6),u));
            if(v>.5)tiers[row].push(add("spray",angle+.144,length*v*.94,level+(v-1)*(.58+u*.46)-.16,
              (.42+.41*u)*(1+rnd(.11)),floor(motion()*6),u));
          }
        }
        if(motion()<.69)add("bulb",angle,length+.1,level-.095,.21+motion()*.11,j,u);
      }
    }
    // Two counterposed ribbons and a thinner reverse helix inside.
    if(ribbon)for(let strip=0;strip<3;strip++){
      let prev;
      const count=strip===2?188:306;
      for(let i=0;i<=count;i++){
        const t=i/count,a=tau*((1-t)*(strip===2?-4.6:6.1)+(strip===1?.5:0));
        const h=8.15-7.04*t,r=treeRadius(h,model);
        const y=localY(h+.052*sin(3*a)*t),twist=.49*sin(a*2.5+3*(1-t))+.28;
        const size=(strip===2?.068:.254)*min(1,r*1.65+.08)*cos(twist);
        const p=add("band",a,r*(strip===2?.79:.96)+.052*min(1,r*2),y,size,strip,t);
        if(prev)prev.next=p;
        prev=p;
      }
    }
    if(garland!=="none"){
      const pearls=garland==="pearls",count=pearls?434:1430;
      for(let j=0;j<count;j++){
        const t=(j/count)**.72,angle=(pearls?4.57:5.84)*tau*t+(pearls?.64:0);
        const y=-3.67+t*7+(pearls?.142:.083)*sin(angle*(pearls?5:3.88));
        const r=model==="classic"?.32+t*2.97:treeRadius(worldY(y),model)+.25;
        if(pearls){
          add("pearl",angle,r,y,(.04+.036*t)*(j%7===0?1.37:1),j);
          if(j%7===0)add("bulb",angle,r+.025,y,.18,j);
        }else{
          add("light",angle,r+rnd(.052),y+rnd(.068),motion()*.044+.011,j);
          if(j%6===0)add("bulb",angle,r,y,.139+motion()*.107,j);
          if(j%4===0)add("light",angle,r+.22+motion()*.52,y+rnd(.39),.015+motion()*.043,j);
        }
      }
    }
    reseed(74023);
    for(let j=0;j<16;j++){
      const size=.46+motion()*.43;
      add("gift",j*tau/16+motion()*.11,2.37+(j%2)*.38+rnd(.21),4.25-size*.49,size,j%3);
    }
  }

  // A drag only replaces the hand-placed ornaments. It cannot restart
  // the reveal, change the snow field or reroll the existing decorations.
  const pins=[];
  let previewing=false;
  function previewPin(index,pin){
    const p=pins[index];
    if(!p||!pin)return;
    const point=pinPoint(pin,design.model);
    p.angle=point.angle;p.r=point.r;p.y=point.y;p.size=point.size;
    p.layer=clamp((point.y+3.67)/7);
    previewing=true;
  }
  function finishPin(p,pin,i){
    p.image=ornament(pin.kind,pin.color,i);
    p.ball=pin.kind==="ball";
  }
  function setDesign(value){
    const previous=design;
    design=normalizeDesign(value);
    const {model,garland,density,seed,palette}=design;
    const body=model+"/"+garland;
    if(body!==bodyKey){
      makeBody(model,garland);
      bodyCount=objects.length;bodyKey=body;
    }
    const auto=[body,density,seed,palette,...design.ornaments].join("/");
    // Changing only a colour, light mode, topper or snowfall does not
    // invalidate the positions or the clearance checks of any ornament.
    if(!previewing&&auto===autoKey&&design.pins.length===pins.length&&design.pins.every((pin,i)=>{
      const old=previous.pins[i];
      return pin.a===old.a&&pin.y===old.y&&pin.size===old.size;
    })){
      design.pins.forEach((pin,i)=>{
        const old=previous.pins[i];
        if(pin.kind!==old.kind||pin.color!==old.color)finishPin(pins[i],pin,i);
      });
      return;
    }
    previewing=false;
    objects.length=bodyCount;
    if(auto!==autoKey){
      automatic.length=0;
      reseed(88001^seed);
      for(const o of autoOrnaments({...design,pins:[]},y=>treeRadius(y,model))){
        const p=add("ornament",o.a,o.radius,localY(o.y),o.size,o.id);
        p.image=ornament(o.kind,o.color);p.ball=o.kind==="ball";
        automatic.push([o,p]);
      }
      autoKey=auto;objects.length=bodyCount;
    }
    const manual=design.pins.map(pin=>{
      const point=pinPoint(pin,model);
      return {pin,a:point.angle,radius:point.r,y:pinHeight(pin),size:point.size};
    });
    for(const [o,p] of automatic){
      if(!manual.some(m=>overlap(o,m)))objects.push(p);
    }
    reseed(26277);
    pins.length=0;
    for(const {pin,a,radius,y,size} of manual){
      const p=add("ornament",a,radius,localY(y),size,0);
      finishPin(p,pin,pins.length);
      pins.push(p);
      p.manual=true;
    }
  }
  setDesign(design);
  const projectPin=pin=>project(pin,design.model,projection);
  const pickPin=(x,y,size=2)=>pick(x,y,size,design.model,projection);

  function resize(w,h,pixelRatio=1,centerX=w*.5,centerY=h*.5,unit=min(w/7.6,h/10.8)) {
    if(!w||!h)return;
    const change=width!==w||height!==h||dpr!==min(pixelRatio,2,sqrt(3500000/w/h));
    width=w;height=h;cx=centerX;cy=centerY;scale=unit;
    if(!change)return;
    dpr=min(pixelRatio,2,sqrt(3500000/w/h));
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    winter.resize(width,height,dpr);
    const r=random(4471);
    stars=Array.from({length:min(85,floor(w*h/12000)+10)},()=>[r()*w,r()*h*.7,r()*3+1,r()*tau]);
    snow=Array.from({length:2*min(340,floor(w*h/5200)+78)},()=>{
      const z=r()**2.6;
      return [r()*w,r()*h,z,.7+z*5,r()*tau];
    });
  }

  const facets=[
    ["#fff6b5","#db8325","#ffe383","#b85115","#ffd76b","#da7019","#fff8cf","#ee8e15","#fff0b4","#e49528"],
    ["#c6f9ff","#3879c2","#8bdbff","#2853a7","#6dc3ff","#2376de","#d1ffff","#4093ea","#ccfdff","#5da8eb"],
    ["#fff1f8","#ca467a","#ffbfe6","#ac3f76","#ffabd4","#e0579c","#ffe7f9","#e672b8","#ffe1f4","#da6794"]
  ];
  const starHit={},starY=top,starRadius=.526;
  function star(time,b,theme) {
    const y=starY;
    stamp(theme.halo,0,y,1.67+b*.6,.58+.08*sin(time*2));
    if(design.topper!=="star"){
      const crystal=design.topper==="snow",size=crystal?.584:.6+.012*sin(time*2.1);
      ctx.save();ctx.translate(0,y);
      ctx.rotate(crystal?.16*sin(time*.48):.036*sin(time*.71));
      stamp(theme[design.topper],0,0,size);
      stamp(theme.shine,-.25,-.27,.17+.05*sin(time*2.4),.78);
      if(crystal)stamp(theme.shine,.36,.218,.134,.72);
      ctx.restore();return;
    }
    const colors=theme.facets;
    const points=[];
    for(let i=0;i<10;i++){
      const a=i*tau/10+.045*sin(time*.71), r=i%2?.232:starRadius;
      points.push([r*sin(a)*(.968+.032*cos(time)),y-r*cos(a)]);
    }
    ctx.globalAlpha=1;
    for(let j=0;j<10;j++){
      const p=points[j],q=points[(j+1)%10];
      polygon(ctx,colors[j],[.055*sin(time*.8),y+.029*cos(time*.77),...p,...q]);
      line(ctx,...p,...q,.014,colors[6]);
    }
    stamp(theme.bulb,0,y,.82,.31+.14*sin(time*3));
    stamp(theme.shine,points[2][0]*.84,points[2][1],.16+.08*sin(time*2.4),.7);
  }
  // Interpolate the reusable brushes once per colour change. Every bulb
  // and highlight then reads the same mix as the ice and the paper controls.
  const blended={};
  const types=["bulb","point","halo","shine","snow","heart","ruby","pearl","accent"];
  const palettes=themes.map((theme,i)=>({...theme,
    facets:facets[i],ruby,pearl:baubles.white,accent:baubles.gold,
    ice:[[255,189,88],[101,227,255],[255,129,210]][i],
    snow:ornament("snow",i?theme.metal:"white"),
    heart:ornament("heart",i?theme.metal:"red")
  }));
  const band=(tones,edge="#ffc659")=>make(16,128,c=>{
    const [white,pale,base,shade,dark]=tones;
    const g=c.createLinearGradient(0,0,0,128);
    [white,edge,dark,base,pale,shade,dark,edge,white].forEach((tone,j)=>
      g.addColorStop([0,.038,.069,.23,.38,.66,.87,.961,1][j],tone));
    c.fillStyle=g;c.fillRect(0,0,16,128);
    for(let y=3;y<124;y+=5)line(c,0,y,16,y,.75,"#fffbd53a");
  });
  const silk=["red","gold"].map(key=>band(finishes[key]));
  let tintedSilk,silkHex;
  for(const key of types){
    const image=palettes[0][key];
    blended[key]=make(image.width,image.height,()=>{});
  }
  const rgb=facets.map(set=>set.map(color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16))));
  let lastBlue=-1,lastPink=-1,lastWeight=-1,lastHex,lastTopper,lastGarland;
  function sampleTheme(blue,pink,custom,weight){
    if(weight>.997)return custom;
    if(blue+pink>1-weight){
      const k=(1-weight)/(blue+pink);
      blue*=k;pink*=k;
    }
    const weights=[clamp(1-blue-pink-weight),blue,pink,weight];
    const index=weights.findIndex(w=>w>.997);
    if(index>=0)return palettes[index];
    if(abs(blue-lastBlue)+abs(pink-lastPink)+abs(weight-lastWeight)<.005&&
      custom?.hex===lastHex&&lastTopper===design.topper&&lastGarland===design.garland)return blended;
    lastBlue=blue;lastPink=pink;lastWeight=weight;lastHex=custom?.hex;
    lastTopper=design.topper;lastGarland=design.garland;
    for(const key of types){
      if((key==="heart"||key==="snow")&&key!==design.topper)continue;
      if((key==="pearl"||key==="accent")&&design.garland!=="pearls")continue;
      const texture=blended[key],c=texture.getContext("2d");
      c.clearRect(0,0,texture.width,texture.height);
      c.globalCompositeOperation="lighter";
      for(let i=0;i<4;i++){
        if(!weights[i])continue;
        const image=i===3?custom[key]:palettes[i][key];
        c.globalAlpha=weights[i];c.drawImage(image,0,0,texture.width,texture.height);
      }
    }
    blended.ice=palettes[0].ice.map((a,k)=>Math.round(a*weights[0]+
      palettes[1].ice[k]*blue+palettes[2].ice[k]*pink+(custom?.ice[k]??0)*weight));
    blended.facets=rgb[0].map((color,j)=>{
      const tone=color.map((a,k)=>Math.round(a*weights[0]+rgb[1][j][k]*blue+
        rgb[2][j][k]*pink+(custom?.rgb[j][k]??0)*weight));
      return "rgb("+tone.join(",")+")";
    });
    return blended;
  }

  // The three open-water orbits take on the current garland tint as the
  // splash settles. Light travels along one side of each fine ice thread.
  function iceLight(t,alpha,theme,m){
    if(alpha<.001)return;
    const rgb=theme.ice.join(",");
    ctx.save();ctx.globalCompositeOperation="lighter";
    for(const [i,r] of [3.73,5.16,6.59].entries()){
      const y=iceY,w=.25*sin(t*.44+2.31*i),x=cos(t*.31+i*1.77);
      const ramp=ctx.createLinearGradient(-r,0,r,0);
      ramp.addColorStop(0,"rgba("+rgb+",.28)");
      ramp.addColorStop(.41+.34*x,"rgba("+rgb+",.93)");
      ramp.addColorStop(.87,"rgba("+rgb+",.14)");
      ramp.addColorStop(1,"rgba("+rgb+",.49)");
      ctx.beginPath();ctx.ellipse(0,y,r,r*.12,0,0,tau);
      ctx.strokeStyle=ramp;
      ctx.globalAlpha=alpha*.09;ctx.lineWidth=.074;ctx.stroke();
      ctx.globalAlpha=alpha*(.71-.12*i);ctx.lineWidth=max(.87/m,.012);ctx.stroke();
      const phi=t*(i===1?-.38:.3)+2.44*i;
      stamp(theme.shine,r*cos(phi),y+r*.12*sin(phi),.15+w*.09,alpha*.81);
      for(let j=0;j<96;j++){
        const a=j*2.39996+i,off=r+.099*cos(j*7.22+.33*i);
        const shimmer=.5+.5*sin(a*53.+t*(2+j%3));
        stamp(theme.point,off*cos(a),y+off*.12*sin(a),.016+.012*shimmer,alpha*.55*shimmer);
      }
    }
    ctx.restore();
  }
  const buckets=Array.from({length:248},()=>[]);
  function render(time,rotation,burst=0,tilt=0,pose) {
    if(!width)return;
    if(pose)({cx,cy,scale}=pose);
    // Font/layout changes can momentarily leave zero space for the tree.
    if(!(scale>0&&Number.isFinite(scale)))return;
    const blue=pose?.blue??+(pose?.palette===1), pink=pose?.pink??+(pose?.palette===2);
    // Explicit null restores the selected preset on a customised card.
    const hex=pose?.customColor===undefined?design.lightColor:normalizeHex(pose.customColor);
    const weight=hex?clamp(pose?.customWeight??1):0;
    const custom=weight>0?sampleCustom(hex,design.topper,design.garland):null;
    if(custom&&design.model==="ribbon"&&silkHex!==hex){
      silkHex=hex;
      const tones=enamel(custom.color);
      tintedSilk=[band(enamel(tones[3]),tones[1]),band(enamel(tones[5]),tones[1])];
    }
    const theme=sampleTheme(blue,pink,custom,weight);
    wave.setColor(custom?.wave);
    const sec=pose?.sec??11;
    let view;
    if(sec<10.02){
      projection=null;
      view=intro.before(time,pose,width,height,dpr,custom);
      if(!view)return;
      ({cx,cy,scale}=view);
    }
    const detailShift=(pose?.weights?.[3]||0)*(3.985-Math.min(1.43,.166*height/scale)-Math.max(0,tilt)*3.36);
    const b=clamp(burst), fade=1-b, m=scale*dpr, X=cx*dpr,Y=cy*dpr+m*detailShift;
    starHit.x=cx;
    starHit.y=(Y+starY*m)/dpr;
    starHit.r=starRadius*scale;
    const heart=b*clamp(pose?.shape||0);
    const heartbeat=1+.042*(.5+.5*sin(time*4.5))**4, sway=.25*sin(time*.8);
    const hcos=cos(sway)*heartbeat,hsin=sin(sway)*heartbeat;
    const [base,low,high,detail]=pose?.weights||[1,0,0,0];
    const horizon=winter.draw(time,view?.blend??1,low,high,detail);
    const starLight=ease((sec-3.86)/1.6)*(1-ease(high*1.75));
    for(const [x,y,r,t] of stars)if(y>height*.15&&y<horizon+r){
      stamp(theme.shine,x,horizon-y,r*1.84,(.36+.32*sin(t+time))*starLight);
    }
    ctx.setTransform(m,0,0,m,X,Y);
    const floorLight=ease((sec-7.79)/1.21);
    ctx.globalAlpha=floorLight;
    ctx.drawImage(theme.halo,-4.6,3.23,9.2,2.35);
    ctx.globalAlpha=fade*floorLight;
    ctx.drawImage(shadow,-3.58,3.77,7.16,.86);
    if(foliage[design.model])line(ctx,0,2.06,0,4.21,.32,"#311f1a");
    // Project in the tree's local frame, then resolve coverage back to front.
    // Reusing buckets avoids sorting several thousand JavaScript objects.
    for(const bucket of buckets)bucket.length=0;
    const yaw=low*.53-high*.71-detail*.255+(view?.orbit||0);
    const pitch=.078+.053*tilt-.325*low+.46*high;
    projection={cx,cy:Y/dpr,scale,pitch,angle:rotation+yaw,w:width,h:height,ready:!view&&b<.02};
    if(Y+(iceY-2.8)*m<canvas.height){
      const settle=ease((sec-9.22)/.8);
      wave.ice(sec,time,m,fade*base*(1-settle));
      iceLight(time,(1-.36*b)*base*settle,theme,m);
    }
    wave.trails(sec,m,rotation+yaw,true);
    wave.needles(sec,m,rotation+yaw,tiers);
    if(sec>5.48)for(const p of objects){
      let grow=1;
      if(view&&sec<9.22){
        // Each tier first turns away from the stem, then opens to its
        // final radius. Leave the lacquer ornaments for the next pass.
        if(p.kind==="gift")grow=ease((sec-8.21-p.scatter*.48)/.49);
        else if(p.kind==="ornament"){
          // Do not place a bauble in midair if the light reaches its
          // height before the corresponding branch opens.
          const arrive=max(5.78+2.01*p.layer,8.21-2.87*p.layer);
          grow=ease((sec-arrive-p.spin*.23)/.35);
        }
        else if(p.kind==="spray"||p.kind==="spark"||p.kind==="band"){
          grow=ease((sec-5.48-p.layer*1.96-p.r*.041-p.spin*.07)/.32);
        }
        else grow=ease((sec-5.63-p.layer*1.97-p.spin*.11)/.27);
        if(grow<=0){p.growth=0;continue}
      }
      const spring=grow<1?sin(Math.PI*grow):0;
      const branch=p.kind!=="ornament"&&p.kind!=="gift";
      p.growth=grow+(branch?.11:.3)*spring;
      p.flash=spring;
      const unfold=branch?1-grow:0;
      const a=p.angle+rotation+yaw+unfold*.69+b*((p.spin-.5)*4+time*.14);
      const r=p.r*(1-.78*unfold)+b*p.fly, z=p.depth=r*cos(a);
      p.side=sin(a);
      p.stretch=1+z*.019;
      p.x=p.side*r*p.stretch;
      p.yy=p.y+z*pitch-.26*unfold+b*(p.lift+.36*sin(time+p.pulse));
      if(p.kind==="gift")p.yy+=p.size*.47*(1-p.growth);
      if(heart>0&&p.scatter>.16) {
        p.x+=(p.hx*hcos+p.hz*hsin-p.x)*heart;
        p.yy+=(p.hy*heartbeat+.13*sin(time*1.35+p.hx*.63)-p.yy)*heart;
      }
      const front=p.manual&&z>=0?.39:0;
      buckets[min(247,max(0,floor(124+(z+front)*14)))].push(p);
    }
    const intact=1-clamp(b*1.45), scatter=clamp(b*2.4);
    const lights=design.lights;
    const left=-X/m,right=(canvas.width-X)/m,top=-Y/m,bottom=(canvas.height-Y)/m;
    for(const bucket of buckets){
      for(const p of bucket){
        const x=p.x,y=p.yy,r=p.size*p.stretch*p.growth, z=p.depth;
        // Skip off-screen sprites in close-ups, including their largest halo.
        // A ribbon can cross the viewport even if its first point is outside.
        const extent=max(.25,r*3.1);
        if(p.kind!=="band"&&(x+extent<left||x-extent>right||y+extent<top||y-extent>bottom))continue;
        const pulse=.78+.22*sin(p.pulse+time*(1.53+p.spin*2));
        const flicker=b>0?pulse:lights==="steady"?.84:lights==="off"?0:lights==="chase"?
          .19+.81*(.5+.5*cos(worldY(p.y)*4.2-time*4.6))**3:pulse;
        if(heart>0&&p.scatter<heart*.75){
          const weight=p.scatter<.16?.47:1;
          stamp(theme.ruby,x,y,(.026+.09*p.spin)*weight,.83*pulse);
          continue;
        }
        if(p.kind==="spray"){
          if(intact>0){
            const side=p.side, a=(side<0?-1:1)*(.8*abs(side)+.19);
            const slope=.27+.31*p.spin;
            const tone=z<-.03?0:(p.spin<.17?2:1);
            ctx.globalAlpha=intact;
            ctx.setTransform(m*a,m*slope,-m*slope,m*a,X+x*m,Y+y*m);
            ctx.drawImage(sprays[tone*6+p.index],-r*.52,-r*.34,r,r*.68);
            ctx.setTransform(m,0,0,m,X,Y);
          }
          if(p.flash>0)stamp(theme.point,x,y,.084,p.flash*.85);
          if(b>0)stamp(p.index===2?theme.bulb:theme.point,x,y,(.023+.095*p.spin)*flicker,scatter);
        }else if(p.kind==="spark"){
          // The star-dust body has its own intrinsic colour, even with
          // the decorative lights switched off.
          const sparkle=p.spin>.962,brightness=.53+.47*flicker;
          const brush=!custom&&p.index%7===1?themes[1].point:p.index%4===2?flake:theme.point;
          stamp(sparkle?theme.shine:brush,x,y,r*(sparkle?2.92:1.21),
            (z<0?.63:.97)*brightness);
          if(p.index===0)stamp(theme.halo,x,y,.23*p.growth,.17*brightness);
        }else if(p.kind==="band"){
          const q=p.next;
          if(q?.growth&&intact>0){
            // Project each short section separately so the band passes
            // behind the ornaments on its return around the tree.
            ctx.globalAlpha=intact*(.67+.24*cos(p.angle+rotation+yaw)+.08*sin(3*p.angle));
            ctx.setTransform(m*(q.x-x),m*(q.yy-y),0,m*r*2,X+m*x,Y+m*(y-r));
            const face=p.index?1:0;
            if(weight<1)ctx.drawImage(silk[face],0,0,1.055,1);
            if(custom){
              ctx.globalAlpha*=weight;
              ctx.drawImage(tintedSilk[face],0,0,1.055,1);
            }
            ctx.setTransform(m,0,0,m,X,Y);
          }
          if(b>0)stamp(theme.point,x,y,.063,scatter);
        }else if(p.kind==="pearl"){
          if(intact>0){
            ctx.globalAlpha=intact*flicker;
            const bead=p.index%7?theme.pearl:theme.accent;
            ctx.drawImage(bead,0,bead.height*24/148,bead.width,bead.height*124/148,x-r,y-r,r*2,r*2);
          }
          if(b>0)stamp(theme.point,x,y,.057,scatter);
        }else if(p.kind==="bulb"){
          stamp(theme.bulb,x,y,r*flicker,1);
          if(p.index%13===0)stamp(theme.shine,x,y,r*.92,flicker**4);
        }else if(p.kind==="light"){
          stamp(theme.point,x,y,r*(1+.37*b),lights==="off"?.05:flicker);
        }else if(p.kind==="ornament"){
          const s=r*(1-b*.35);
          if(intact>0){
            ctx.globalAlpha=intact;
            ctx.drawImage(p.image,x-s,y-s*(p.ball?1.33:1),2*s,s*(p.ball?2.31:2));
          }
          if(p.flash>0)stamp(theme.shine,x-s*.34,y-s*.63,s*2.4,p.flash);
          if(p.index!==0)stamp(custom?theme.shine:glint,x-s*.34,y-s*.63,s*.91,flicker**6*intact);
          if(b>0)stamp(theme.point,x,y,.073,scatter);
        }else if(p.kind==="gift"){
          if(intact>0){
            ctx.globalAlpha=intact;
            ctx.drawImage(theme.halo,x-r*1.42,y-r*.23,r*2.84,r*1.52);
            ctx.drawImage(shadow,x-r*.82,y+r*.294,r*1.64,r*.31);
            ctx.drawImage(boxes[p.index],x-r*.5,y-r*.5,r,r);
          }
          if(b>0)stamp(custom?theme.shine:glint,x,y,.16,scatter);
        }
      }
    }
    if(view)intro.after(view,theme);
    ctx.setTransform(m,0,0,m,X,Y);
    wave.trails(sec,m,rotation+yaw,false);
    wave.crown(sec,m,true);
    if(sec<3.9){
      const glow=ease((sec-3.65)/.25);
      ctx.translate(0,-3.985*(1-glow));ctx.scale(glow,glow);
    }
    star(time,b,theme);
    wave.crown(sec,m,false);
    winter.reflect(time,fade*floorLight*(1-high)*(1-low),m,X,Y);
    winter.reflectHeart(time,heart*floorLight,m,X,Y,objects,theme.ruby,theme.point);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const count=snow.length*design.snow/2;
    for(let i=0;i<count;i++){
      const [x0,y0,z,r,t]=snow[i];
      const x=(x0+time*(4+z*11)+sin(t+time*.67)*19+(pose?.wind||0)*z*24+width+20)%(width+20)-10;
      const y=(y0+time*(15+58*z))%(height+20)-10;
      stamp(flake,x,y,r,(.44+.22*sin(t+time*.7))*(1-z*.46)*ease((sec-7.68-.52*z)/1.02));
    }
    ctx.globalAlpha=1;
  }
  return {resize,render,starHit,setDesign,projectPin,pickPin,previewPin,dispose:winter.dispose};
}
