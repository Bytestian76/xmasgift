// The page and movie share one sample-accurate cue. Build the score once,
// then play a single stereo buffer even on a slow device.
const RATE = 44100, END = 12;

// Deliberately self-contained: the same synthesis code runs in a dedicated
// worker on the page and synchronously when the host disallows blob workers.
function synthesize(RATE, END) {
  const TAU = 2 * Math.PI;
  const hz = key => 440 * 2 ** ((key-69)/12);
  const clamp = v => Math.min(1, Math.max(0,v));
  let seed = 0x5abef1;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const bipolar = () => random() * 2 - 1;
  const frames = Math.round(END * RATE);
  const stereo = () => [new Float32Array(frames),new Float32Array(frames)];
  // The ensemble is mixed before playback so the final flourish needs
  // just one audio node. Never sum both stereo sides into a single voice.
  const output = stereo();
  let dry = stereo();
  function balance(pan, volume) {
    const angle = (pan + 1) * TAU / 8;
    return [Math.cos(angle) * volume,Math.sin(angle) * volume];
  }

  // Eight unequal reflection paths in a diffuse hall. The Householder
  // scattering matrix conserves power, with additional high-frequency
  // absorption on each reflection. Separate halls frame the silent beat.
  function room(from,to,amount) {
    const lengths = [1499,1621,1871,2017,2213,2477,2767,3083];
    const paths = lengths.map(n => new Float32Array(n));
    const feedback = lengths.map(n => Math.exp(-2.96*n/RATE));
    const cursor = new Int32Array(8), LP = new Float32Array(8);
    const left = dry[0], right = dry[1];
    for (let i = Math.round(from*RATE); i < Math.round(to*RATE); i++) {
      let mean = 0;
      for(let j=0;j<8;j++){
        const echo = paths[j][cursor[j]];
        LP[j] += .56 * (echo - LP[j]);
        mean += LP[j];
      }
      for(let j=0;j<8;j++){
        const x = j & 1 ? left[i] : right[i];
        paths[j][cursor[j]] = (x * (j & 2 ? -.5 : .5)) + (LP[j] - .25*mean) * feedback[j];
        if(++cursor[j] === lengths[j]) cursor[j]=0;
      }
      output[0][i] += left[i] + amount * (LP[0]-LP[3]+LP[4]-LP[7]);
      output[1][i] += right[i] + amount * (LP[1]-LP[2]+LP[5]-LP[6]);
    }
  }

  // Trapezoidal state-variable bandpass swept exponentially through noise.
  function rush(t, duration, peak, from, to, level, pan, q = .74) {
    const first=Math.round(t*RATE), length=Math.round(duration*RATE);
    const rise=Math.round(peak*RATE), decay=Math.exp(-10/(length-rise));
    const [l,r]=balance(pan,level), k=1/q;
    let z1=0,z2=0,env=1;
    const step=Math.pow(to/from,1/length);
    for(let n=0,f=from; n<length; n++,f*=step){
      const g=Math.tan(Math.PI*f/RATE);
      const v=(z1+g*(bipolar()-z2))/(1+g*(g+k));
      z1=2*v-z1; z2+=2*g*v;
      const sample=v*k*(n<rise?n/rise:env*=decay);
      dry[0][first+n]+=sample*l;
      dry[1][first+n]+=sample*r;
    }
  }
  function impact(t, size) {
    // Short wooden clack, the tight and slack heads of a large drum, air.
    for (const [high,low,decay,amp,lag] of [
      [160,49,1,.36,0],[206,98,.68,.16,.008],[355,146,.32,.095,.015],
    ]) {
      const start=Math.round((t+lag)*RATE), duration=Math.round(decay*RATE);
      const drop=Math.pow(low*1.09/high,1/(.064*RATE));
      const settle=Math.pow(1/1.09,1/(.176*RATE));
      const loss=Math.exp(-8/(duration-.007*RATE));
      let phase=0,env=amp*size,freq=high;
      for(let i=0;i<duration;i++){
        const v=Math.sin(phase)*env*clamp(i/(.007*RATE));
        output[0][start+i]+=v; output[1][start+i]+=v;
        phase+=TAU*freq/RATE;
        freq*=i<.064*RATE?drop:settle;
        if(i>=.007*RATE) env*=loss;
      }
    }
    rush(t,.13,.002,2800,520,.31*size,-.12);
    rush(t+.011,.82,.014,680,92,.75*size,.15,.58);
  }

  // Additive resonators. Each partial has its own decay, tuning and
  // initial phase. Use a two-pole recurrence to keep the first render cheap.
  const voices = {
    harp: [[1,.81,2.95],[1.002,.23,2.67],[2.001,.38,3.8],[3.003,.22,5.4],[4.008,.12,7.7],[5.02,.08,8.1],[6.06,.04,12]],
    celesta: [[1,.85,2.04],[.998,.24,1.88],[2.002,.16,3.4],[3.006,.105,5],[5.37,.108,8],[8.88,.026,16]],
    glass: [[1,.76,4.9],[1.006,.23,5.5],[2.67,.21,8],[4.92,.1,14],[6.47,.041,20]],
    silver: [[1,.42,13],[1.081,.35,14],[1.59,.19,22],[1.84,.17,16],[2.19,.22,28],[2.53,.17,31],[2.87,.12,26]],
  };
  const cache = new Map();
  function voice(type, note) {
    const key = type + note;
    if (cache.has(key)) return cache.get(key);
    const rate = RATE, f = hz(note);
    const length = {harp:2.25,celesta:2.9,glass:1.1,silver:.43}[type];
    const data = new Float32Array(Math.round(length * rate));
    for (const [ratio, volume, damping] of voices[type]) {
      if (ratio * f > 8800) continue;
      const phase = random() * TAU, step = TAU * f * ratio / rate;
      const r = Math.exp(-damping / rate), a = 2 * r * Math.cos(step), b = r * r;
      let x = volume * Math.sin(phase), y = volume * Math.sin(phase - step) / r;
      for (let i = 0; i < data.length; i++) {
        data[i] += x;
        const next = a * x - b * y;
        y = x; x = next;
      }
    }
    const attack = type === "harp" ? 126 : 56;
    for (let i = 0; i < attack; i++) data[i] *= i / attack;
    for (let i = 0; i < 480; i++) data[data.length - i - 1] *= i / 480;
    cache.set(key, data);
    return data;
  }
  function tone(type, note, at, level, pan = 0) {
    const sample=voice(type,note), start=Math.round(at*RATE);
    const [l,r]=balance(pan,level);
    const length=Math.min(sample.length,frames-start);
    for(let n=0;n<length;n++){
      dry[0][start+n]+=l*sample[n];
      dry[1][start+n]+=r*sample[n];
    }
  }
  function jingle(t, level, pan) {
    for (let i = 0; i < 7; i++) {
      tone("silver", 91 + (i * 7) % 12, t + i * .012 + .007 * random(),
        level * (.52 + .48 * random()), pan + .2 * bipolar());
    }
    rush(t, .29, .023, 6150, 2500, .11 * level, pan);
  }

  // Soft divided strings. Every desk gets slightly different vibrato,
  // intonation and bow timing. Keep high harmonics out of the violins.
  const waves=[0,1,2].map(idx=>{
    const harmonic=[0,1,.68,.45,.22,.29,.2,.16,.085,.105,.07,.045,.029,.025,.02,.013,.012];
    const wave=new Float32Array(2048);
    let max=0;
    for (let i=0;i<wave.length;i++){
      for(let j=1;j<harmonic.length;j++) wave[i]+=Math.sin(TAU*i*j/wave.length)*harmonic[j]*Math.exp(-idx*j*.14);
      max=Math.max(max,Math.abs(wave[i]));
    }
    return wave.map(x=>x/max);
  });
  function strings(start,duration,notes,level,attack,tail=.5) {
    notes.forEach((n,j)=>{
      const section=n<50?0:n<65?1:2;
      const wave=waves[section], amp=level*[1.2,.88,.73][section];
      const side=[.05,.28,-.34,.4,-.29,.13][j%6];
      const end=Math.round(duration*RATE), stop=Math.round((duration+tail)*RATE);
      const rise=attack*RATE, loss=Math.exp(-6/(tail*RATE));
      for(let i=0;i<5;i++){
        const [l,r]=balance(side+(i-2)*.2,amp);
        const at=Math.round((start+.022*random())*RATE);
        const base=2048*hz(n)/RATE * 2**(((i-2)*4.3 + 1.4*bipolar())/1200);
        const speed=TAU*(4.35+1.06*random())/RATE, shift=TAU*random();
        let phase=random()*2048, env=0, increment=base;
        for(let k=0;k<stop;k++){
          if(!(k&63)){
            const cents=(2.4 + 6*clamp(k*3/RATE))*Math.sin(shift+k*speed);
            increment=base*(1+cents*.00057762);
          }
          if(k<rise) env=k/rise;
          else if(k<end) env=1-.16*(k-rise)/(end-rise);
          else env*=loss;
          const w=phase|0;
          const v=(wave[w]+(phase-w)*(wave[(w+1)&2047]-wave[w]))*env;
          dry[0][at+k]+=v*l; dry[1][at+k]+=v*r;
          phase+=increment;
          if(phase>=2048)phase-=2048;
        }
      }
    });
  }

  // Ribbon snap, luminous dust and a suspended A minor ninth.
  rush(0,.23,.027,870,4650,.17,-.39);
  rush(.039,.27,.014,3900,860,.13,.42);
  tone("harp",64,.008,.145,-.17);
  tone("celesta",83,.061,.075,.18);
  strings(0,1.15,[45,52,60,64,71],.037,1.08,.21);
  [.43,.458,.471,.504,.531,.597].forEach((t,i) => {
    rush(t,.048,.002,5900,1240,.075 + .14 * random(),.62 * bipolar());
    tone("glass",[88,95,86,93,91,98][i],t,.037,.56 * bipolar());
  });
  for (const side of [-.61,.61]) rush(.04,1.23,1.106,95,1900,.26,side);
  [64,69,71,72,76,79,83,84].forEach((note,i) =>
    tone("harp",note,1.159 - Math.pow(1 - i / 7, 1.4) * .96,.022 + .006 * i,i*.12-.46));

  // Box launch, staggered air passes and a rising harp run.
  impact(1.2,.96);
  jingle(1.206,.053,-.26);
  jingle(1.269,.031,.46);
  tone("harp",41,1.217,.24);
  strings(1.205,1.04,[41,48,57,60,67],.037,.136);
  strings(2.24,1.145,[43,50,55,62,69],.039,.82);
  for (const side of [-.65,.65]) {
    rush(1.24,2.21,.35,125,930,.42,side);
    rush(1.44,1.29,.49,2620,460,.095,side);
    rush(2.17,1.32,1.14,325,1850,.24,side);
  }
  const ascent = [53,60,65,67,69,72,77,79,81,84,74,79,81,86,91,93,95,98];
  ascent.forEach((note,i) => {
    const t = 3.33 - 1.97 * (1 - i / (ascent.length - 1)) ** 1.32;
    const p = .59 * Math.sin(.56 * i);
    tone(i < 12 ? "harp" : "glass",note,t,.095 - i * .0035,p);
    tone("glass",note + (i < 12 ? 12 : 0),t + .069,.02,-p);
  });
  rush(3.167,.218,.15,3300,190,.29,0);

  // Hold from 3.40 to 3.65, then the second, wider strike.
  room(0,3.408,.19);
  for(let n=Math.floor(3.324*RATE); n<Math.ceil(3.408*RATE); n++) {
    const gate=clamp((3.401 - n/RATE)/.077);
    output[0][n]*=gate;
    output[1][n]*=gate;
  }
  dry=stereo();
  impact(3.65,1.12);
  tone("harp",36,3.654,.25);
  jingle(3.652,.047,.08);
  for (const side of [-.68,.68]) {
    rush(3.656,1.23,.058,4900,470,.21,side);
    rush(3.712,1.5,.111,480,132,.41,side);
  }
  // The descending line stretches across the orbit. Two sustained chords
  // lead into a walking bass, then a suspension releases as the lamps glow.
  strings(3.671,1.16,[36,48,55,64,67,74],.047,.265,.59);
  strings(4.817,.64,[35,50,55,62,67,71],.037,.225,.49);
  strings(5.437,1.17,[33,45,52,60,67,72],.036,.258,.56);
  strings(6.579,.64,[41,48,57,60,65,72],.038,.214,.43);
  // Preserve the attack phases of the original four-chord arrangement.
  // This strike sets the gain of the whole cue, including the unboxing.
  tone("celesta",79,3.665,.135,.14);
  tone("harp",67,3.678,.127,-.19);
  strings(7.177,.61,[38,50,57,60,65,69],.037,.22,.54);
  strings(7.742,.64,[43,50,55,60,62,67],.042,.19,.53);
  strings(8.346,.78,[43,50,55,59,65,74],.04,.28,.61);
  strings(9.087,.49,[36,48,55,60,64,67],.044,.165,1.48);
  for (const [t,n,strength] of [
    [4.246,76,.85],[4.835,74,.88],[5.465,72,.99],
    [6.03,69,.79],[6.312,72,.62],[6.61,76,.96],[7.199,77,.87],
    [7.766,74,1],[8.109,67,.63],[8.379,71,.9],[8.737,74,.77],[9.16,72,1],
  ]) {
    tone("celesta",n,t,.143*strength,.14);
    tone("harp",n-12,t+.013,.133*strength,-.19);
  }

  // Three offset trails accelerate towards the same point on the ice.
  // Keep the octave reflections short so the splash has a clear attack.
  const water = 4.61, lift = 5.03, crown = 8.43, flash = 8.72;
  [96,91,88,86,84,79,76,72,67,64,60,55].forEach((n,i) => {
    const k=i/11, t=3.72+.826*(1-(1-k)**1.25);
    const pan=.72*(1-k)*Math.sin(TAU*(i%3/3+k*.75));
    tone("glass",n,t,.045-.021*k,pan);
    if(i%3===0)tone("glass",n+12,t+.043,.012,-pan);
  });
  tone("harp",48,water,.132);
  tone("glass",91,water,.079);
  // Ripples widen and separate, passing from C to G/B under the celesta.
  [84,79,86,91,83,86].forEach((n,i)=>{
    const pan=(i%2?1:-1)*(.2+.11*i);
    tone("glass",n,water+.022+.049*i+.012*i*i,.047-.005*i,pan);
  });
  for(const side of [-.7,.7]){
    rush(water,.31,.007,5800,950,.097,side*.26);
    rush(water+.024,.77,.113,1050,295,.12,side);
  }

  // Two opposite lights climb through the opening branches. The warmer
  // plucks track the tiers, with a rising glass counterline across the tree.
  const orbit=t=>.61*Math.sin(3*TAU*(t-lift)/(crown-lift));
  const tiers = [52,57,60,64,67,72,76,79,77,76,72,69,65,69,72,77,79];
  tiers.forEach((n,i)=>{
    const t = 5.48 + .133*i;
    tone("harp",n,t,i%4===0?.079:.056,orbit(t));
  });
  [55,59,62,64,67,69,72,76,79,77,81,84,81,84,86,91,95].forEach((n,i)=>{
    const t=lift+(crown-lift)*i/16;
    tone("glass",n,t,.037-.0009*i,-orbit(t));
    if(i%4===0)tone("glass",n+12,t+.059,.011,orbit(t));
  });
  for(const side of [-.64,.64]){
    rush(lift,1.12,.334,355,2850,.064,side);
    rush(7.359,1.17,.397,770,5100,.052,side);
    rush(8.28,.63,flash-8.28,860,3770,.057,side*.47);
  }

  // The last orbit closes into a bright D above G7. Let the high, soft
  // shower disperse before the C major resolution and the letter chime.
  [7.754,8.105,8.384,9.135].forEach((t,i)=>
    jingle(t,[.022,.012,.014,.02][i],i%2?.53:-.48));
  [43,50,55,62,67,71,74,77,79].forEach((n,i)=>{
    const t=7.748+.115*i+.009*Math.sin(i);
    tone("harp",n,t,.087-.004*i,orbit(t)*clamp((flash-t)/.44));
  });
  tone("celesta",86,flash,.067);
  jingle(flash,.026,-.26);
  jingle(flash+.033,.018,.59);
  [36,48,55,64,72,76,79,84].forEach((n,i)=>{
    tone(i<5?"harp":"celesta",n,9.076+.029*i,i<4?.106:.054,.096*i-.37);
  });

  room(3.65,END,.216);
  return output;
}

async function score() {
  let worker,url;
  try {
    const body = `const build = ${synthesize.toString()};
      const [left, right] = build(${RATE}, ${END});
      self.postMessage([left, right], [left.buffer, right.buffer]);`;
    url = URL.createObjectURL(new Blob([body],{type:"text/javascript"}));
    worker = new Worker(url);
    return await new Promise((resolve,reject) => {
      worker.onmessage = e => resolve(e.data);
      worker.onerror = e => {e.preventDefault(); reject(e)};
    });
  } catch {
    return synthesize(RATE,END);
  } finally {
    worker?.terminate();
    if(url) URL.revokeObjectURL(url);
  }
}

export async function renderFanfare() {
  const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const frames = Math.round(END * RATE);
  const audio = new Offline(2, frames, RATE);
  const output = await score();
  const clip=audio.createBuffer(2,frames,RATE);
  for(let ch=0;ch<2;ch++) clip.copyToChannel(output[ch],ch);
  const source=audio.createBufferSource();
  source.buffer=clip;
  const highpass=audio.createBiquadFilter();
  highpass.type="highpass";
  highpass.frequency.value=30;
  source.connect(highpass).connect(audio.destination);
  source.start();
  const buffer = await audio.startRendering();
  let peak = 0;
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) peak = Math.max(peak,Math.abs(data[i]));
  }
  // Fixed stereo balance and no pumping. Leave headroom for the carol.
  const trim = .665 / Math.max(.48,peak);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) data[i] *= trim * Math.min(1,(data.length-i-1) / (.22 * RATE));
  }
  return buffer;
}

export function createFanfare() {
  // Play the pre-rendered MP3 through a media element, not Web Audio:
  // iOS treats Web Audio as ambient and the silent switch mutes it inside
  // WeChat, while media playback ignores the silent switch. The MP3 is
  // rendered offline from synthesize() above (same score, same trim).
  // start() is always called from a user gesture (gift release, replay,
  // fx toggle), so play() itself unlocks the element.
  let el=null, state="idle"; // idle | playing | suspended
  function ensure(){
    if(el)return el;
    let src="/assets/fanfare.mp3";
    try{
      const files=JSON.parse(document.getElementById("recordings").textContent);
      if(typeof files.fanfare==="string"&&files.fanfare.startsWith("/"))src=files.fanfare;
      else if(files.fanfare)src=URL.createObjectURL(new Blob(
        [Uint8Array.from(atob(files.fanfare),ch=>ch.charCodeAt(0))],{type:"audio/mpeg"}));
    }catch{/* fall back to the plain asset path */}
    el=new Audio();el.setAttribute("playsinline","");el.preload="auto";el.src=src;
    el.addEventListener("ended",()=>{if(state==="playing")state="idle"});
    return el;
  }
  ensure();
  function prime(){ensure();return true}
  function start(offset=0){
    if(state==="playing")return false;
    const a=ensure();
    try{a.currentTime=Math.max(0,Number(offset)||0)}catch{/* not seekable yet */}
    state="playing";
    a.play().catch(()=>{if(state==="playing")state="idle"});
    return true;
  }
  function stop(){
    state="idle";
    if(!el)return;
    el.pause();
    try{el.currentTime=0}catch{/* ignore */}
  }
  function suspend(){
    if(state!=="playing")return;
    state="suspended";el?.pause();
  }
  function resume(){
    if(state!=="suspended")return;
    state="playing";
    el?.play().catch(()=>{if(state==="playing")state="idle"});
  }
  return {prime, start, stop, suspend, resume};
}
