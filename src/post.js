import {powder} from "./engrave.js";
import {handwriting} from "./ink.js";

import {greeting} from "../shared/greeting.js";

function envelope() {
  const flake = Array.from({length:6}, (_, i) =>
    `<path transform="rotate(${i*60})" d="M0 0V-24M-7-17 0-11 7-17M-3-20 0-23 3-20M-4-9 0-5 4-9"/>`).join("");
  return `<div class="np-mail np-back" aria-hidden="true"><div class="np-lining"></div></div>
    <div class="np-mail np-front" aria-hidden="true">
      <div class="np-fold"></div>
      <div class="np-bottom"></div>
      <div class="np-flap">
        <div class="np-top"></div>
        <svg viewBox="-40 -40 80 80" class="np-wax">
          <defs>
            <linearGradient id="np-gilt" x1="0" y1="0" x2=".66" y2="1">
              <stop stop-color="#f7da8f"/><stop stop-color="#ffefb6" offset=".28"/>
              <stop stop-color="#ab6d27" offset=".55"/><stop stop-color="#e4b45a" offset=".86"/>
              <stop stop-color="#f2d98f" offset="1"/>
            </linearGradient>
          </defs>
          <circle r="39" fill="url(#np-gilt)"/>
          <circle r="34" fill="#9d541e" stroke="#ffdc86" stroke-width="1.5"/>
          <circle r="30.5" fill="none" stroke="#f9d089" stroke-dasharray="1.1 3.2"/>
          <g fill="none" stroke="#ffe6a9" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${flake}</g>
        </svg>
      </div>
    </div>`;
}

function markup() {
  return `<div class="np-stage">
    <div class="np-deck">
      ${envelope()}
      <article class="np-sheet">
        <div class="np-heading" aria-label="Feliz Navidad"></div>
        <section class="np-read" tabindex="-1">
          <h2></h2><p></p><footer></footer><div class="np-date"></div>
        </section>
      </article>
      ${powder()}
    </div>
  </div>`;
}

export function initPost({play,getCard,onFold}) {
  const dialog = document.createElement("section");
  dialog.hidden=true;
  dialog.id = "noel-post";
  dialog.className="np-unseal";
  dialog.tabIndex=-1;
  dialog.setAttribute("aria-label","Carta de Navidad");
  dialog.innerHTML = markup();
  document.body.append(dialog);
  const find = sel=>dialog.querySelector(sel);
  const read=find(".np-read");
  const deck=find(".np-deck");
  const motion=matchMedia("(prefers-reduced-motion:reduce)");
  let readyTimer;
  const stage=find(".np-stage");
  const isOpen=()=>dialog.hasAttribute("open")&&!leaving;
  let leaving=null;
  function close(){
    if(!isOpen())return;
    dialog.inert=true;
    clearTimeout(readyTimer);
    delete dialog.dataset.ready;
    const hide=()=>{
      dialog.removeAttribute("open");
      dialog.hidden=true;
      leaving=null;
    };
    if(!stage.animate||matchMedia("(prefers-reduced-motion:reduce)").matches)hide();
    else{
      leaving=stage.animate([{opacity:1,transform:"none"},{opacity:0,transform:"translateY(9%) scale(.93)"}],
        {duration:360,easing:"cubic-bezier(.55,0,.52,1)"});
      leaving.onfinish=hide;
    }
    onFold();
  }

  function fitLetter() {
    if (!isOpen() || !read.offsetWidth) return;
    read.classList.remove("np-overflow");
    const width=deck.clientWidth;
    const lines=read.querySelectorAll(".np-row");
    let low=dialog.classList.contains("np-latin")?width*.024:(lines.length?width*.038:Math.min(width*.055,16));
    let high=dialog.classList.contains("np-latin")?width*.046:width*.052;
    // Grow to the available sheet, keeping the seven lines of the example
    // intact. Very long personal letters scroll inside the ink area only.
    for (let i=0; i<7; i++) {
      const size = (low+high)/2;
      read.style.fontSize = size+"px";
      if (read.scrollHeight>read.clientHeight || Array.from(lines).some(line=>line.offsetHeight>size*2)) high=size;
      else low=size;
    }
    read.style.fontSize = Math.floor(low*10)/10+"px";
    const overflow=read.scrollHeight>read.clientHeight;
    read.classList.toggle("np-overflow",overflow);
    read.tabIndex=overflow?0:-1;
  }

  function typeset(letter) {
    const {to,message,from}=letter;
    const hasCJK=/[\u3000-\u9fff]/.test(to+message+from);
    const heading=find(".np-heading");
    const prose=find(".np-read p");
    const year=letter.year||new Date(Date.now()+28800000).getUTCFullYear();
    if(!hasCJK){
      dialog.classList.add("np-latin");
      heading.setAttribute("aria-label","Feliz Navidad");
      for(const word of ["Feliz","Navidad"]){
        const el=document.createElement("span");
        el.textContent=word;
        if(heading.firstChild)heading.append(" ");
        heading.append(el);
      }
      find(".np-read h2").textContent=to+(/[，,。！!：:、?？~～]$/.test(to)?"":":");
      for(const line of message.split(/(\n\n)/)){
        const paragraph=document.createElement("span");
        if(line==="\n\n"){
          paragraph.className="np-gap";
          paragraph.textContent=line;
        }else{
          paragraph.className="np-lines";
          paragraph.textContent=line;
        }
        prose.append(paragraph);
      }
      find(".np-read footer").textContent=from;
      find(".np-date").textContent="Navidad de "+year;
      fitLetter();
      return;
    }
    const {write,render}=handwriting();
    for(const word of ["Merry","Christmas"]){
      const el=document.createElement("span");
      write(el,word,true);
      if(heading.firstChild)heading.append(" ");
      heading.append(el);
    }
    write(find(".np-read h2"),to+(/[，,。！!：:、?？~～]$/.test(to)?"":"："));
    for(const line of message.split(/(\n\n)/)){
      const paragraph=document.createElement("span");
      if(line==="\n\n"){
        paragraph.className="np-gap";
        paragraph.textContent=line;
      }else{
        paragraph.className="np-lines";
        if(message===greeting.message){
          const verses=line.replace(/(圣诞树上，|推开门，|热腾腾的饭，|新的一年，)/g,"$1\n");
          for(const phrase of verses.split("\n")){
            const row=document.createElement("span");
            row.className="np-row";
            write(row,phrase);
            paragraph.append(row);
          }
        }else write(paragraph,line);
      }
      prose.append(paragraph);
    }
    write(find(".np-read footer"),from);
    write(find(".np-date"),String(year).replace(/\d/g,d=>"〇一二三四五六七八九"[+d])+"年 冬");
    render(fitLetter).catch(()=>fitLetter());
  }
  typeset(getCard() || greeting);

  function open(quick = false) {
    if(isOpen())return;
    if(leaving){
      leaving.cancel();leaving=null;
      dialog.removeAttribute("open");
      void deck.offsetWidth;
    }
    dialog.hidden=false;dialog.inert=false;
    dialog.setAttribute("open","");
    if(motion.matches)ready();
    else readyTimer=setTimeout(ready,quick?520:1500);
    dialog.classList.toggle("np-quick", quick);
    for (const layer of dialog.querySelectorAll(".np-mail")) layer.hidden=quick;
    read.scrollTop=0;
    fitLetter();
    dialog.focus({preventScroll:true});
    play();
  }
  function ready(){
    if(isOpen())dialog.dataset.ready="true";
  }
  dialog.addEventListener("animationend", e => {
    if(e.animationName==="np-drop")e.target.hidden=true;
    if(e.animationName==="np-pull"||e.animationName==="np-enter")ready();
  });
  motion.addEventListener?.("change",()=>{if(motion.matches)ready()});
  // A release from the unwrapping gesture can still generate a click after
  // the letter opens. Require that the gesture also began outside the paper.
  const outside=e=>!e.target.closest(".np-sheet,button,a,input,[role=button]");
  let startedOutside=false;
  document.addEventListener("pointerdown",e=>{
    startedOutside=isOpen()&&outside(e);
  },true);
  document.addEventListener("click",e=>{
    if((startedOutside||!e.detail)&&isOpen()&&outside(e))close();
    startedOutside=false;
  },true);
  if(window.ResizeObserver)new ResizeObserver(fitLetter).observe(deck);
  else window.addEventListener("resize",fitLetter);
  document.fonts?.ready.then(fitLetter);
  return {open,isOpen,close,deck};
}
