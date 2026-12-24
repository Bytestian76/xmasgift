import './music.js';
import {revealEnd} from "./lens.js";
import {createFanfare} from './fanfare.js';
import {createWorld} from "./world.js";
import {createFallback} from "./fallback.js";
import {createRenderBudget,createFrameQueue,isIOSWeChat} from "./renderBudget.js";
import {initPost} from "./post.js";
import {normalizeDesign} from "../shared/design.js";

const $=id=>document.getElementById(id);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,k)=>a+(b-a)*k;
const reduce=matchMedia("(prefers-reduced-motion:reduce)");
const tall=matchMedia("(max-aspect-ratio:23/20)");
const notice=$('status');
let muted=false,playing=false,alertTimer;
function notify(message){
  notice.textContent=message;clearTimeout(alertTimer);
  alertTimer=setTimeout(()=>notice.textContent="",2550);
}
function play(kind){
  if(!muted)window.WinterMusic.chime(kind);
}
async function sound(){
  const want=!playing;
  muted=!want;playing=want;
  const active=await window.WinterMusic.setPlaying(want);
  if(playing!==want)return;
  playing=active;
  if(want&&!active)notify("Este navegador no puede reproducir la música");
  else if(want&&active)notify("Si no se oye, revisa el interruptor de silencio");
  $("music").setAttribute("aria-pressed",String(playing));
  $("music").setAttribute("aria-label",playing?"Pausar música":"Reproducir música");
  $("music").title=playing?"Pausar música":"Reproducir música";
}

function start(){
  const payload=JSON.parse($("personal").textContent);
  // Only the empty same-origin rehearsal shell accepts a parent draft.
  // Real letters always use their server-rendered content and deny framing.
  // Round-trip the entire recipe into this frame's realm. Direct parent
  // objects carry a different Object.prototype and fail plain-object checks.
  const card=payload?.preview?JSON.parse(window.frameElement?.treeDraftJSON??'null'):payload;
  const design=normalizeDesign(card?.design);
  const crownName={star:'estrella',heart:'corazón',snow:'copo de nieve'}[design.topper];
  $("star").setAttribute('aria-label','Toca la '+crownName+' de la copa para abrir la carta');
  const hosted=card?.hosted===true;
  const iosWeChat=isIOSWeChat(navigator);
  const budget=createRenderBudget(iosWeChat);
  const score=createFanfare();
  const post=initPost({
    getCard:()=>card,
    play:()=>play("open"),
    onFold:foldLetter
  });
  let canvas=$("world"),world,queue;
  try{
    // The default framebuffer receives only a full-screen triangle pair.
    const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:!iosWeChat,powerPreference:"high-performance"});
    if(gl){
      world=createWorld(canvas,gl,design,{iosWeChat});
      if(iosWeChat)queue=createFrameQueue(gl);
    }
  }catch(err){
    console.error(err);const copy=canvas.cloneNode(false);canvas.replaceWith(copy);canvas=copy;
  }
  if(!world)world=createFallback(canvas,design);
  // Keep the original surface (and its gesture listeners) in place if a
  // mobile browser reclaims the GPU. Reuse the current pose on both sides.
  const originalWorld=world;
  let recoveryCanvas,losses=0;
  canvas.addEventListener("webglcontextlost",e=>{
    e.preventDefault();
    if(recoveryCanvas)return;
    losses++;
    queue?.reset();
    originalWorld.releaseBuffers?.();
    recoveryCanvas=document.createElement('canvas');
    recoveryCanvas.className='scene-recovery';
    recoveryCanvas.setAttribute('aria-hidden','true');
    canvas.after(recoveryCanvas);
    world=createFallback(recoveryCanvas,design);
    resize();
  });
  canvas.addEventListener("webglcontextrestored",()=>{
    // On repeated loss keep the current 2D scene and gestures for this visit.
    if(!recoveryCanvas||(iosWeChat&&losses>1))return;
    world.dispose?.();
    world=originalWorld;
    recoveryCanvas.width=recoveryCanvas.height=1;
    recoveryCanvas?.remove();
    recoveryCanvas=null;
    resize();
  });
  const reopenLetter=()=>{if(phase==="free")readLetter()};
  $("open").onclick=$("again").onclick=reopenLetter;
  const star=$("star");
  star.onclick=reopenLetter;
  $("music").onclick=sound;
  let W,H,dpr,baseScale,centerY,centerX,z=1,zoom=1,tilt=0,aimTilt=0,rot=-.04,spin=0,focus=0,fullscreen=false,wind=0;
  let last=0,clock=0,animation=0,shape=0,burst=0,expanded=false,expansion=0;
  let phase="idle",sec=-1,charge=0,hold=null,palette=0,view=0,fx=true,blue=0,pink=0;
  let weights=[1,0,0,0];
  let letter=0,cinema=1,readX,readY,readScale,shineAge=0;
  let letterAim=0,cinemaAim=1;
  let quickRead=false,viewDelay=0,colourTime=1,fromBlue=0,fromPink=0,customWeight=0,fromCustom=0;
  const accent=design.lightColor?.slice(1).match(/../g).map(h=>parseInt(h,16));
  const paperTint={gold:.54,ivory:.82,edge:.31,foil:.67,high:.92,ink:0};
  // One interpolation drives the shader uniforms, ice and gilded controls.
  const metal={
    gold:[[240,207,146],[164,220,255],[255,188,204]],
    ivory:[[255,235,201],[219,244,255],[255,230,232]],
    edge:[[216,155,64],[89,157,228],[229,121,147]],
    foil:[[255,227,166],[183,231,255],[255,201,215]],
    high:[[255,250,221],[240,253,255],[255,244,240]],
    ink:[[72,40,21],[20,48,76],[87,29,46]]
  };
  function paintMetal(){
    for(const [name,[a,b,c]] of Object.entries(metal)){
      const rgb=a.map((v,j)=>{
        const custom=accent?(name==='ink'?accent[j]*.22+18:mix(accent[j],255,paperTint[name])):v;
        return Math.round(v+(b[j]-v)*blue+(c[j]-v)*pink+(custom-v)*customWeight);
      });
      body.style.setProperty('--'+name,'rgb('+rgb.join(',')+')');
    }
  }
  const stack=matchMedia("(max-aspect-ratio:9/10),(max-width:695px) and (orientation:portrait)");
  const body=document.body;
  const main=document.querySelector('main');
  const title=document.querySelector('h1');
  const views=[...document.querySelectorAll('[data-view]')];
  const colors=[...document.querySelectorAll('[data-theme]')];
  if(design.lightColor){
    const own=document.createElement('button');
    own.type='button';own.dataset.theme='3';
    own.title='Luz original '+design.lightColor;
    own.setAttribute('aria-label',own.title);
    own.style.setProperty('--own-light',design.lightColor);
    colors[0].parentElement.append(own);
    colors.push(own);
  }
  const setPhase=value=>{
    phase=body.dataset.phase=value;
    $("unwrap").inert=value!=="idle";
    main.inert=value!=="free";
    canvas.setAttribute('aria-label',value==="free"?"Árbol de Navidad: arrastra para girar, usa la rueda para acercar, haz clic o pulsa Espacio para abrir estrellas, toca la "+crownName+" de la copa o pulsa Enter para leer la carta":value==="read"?"Árbol de Navidad y aldea nevada, pulsa Esc para cerrar la carta":value==="idle"?"Caja de luz estelar, haz clic o pulsa Espacio para abrir":"Abriendo regalo, pulsa Esc para saltar");
  };
  if(hosted){
    body.classList.add("hosted");
    document.querySelector(".wish").textContent="El árbol de Navidad de "+card.to;
    $("open").lastChild.textContent="Toca la "+crownName+" para releer la carta";
  }
  if(design.lightColor||card?.theme){
    color(design.lightColor?3:Math.max(0,["gold","blue","pink"].indexOf(card.theme)));
    customWeight=+(palette===3);
    blue=+(palette===1);pink=+(palette===2);
  }
  colourTime=1;paintMetal();
  setPhase("idle");
  let pointers=new Map(),drag=false,dist=0,staticPose="";
  const instruction=document.querySelector('.action');
  function readFrame(){
    if(!post.isOpen())return;
    if(stack.matches){
      const top=post.deck.getBoundingClientRect().top;
      const air=Math.min(H*.117,top*.27);
      readScale=Math.max(1,Math.min(W/7.05,(top-air)/6.1));
      readX=W*.5;readY=air+4.19*readScale;
    }else{
      readX=W*.733;readY=H*.46;
      readScale=Math.min(W/15.8,H/11.54);
    }
    staticPose="";
  }
  if(window.ResizeObserver)new ResizeObserver(readFrame).observe(post.deck);
  // Follow camera motion in CSS pixels while keeping a finger-sized target.
  let starX,starY,starDiameter;
  function placeStar(){
    const {x,y,r}=world.starHit;
    const visible=r>0&&x+r>0&&x-r<W&&y+r>0&&y-r<H;
    if(star.hidden===visible)star.hidden=!visible;
    if(!visible)return;
    const diameter=Math.max(48,Math.ceil(2.2*r))+"px";
    if(diameter!==starDiameter)star.style.width=star.style.height=starDiameter=diameter;
    const sx=Math.round(x),sy=Math.round(y);
    if(sx===starX&&sy===starY)return;
    starX=sx;starY=sy;
    star.style.transform="translate3d("+sx+"px,"+sy+"px,0) translate(-50%,-50%)";
  }
  function resize(){
    const width=body.clientWidth,height=body.clientHeight;
    if(!width||!height)return;
    W=width;H=height;
    dpr=budget.ratio(W,H,devicePixelRatio);
    if(tall.matches){
      const head=title.getBoundingClientRect().bottom;
      const end=document.querySelector(".wish").getBoundingClientRect().top;
      const space=end-head;
      baseScale=Math.min(W/7.70,space/10.79);
      centerX=W*.5;centerY=(head+end)*.5-.3*baseScale;
    }else{
      centerX=W*.71;centerY=H*.457;
      baseScale=Math.min(W/13.9,H/11.67);
    }
    readFrame();
    world.resize(W,H,dpr);
    staticPose="";
  }
  function immersive(){
    fullscreen=!fullscreen;
    document.body.classList.toggle('focus',fullscreen);
    for(const node of [$("again"),$("music"),$("hint"),$("replay"),document.querySelector(".deck")])node.inert=fullscreen;
    main.inert=fullscreen||view!==0;
    $("focus").setAttribute("aria-pressed",String(fullscreen));
    $("focus").title=fullscreen?"Volver a la vista":"Modo inmersivo";
    $("focus").setAttribute("aria-label",$("focus").title);
    z=1;aimTilt=0;
  }
  $("focus").onclick=immersive;
  function selectView(i){
    viewDelay=i!==0 && view===0 && !fullscreen ? .105 : 0;
    view=i;z=1;aimTilt=0;spin=0;
    body.classList.toggle('alt',i!==0);
    main.inert=fullscreen||i!==0||phase!=="free";
    views.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    $("lens").querySelector("span").textContent=views[i].textContent;
    $("lens").title="Cambiar a "+views[(i+1)%4].textContent;
  }
  views.forEach((b,i)=>b.onclick=()=>selectView(i));
  $("lens").onclick=()=>selectView((view+1)%4);
  function color(i){
    fromBlue=blue;fromPink=pink;fromCustom=customWeight;colourTime=0;
    palette=i;body.dataset.color=i;
    colors.forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
  }
  colors.forEach((b,i)=>b.onclick=()=>color(i));
  function bloom(){
    if(phase!=="free")return;
    // Only the tight star shot crops the heart. Keep the chosen landscape
    // framing in the other views when switching between heart and tree.
    if(view===3)selectView(0);
    z=1;aimTilt=0;
    expanded=!expanded;
    instruction.textContent=expanded?"Toca para reunir estrellas":"Toca para abrir estrellas";
    play(expanded?"star":"open");
  }
  $("hint").onclick=bloom;

  function readLetter(){
    if(post.isOpen())return;
    if(fullscreen)immersive();
    pointers.clear();selectView(0);
    expanded=false;instruction.textContent="Toca para abrir estrellas";
    quickRead=phase==="free";
    setPhase("read");
    post.open(quickRead);
    if(!playing&&!muted)sound();
    readFrame();
  }
  function foldLetter(){
    setPhase("free");
    shineAge=0;
    canvas.focus({preventScroll:true});
  }
  function launch(){
    if(phase!=="idle"&&phase!=="free")return;
    hold=null;
    // Reduced motion keeps the unwrapping gesture without the chase camera.
    if(hosted&&reduce.matches){
      finish(true);
      return;
    }
    if(phase==="free"){
      score.stop();
      if(playing){sound();muted=!fx;}
      if(!hosted)color((palette+1)%3);
      pointers.clear();
      selectView(0);
      weights=[1,0,0,0];
      rot=-.04;zoom=1;
      burst=shape=expansion=tilt=focus=spin=wind=charge=0;
      expanded=false;instruction.textContent="Toca para abrir estrellas";
    }
    if(fx)score.start();
    sec=0;
    cinema=cinemaAim=1;letter=letterAim=0;
    setPhase("show");
    body.style.setProperty("--arrive","0");
    title.style.setProperty("--shine","-30%");
    staticPose="";
  }
  function finish(skip=false){
    if(skip){sec=11;score.stop()}
    charge=0;
    // The cinematic already includes the full-tree hold. Start the envelope
    // and reading camera together, without passing through the free view.
    readLetter();
    if(skip){letter=letterAim=1;cinema=cinemaAim=0}
    budget.reset();
  }
  $("fx").onclick=()=>{
    fx=!fx; muted=!fx;
    $("fx").setAttribute("aria-pressed",String(fx));
    $("fx").title=fx?"Silenciar efectos":"Activar efectos";
    if(!fx)score.stop();
    else if(phase==="show")score.start(sec);
    else score.prime();
  };
  $("skip").onclick=()=>finish(true);
  $("replay").onclick=launch;
  // When the pointer crosses the seam during a swipe, user activation for
  // touch audio is available from the initial press and again on release.
  window.addEventListener("pointerup",()=>{if(phase==="show"&&fx)score.prime()});
  $("unwrap").onclick=()=>{if(phase==="idle")launch()};
  function press(e){
    if(phase!=="idle"||hold||e.button!==0)return;
    if(fx)score.prime();
    e.currentTarget.setPointerCapture(e.pointerId);
    hold={id:e.pointerId,x:e.clientX,y:e.clientY,age:0};
  }
  function releaseGift(e){
    if(hold?.id!==e.pointerId)return;
    hold=null;
    if(e.type==="pointerup")launch();
    else charge=0;
  }
  for(const surface of [canvas,$("unwrap")]){
    surface.addEventListener("pointerdown",press);
    for(const name of ["pointerup","pointercancel","lostpointercapture"])surface.addEventListener(name,releaseGift);
    surface.addEventListener("contextmenu",e=>e.preventDefault());
  }
  const gap=()=>{const [a,b]=Array.from(pointers.values());return Math.hypot(a.x-b.x,a.y-b.y)};
  canvas.addEventListener("pointerdown",e=>{
    if(e.button!==0||phase!=="free")return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY});
    drag=pointers.size>1;spin=0;
    if(drag)dist=gap();
  });
  canvas.addEventListener("pointermove",e=>{
    if(hold?.id===e.pointerId){
      const seam=H*.416-Math.min(H,W/.76)*.061;
      if(Math.abs(hold.y-seam)<.1*H&&Math.abs(e.clientY-hold.y)<.085*H&&Math.abs(e.clientX-hold.x)>Math.min(.21*W,.18*H))launch();
      return;
    }
    const p=pointers.get(e.pointerId);
    if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(pointers.size>1){
      const length=gap();
      z=clamp(z*length/Math.max(1,dist),.75,2.15);dist=length;
    }else if(drag||Math.hypot(p.x-p.x0,p.y-p.y0)>5){
      drag=true;
      const da=dx/Math.min(W,H)*4.25;
      rot+=da;spin=clamp(da*28,-2.4,2.4);
      aimTilt=clamp(aimTilt+dy/H*2.8,-1,1);
    }
  });
  const release=e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.delete(e.pointerId);
    if(!drag&&e.type==="pointerup")bloom();
  };
  for(const ev of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(ev,release);
  canvas.addEventListener("wheel",e=>{
    if(!e.ctrlKey)e.preventDefault();
    if(phase==="free")z=clamp(z*Math.exp(-e.deltaY*.0011),.75,2.15);
  },{passive:false});
  window.addEventListener("keydown",e=>{
    if(post.isOpen()){
      if(e.key==="Escape"&&!e.isComposing){e.preventDefault();post.close()}
      return;
    }
    if(e.key==="Escape"){
      if(phase==="show")finish(true);
      else if(fullscreen)immersive();
      else if(view)selectView(0);
      return;
    }
    if(e.target.closest("button"))return;
    if(e.key===" "||e.key==="Enter"){
      e.preventDefault();
      if(e.repeat)return;
      if(phase==="idle")launch();
      else if(phase==="free"&&e.key==="Enter")readLetter();
      else bloom();
    }
    if(phase!=="free")return;
    if(e.key==="ArrowRight"||e.key==="ArrowLeft")rot+=e.key==="ArrowRight"?.19:-.19;
    if(e.key==="+"||e.key==="=")z=Math.min(2.15,z+.15);
    if(e.key==="-")z=Math.max(.75,z-.15);
    if(e.key==="0"){z=1;aimTilt=0}
    if(/^[1-4]$/.test(e.key))selectView(+e.key-1);
  });
  function tick(now){
    animation=0;
    if(document.hidden)return;
    const ms=last?Math.max(0,now-last):0;
    if(ms>0&&ms<13){animation=requestAnimationFrame(tick);return}
    last=now;
    const delta=ms*.001,instant=reduce.matches,dt=Math.min(delta,.09);
    // Resizing clears the drawing buffer. Always repaint in the same callback.
    if(!instant&&phase!=="show"&&budget.observe(ms))resize();
    clock+=phase==="show"?delta:dt;
    if(hold){
      hold.age+=delta;charge=smooth(hold.age/1.12);
      if(hold.age>=1.12)launch();
    }else if(charge>0)charge=Math.max(0,charge-2.75*dt);
    if(phase==="show"){
      sec+=delta;
      if(hosted&&instant)finish(true);
      else if(sec>=revealEnd)finish();
    }else if(phase==="free"||phase==="read"){
      sec=Math.min(11,sec+delta);
      if(!instant&&!pointers.size){
        rot+=((phase==="read"?.096:.068)+spin)*dt;spin*=Math.exp(-dt*3.5);
      }
      if(!instant&&phase==="free"&&shineAge<1.54){
        shineAge+=delta;
        title.style.setProperty("--shine",(smooth((shineAge-.3)/1.2)*170-30)+"%");
      }
      const duration=phase==="read"?.81:2.04;
      expansion=instant?+expanded:clamp(expansion+(expanded?1:-1)*delta/duration);
      burst=smooth(expansion*1.57);
      shape=smooth((expansion-.44)/.56);
    }
    if(phase==="idle")body.style.setProperty("--charge",charge);
    const viewStep=Math.max(0,delta-viewDelay);
    viewDelay=Math.max(0,viewDelay-delta);
    const smoothView=instant?1:1-Math.exp(-5.4*viewStep);
    for(let i=0;i<4;i++)weights[i]=mix(weights[i],+(view===i),smoothView);
    if(colourTime<1){
      colourTime=instant?1:Math.min(1,colourTime+delta/.42);
      const k=smooth(colourTime);
      blue=mix(fromBlue,+(palette===1),k);
      pink=mix(fromPink,+(palette===2),k);
      customWeight=mix(fromCustom,+(palette===3),k);
      paintMetal();
    }
    focus=mix(focus,+(fullscreen||view!==0),smoothView);
    tilt=mix(tilt,aimTilt,instant?1:1-Math.exp(-6.7*delta));
    zoom=mix(zoom,z,instant?1:1-Math.exp(-8*delta));
    wind=mix(wind,clamp(spin,-1,1),1-Math.exp(-4*delta));
    const framing=1+weights[1]*.12-weights[2]*.04+weights[3]*1.84;
    // Blend complete framings, avoiding a transient jump to the free
    // composition during the transition from the hero hold to the letter.
    if(phase==="read"||phase==="free"){
      const pull=instant?1:1-Math.exp(-(quickRead&&phase==="read"?14.6:7.5)*delta);
      cinemaAim=mix(cinemaAim,0,pull);
      letterAim=mix(letterAim,+(phase==="read"),pull);
      cinema=mix(cinema,cinemaAim,pull);
      letter=mix(letter,letterAim,pull);
    }
    const frame=(free,hero,reading)=>free*(1.-cinema-letter)+hero*cinema+(reading??hero)*letter;
    const cx=frame(mix(centerX,W*.5,focus),W*.5,readX);
    const cy=frame(mix(centerY,H*.464,focus),H*.469,readY);
    const scale=frame(mix(baseScale,Math.min(W/7.62,H/10.94),focus)*zoom*framing,Math.min(W/7.93,H/11.34),readScale);
    const pose={cx,cy,scale,shape,wind,sec,charge,weights,palette:palette===3?0:palette,blue,pink,reduced:instant,
      customWeight,customColor:customWeight>0?design.lightColor:null};
    const signature=instant?[rot,burst,tilt,zoom,focus,view,palette,charge,sec,letter,cinema].join("/"):null;
    const guard=world===originalWorld&&(phase==="read"||phase==="free")&&!instant&&queue;
    if((!instant||staticPose!==signature)&&(!guard||guard.ready(now))){
      world.render(instant&&phase!=="show"?0:clock,rot,burst,tilt,pose);
      if(guard)guard.submitted();
      if(phase==="free")placeStar();
      staticPose=signature;
    }
    animation=requestAnimationFrame(tick);
  }
  reduce.addEventListener?.("change",()=>{wind=0;spin=0;staticPose="";title.style.setProperty("--shine","-30%")});
  function visibility(hidden){
    cancelAnimationFrame(animation);last=0;
    if(hidden){
      score?.suspend();hold=null;charge=0;
      pointers.clear();drag=false;dist=spin=0;
      queue?.reset();
    }
    else {score?.resume();animation=requestAnimationFrame(tick)}
  }
  document.addEventListener("visibilitychange",()=>visibility(document.hidden));
  window.addEventListener("pagehide",()=>visibility(true));
  window.addEventListener("pageshow",e=>{if(e.persisted)visibility(document.hidden)});
  document.fonts?.ready.then(resize);
  // Collapse the series of viewport changes while the WebView chrome moves.
  let resizeTimer;
  window.addEventListener("resize",iosWeChat?()=>{
    clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,120);
  }:resize);
  resize();
  if(!hosted||!reduce.matches)world.warmup?.({cx:centerX,cy:centerY,scale:baseScale,charge,shape,wind,weights,blue,pink});
  tick(performance.now());
}
document.addEventListener("DOMContentLoaded",start);
