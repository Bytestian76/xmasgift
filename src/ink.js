// Same outlines on WebKit, X5 and desktop, even when web fonts are disabled.
// The matching plain text remains selectable and accessible. No user strings
// are ever interpreted as SVG markup or used to build a resource URL.
const ns="http://www.w3.org/2000/svg";
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const xy=p=>p.x+" "+p.y;

function outline(points){
  const first=points[0], last=points[points.length-1];
  const origin=first.on?points.shift():last.on?points.pop():mid(first,last);
  let d="M"+xy(origin), ctrl=null;
  for(const p of points){
    if(ctrl)d+="Q"+xy(ctrl)+" "+xy(p.on?p:mid(ctrl,p));
    else if(p.on)d+="L"+xy(p);
    ctrl=p.on?null:p;
  }
  if(ctrl)d+="Q"+xy(ctrl)+" "+xy(origin);
  return d+"Z";
}

// See tools/letter-ink.py. Skip unused contours without creating point arrays.
function decode(bytes,wanted,glyphs){
  let pos=0;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  function u16(){pos+=2;return view.getUint16(pos-2,true)}
  function delta(){
    let u=0,shift=0,b;
    do{
      if(shift>21||pos>=bytes.length)throw Error("Invalid outline");
      b=bytes[pos++];u|=(b&127)<<shift;shift+=7;
    }while(b&128);
    return (u>>>1)^-(u&1);
  }
  while(pos<bytes.length&&wanted.size){
    const cp=view.getUint32(pos,true);pos+=4;
    const advance=u16(),count=u16(),keep=wanted.has(cp);
    let d="";
    for(let c=0;c<count;c++){
      const n=u16();
      if(!keep){
        for(let j=0;j<2*n;j++)while(bytes[pos++]&128){}
        continue;
      }
      const points=[];
      let x=0,y=0;
      for(let j=0;j<n;j++){
        x+=delta();y+=delta();
        points.push({x:x>>1,y:880-y,on:x&1});
      }
      if(n)d+=outline(points);
    }
    if(keep){
      glyphs.set(cp,{advance,d});
      wanted.delete(cp);
    }
  }
}
function binary(s){
  const str=atob(s), bytes=new Uint8Array(str.length);
  for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
  return bytes;
}

function draw(slot,glyph){
  if(!glyph.d||!glyph.advance)return;
  const pic=document.createElementNS(ns,"svg");
  pic.setAttribute("viewBox","0 0 "+glyph.advance+" 1000");
  pic.setAttribute("aria-hidden","true");
  pic.setAttribute("focusable","false");
  const path=document.createElementNS(ns,"path");
  path.setAttribute("d",glyph.d);
  pic.append(path);
  slot.style.width=glyph.advance/1000+"em";
  slot.className="np-character";
  slot.append(pic);
}

export function handwriting(){
  const segmenter=globalThis.Intl?.Segmenter?new Intl.Segmenter("zh",{granularity:"grapheme"}):null;
  const slots=new Map();
  function write(el,text,title=false){
    const units=segmenter?Array.from(segmenter.segment(text),g=>g.segment):Array.from(text);
    const fragment=document.createDocumentFragment();
    for(const unit of units){
      const code=unit.codePointAt(0);
      if(unit.length!==1||/\s/.test(unit)){
        fragment.append(unit);
        continue;
      }
      const cp=code+(title?0x10000:0);
      const slot=document.createElement("span");
      slot.textContent=unit;
      // Keep closing punctuation with the preceding glyph on narrow paper.
      if(!title&&/[。！？，、；：）》」』”’…,.!?]/.test(unit)&&fragment.lastChild?.nodeType===1){
        let pair=fragment.lastChild;
        if(pair.className!=="np-unit"){
          pair=document.createElement("span");
          pair.className="np-unit";
          pair.append(fragment.lastChild);
          fragment.append(pair);
        }
        pair.append(slot);
      }else fragment.append(slot);
      if(!slots.has(cp))slots.set(cp,[]);
      slots.get(cp).push(slot);
    }
    el.append(fragment);
  }
  async function render(refit){
    const pending=new Set(slots.keys());
    function use(bytes){
      const glyphs=new Map();
      decode(bytes,pending,glyphs);
      for(const [cp,glyph] of glyphs){
        for(const el of slots.get(cp))draw(el,glyph);
      }
      refit();
    }
    use(binary(document.getElementById("np-glyphs").textContent));
    if(!pending.size)return;
    const source=document.getElementById("np-library").textContent;
    if(source.startsWith("/assets/")){
      // One immutable same-origin resource. Never send the text or individual
      // character codes to a font service. Uncovered graphemes stay readable.
      const response=await fetch(source);
      if(response.ok)use(new Uint8Array(await response.arrayBuffer()));
    }else use(binary(source));
  }
  return {write,render};
}
