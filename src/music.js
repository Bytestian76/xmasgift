/* Silent Night, Franz Xaver Gruber. An instrumental setting for this card.
   Everything, including the instruments and the room, is synthesized locally. */
(() => {
  "use strict";


  // iOS treats Web Audio as "ambient" and mutes it with the silent switch,
  // which is why WeChat on a silenced iPhone plays nothing. A looping silent
  // <audio> element claims the playback session instead, so the synthesized
  // music stays audible. Started from user gestures only.
  let silentEl = null;
  function claimPlaybackSession(loop=true) {
    try {
      if (!silentEl) {
        silentEl = document.createElement('audio');
        silentEl.setAttribute('playsinline', '');
        silentEl.src = 'data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
      }
      silentEl.loop = loop;
      if (silentEl.paused) silentEl.play().catch(() => {});
    } catch { /* best effort */ }
  }
  function releasePlaybackSession() {
    try { silentEl?.pause(); } catch { /* ignore */ }
  }
  const AudioEngine=window.AudioContext || window.webkitAudioContext;
  // The silent-element trick does not move WeChat's webview out of the
  // ambient session, so on iOS/WeChat play the rendered MP3s through media
  // elements instead: media playback ignores the silent switch.
  const mediaPlayback=true; // Owner's own recording plays on every platform.
  if (!AudioEngine || mediaPlayback) {
    // Offline render of the same instruments for limited browser engines.
    const audioFiles=JSON.parse(document.getElementById("recordings").textContent);
    let playing=false, allowUnlock=true, revision=0, bell;
    const ids=["carol","open","star"];
    const tracks=new Map(), priming=new Map(), ready=new Set();
    const sources={};
    let sidecars=false;
    // Resolve embedded recordings once, including in offline srcdoc.
    function recording(id) {
      if(!audioFiles[id])return "/assets/"+id+".mp3";
      if(audioFiles[id].startsWith("/"))return audioFiles[id];
      if(!sources[id]){
        const bytes=Uint8Array.from(atob(audioFiles[id]),ch=>ch.charCodeAt(0));
        sources[id]=URL.createObjectURL(new Blob([bytes],{type:"audio/mpeg"}));
      }
      return sidecars?"assets/"+id+".mp3":sources[id];
    }
    function track(id) {
      if(tracks.has(id))return tracks.get(id);
      const el=new Audio();
      el.setAttribute('playsinline','');
      el.preload="auto";
      el.loop=id==="carol";
      el.src=recording(id);
      tracks.set(id,el);
      return el;
    }
    async function playLocal(el,id) {
      const attempt=async()=>{
        let timer;
        try {
          const timeout=new Promise((_,reject)=>{timer=setTimeout(reject,3500)});
          await Promise.race([el.play(),timeout]);
        } finally {clearTimeout(timer)}
      };
      try { await attempt() } catch(error) {
        // Some Windows WebKit builds only decode media from file URLs.
        if(location.protocol!=="file:"||el.error?.code!==4||!el.src.startsWith("blob:"))throw error;
        sidecars=true;
        el.src="assets/"+id+".mp3";
        await attempt();
      }
    }
    function markReady(el){
      if(ready.has(el))return;
      ready.add(el);
      if(ready.size!==ids.length)return;
      document.removeEventListener("pointerdown",unlock,true);
      document.removeEventListener("touchend",unlock,true);
      document.removeEventListener("WeixinJSBridgeReady",unlock,false);
    }
    // A fast skip can request real playback before muted play() resolves.
    // Give the track to the real player without pausing it in a late callback.
    function restore(el){
      const saved=priming.get(el);
      if(!saved)return;
      priming.delete(el);
      el.volume=saved.volume;
      el.muted=saved.muted;
    }
    async function prime(el,id){
      const saved={volume:el.volume,muted:el.muted};
      priming.set(el,saved);
      try{
        el.muted=true;el.volume=0;
        await playLocal(el,id);
        if(priming.get(el)!==saved)return;
        el.pause();
        el.currentTime=0;
        markReady(el);
      }catch{
        if(priming.get(el)===saved)el.pause();
      }finally{
        if(priming.get(el)===saved)restore(el);
      }
    }
    // iOS WeChat needs play() on a gesture or WeixinJSBridgeReady. Retry
    // only failed tracks. Native MP3 playback needs no ongoing silent loop.
    function unlock(){
      if(document.hidden||!allowUnlock)return;
      if(!playing&&!ready.size&&!priming.size)claimPlaybackSession(false);
      for(const id of ids){
        const el=track(id);
        if(ready.has(el)||priming.has(el)||!el.paused)continue;
        prime(el,id);
      }
    }
    function suspend(){
      revision++;
      for(const el of tracks.values()){
        el.pause();
        restore(el);
      }
      releasePlaybackSession();
    }
    async function setPlaying(enabled) {
      playing=allowUnlock=enabled;
      if(!enabled){suspend();return false}
      if(document.hidden)return true;
      const request=++revision;
      try {
        const song=track("carol");
        restore(song);
        await playLocal(song,"carol");
        markReady(song);
      } catch {
        if(request===revision){
          playing=false;
          tracks.get("carol")?.pause();
        }
      }
      return playing;
    }
    function chime(kind) {
      if(document.hidden)return;
      const el=track(kind);
      if(bell&&bell!==el&&!bell.paused)bell.pause();
      bell=el;
      restore(el);
      if(el.currentTime)el.currentTime=0;
      if(!el.paused&&ready.has(el))return;
      playLocal(el,kind).then(()=>markReady(el),()=>{});
    }
    document.addEventListener("pointerdown",unlock,true);
    document.addEventListener("touchend",unlock,true);
    document.addEventListener("WeixinJSBridgeReady",unlock,false);
    function resume(){
      if(playing&&!document.hidden&&tracks.get("carol")?.paused!==false)setPlaying(true);
    }
    document.addEventListener("visibilitychange",()=>document.hidden?suspend():resume());
    window.addEventListener("pagehide",suspend);
    window.addEventListener("pageshow",resume);
    window.WinterMusic={setPlaying,chime};
    return;
  }

  // Each bar is 6/8. Melody pairs are MIDI note and length in sixteenths.
  const carol = [
    [67,3,69,1,67,2,64,6], [67,3,69,1,67,2,64,6],
    [74,4,74,2,71,6], [72,4,72,2,67,6],
    [69,4,69,2,72,3,71,1,69,2], [67,3,69,1,67,2,64,6],
    [69,4,69,2,72,3,71,1,69,2], [67,3,69,1,67,2,64,6],
    [74,4,74,2,77,3,74,1,71,2], [72,6,76,6],
    [72,3,67,1,64,2,67,3,65,1,62,2], [60,12]
  ];
  const chords = {
    C:  [36,48,52,55], E:  [40,48,55,60], Gc: [43,48,52,55],
    Am: [45,52,55,60], Dm: [38,48,53,57], F:  [41,48,53,57],
    G:  [43,50,55,59], B:  [35,50,55,59], G7: [43,50,53,59],
    C7: [36,52,55,58], F6: [41,50,53,57], Cs: [36,50,52,55]
  };
  const harmony = [
    "C Gc", "Am E", "G B", "C C7", "F F", "E Am",
    "Dm F", "Gc E", "B G7", "E Am", "Gc G7", "C C"
  ];
  const variations = ["C E","Am Gc","B G","C C7","F Dm","E Am",
                      "F6 F","Gc Am","G G7","E Am","Gc G7","C Cs"];

  const score = [];
  let length = 0;
  function bar(melody, pair, pace, full, index) {
    const tick = pace / 12;
    const add = (part, note, beat, span, level, pan) =>
      score.push({part, note, time: length + beat*tick, duration: span*tick, level, pan});
    let at = 0;
    for (let i = 0; i < melody.length; i += 2) {
      const n = melody[i], d = melody[i+1];
      if (n) {
        const accent = at === 0 ? 1 : at === 6 ? .94 : d === 1 ? .63 : .83;
        const velocity = accent * (index >= 8 && index <= 9 ? .212 : .183);
        add("felt", n, at + .06, d * .91, velocity, .13);
        if (index < 0 || (full && d >= 3) || (at === 0 && index % 4 === 0)) {
          add("bell", n+12, at + .13, d + 2, index < 0 ? .048 : .027, -.18);
        }
      }
      at += d;
    }
    pair.split(" ").forEach((symbol, i) => {
      const [bass, a, b, c] = chords[symbol];
      const beat = i*6;
      add("felt", bass, beat, 5.6, i ? .075 : .111, -.16);
      add("felt", i ? b : a, beat + 2.04, 3.8, .066, -.32);
      add("felt", i ? a : c, beat + 4, 2.25, .068, -.24);
      if (full) add("felt", i ? c : b, beat + 3.91, 2.1, .043, .28);
      if (full || index >= 2) {
        add("strings", a, beat, 6, full ? .049 : .036, -.38);
        add("strings", c, beat, 6, full ? .046 : .034, .4);
        if (full) add("strings", b, beat, 6, .033, .09);
      }
    });
    length += pace;
  }
  for (const full of [false, true]) {
    bar(full ? [64,4,67,2,72,6] : [72,4,74,2,76,6], full ? "Am E" : "C Cs", 2.91, full, -1);
    bar(full ? [74,4,72,2,71,6] : [74,3,71,3,67,6], "G G7", 3.1, full, -1);
    carol.forEach((melody, i) => {
      const pace = [2.88,2.94,2.8,3.02,2.8,2.92,2.8,3,2.83,3.2,3.22,3.52][i];
      bar(melody, (full ? variations : harmony)[i], pace, full, i);
    });
  }
  score.sort((a,b) => a.time - b.time);

  let ctx, input, bus, effects, timer, idleTimer;
  let wanted = false, start = 0, cursor = 0, lastChime = -1;
  const sounds = new Map();

  // Build a reusable mono sample per pitch. A two-pole recurrence generates
  // each decaying partial without running oscillators continuously on the page.
  function sample(part, note) {
    const key = part + note;
    if (sounds.has(key)) return sounds.get(key);
    const rate = 24000;
    const buffer = ctx.createBuffer(1, rate * (part === "strings" ? 3 : 4), rate);
    const pcm = buffer.getChannelData(0);
    const hz = 440 * 2 ** ((note-69)/12);
    function partial(ratio, level, decay, phase = 0) {
      if (hz*ratio > 9400) return;
      const step = hz*ratio*2*Math.PI/rate;
      const radius = Math.exp(-decay/rate);
      const k = 2*radius*Math.cos(step), j = radius*radius;
      let x = level*Math.sin(phase), y = level*Math.sin(phase-step)/radius;
      for (let i=0; i<pcm.length; i++) {
        pcm[i] += x;
        const next = k*x - j*y;
        y = x;
        x = next;
      }
    }
    if (part === "felt") {
      const loss = .66 + hz/1250;
      // Inharmonic overtones, a quieter second string, and a short hammer attack.
      [.74,.39,.205,.11,.074,.042,.021,.014].forEach((v,i) => {
        const n = i+1;
        partial(n*Math.sqrt(1+.00019*(n*n-1)), v, loss*(1 + .65*i), .26*i);
      });
      partial(1.0018, .23, loss*.93);
      partial(2.004, .085, loss*2);
      partial(4.32, .07, 31);
    } else if (part === "bell") {
      partial(1, .79, 1.68);
      partial(.9984, .19, 1.2);
      partial(2, .12, 3.45);
      partial(3.015, .085, 5.7);
      partial(5.36, .085, 8);
      partial(8.88, .03, 14);
    } else {
      for (const cents of [-8,-4,-1,2,5,9]) {
        [.22,.12,.073,.045,.028,.019,.012].forEach((v,i) => {
          partial((i+1)*2**(cents/1200), v, .05, (cents*7.6 + note*.41)*(i+1));
        });
      }
    }
    sounds.set(key, buffer);
    return buffer;
  }

  function setup(offline) {
    if (ctx) return;
    ctx = offline || new AudioEngine();
    input = ctx.createGain();
    input.gain.value = .87;
    input.connect(ctx.destination);
    // Different diffuse reflections in each ear, rolled off in the treble.
    const rate = ctx.sampleRate;
    const impulse = ctx.createBuffer(2, Math.floor(rate*2.65), rate);
    for (let channel=0; channel<2; channel++) {
      const pcm = impulse.getChannelData(channel);
      let seed = 311 + channel, low = 0;
      for (let i = Math.floor(.021*rate); i < pcm.length; i++) {
        seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
        low += .29*(seed/2147483648 - 1 - low);
        pcm[i] = low*Math.exp(-2.8*i/rate);
      }
    }
    const room = ctx.createConvolver();
    room.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = .235;
    input.connect(room).connect(wet).connect(ctx.destination);
  }

  function play(target, part, note, t, duration, level, pan) {
    const source = ctx.createBufferSource();
    source.buffer = sample(part, note);
    const env = ctx.createGain();
    const strings = part === "strings";
    const end = t + Math.min(source.buffer.duration - .01, duration + (strings ? .91 : .49));
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + (strings ? .55 : part === "felt" ? .008 : .004));
    env.gain.setValueAtTime(level, Math.min(t+duration, end-.08));
    env.gain.exponentialRampToValueAtTime(.00005, end);
    source.connect(env);
    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      env.connect(panner).connect(target);
    } else {
      env.connect(target);
    }
    source.start(t);
    source.stop(end);
  }

  function schedule() {
    const now = ctx.currentTime;
    // The audio clock pauses with the context. Skip missed events after stalls.
    if (now > start + length) {
      start += Math.floor((now-start)/length)*length;
      cursor = 0;
    }
    while (start + score[cursor].time < now + .55) {
      const e = score[cursor++];
      const t = start + e.time;
      if (t > now-.025) play(bus, e.part, e.note, t, e.duration, e.level, e.pan);
      if (cursor === score.length) {
        cursor = 0;
        start += length;
      }
    }
  }

  function run() {
    if (!wanted || document.hidden || timer) return;
    if (!bus) {
      bus = ctx.createGain();
      bus.connect(input);
      start = ctx.currentTime + .09;
      cursor = 0;
    }
    schedule();
    timer = setInterval(schedule, 115);
  }
  function pauseClock() {
    clearInterval(timer);
    timer = null;
  }
  function idle() {
    clearTimeout(idleTimer);
    if (!wanted) idleTimer = setTimeout(() => {
      if (!wanted && ctx) ctx.suspend().catch(() => {});
    }, 4900);
  }
  async function setPlaying(enabled) {
    wanted = !!enabled;
    clearTimeout(idleTimer);
    if (!wanted) {
      releasePlaybackSession();
      pauseClock();
      if (bus) {
        bus.gain.setTargetAtTime(0, ctx.currentTime, .052);
        bus = null;
      }
      idle();
      return false;
    }
    claimPlaybackSession();
    try {
      setup();
      await ctx.resume();
      if (ctx.state !== "running" && !document.hidden) wanted = false;
      run();
    } catch {
      wanted = false;
      pauseClock();
    }
    return wanted;
  }
  function bells(kind,t) {
    if (!effects) {
      effects = ctx.createGain();
      effects.connect(input);
    }
    const open = kind === "open";
    const notes = open ? [72,76,79,84] : [79,84,88,91];
    notes.forEach((n,i) => {
      play(effects, "bell", n, t+.03+i*(open ? .128 : .079), 2.3,
           (open ? .109 : .078) * (1 - i*.12), (i-1.5)*.2);
    });
  }
  async function chime(kind) {
    if (document.hidden) return;
    claimPlaybackSession();
    try {
      setup();
      await ctx.resume();
      if (document.hidden || ctx.state !== "running") return;
      const t = ctx.currentTime;
      if (t-lastChime < .35) return;
      lastChime = t;
      bells(kind,t);
      idle();
    } catch { /* Silent fallback when the browser blocks audio. */ }
  }
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) {
      pauseClock();
      // A one-shot gesture should not replay when a page is revisited.
      if (effects) {
        effects.disconnect();
        effects = null;
        lastChime = -1;
      }
      ctx.suspend().catch(() => {});
    } else if (wanted) {
      ctx.resume().then(run).catch(() => {});
    }
  });
  /* offline renderer */
  window.WinterMusic = {setPlaying, chime};
})();
