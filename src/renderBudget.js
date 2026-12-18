export function isIOSWeChat({userAgent,platform,maxTouchPoints}){
  const ios=/iPhone|iPad|iPod/i.test(userAgent)||(platform==="MacIntel"&&maxTouchPoints>1);
  return ios&&/MicroMessenger/i.test(userAgent);
}

export function createRenderBudget(iosWeChat){
  let level=0,samples=0,slow=0,settled=false;
  function reset(){samples=slow=0;settled=false}
  return {
    reset,
    ratio(w,h,dpr){
      return Math.max(.68,Math.min(dpr,2.2,Math.sqrt(2860000/(w*h)))*(.81**level));
    },
    // Keep the original density in WeChat. Reallocating a live canvas
    // under load can detach its composited surface in WebKit.
    observe(ms){
      if(iosWeChat||!ms||settled||level>=3)return false;
      if(ms>32)slow++;
      if(++samples<32)return false;
      const overloaded=slow>=18;
      reset();
      if(overloaded)level++;
      else settled=true;
      return overloaded;
    }
  };
}

// Keep at most two frames in flight. Poll once per animation callback with
// zero timeout. The CPU keeps processing gestures while the GPU catches up.
export function createFrameQueue(gl){
  if(!gl.fenceSync||!gl.clientWaitSync||!gl.deleteSync)return null;
  const pending=[];
  let enabled=true,waitingSince=null;
  function reset(){
    for(const sync of pending)gl.deleteSync(sync);
    pending.length=0;
    waitingSince=null;
  }
  return {
    reset,
    ready(now){
      if(pending.length<2)return true;
      const status=gl.clientWaitSync(pending[0],0,0);
      if(status===gl.TIMEOUT_EXPIRED){
        // Stop relying on a broken sync implementation if the same fence
        // never completes. A pending fence must not freeze a live canvas.
        waitingSince??=now;
        if(now-waitingSince<1500)return false;
      }
      waitingSince=null;
      if(status===gl.WAIT_FAILED||status===gl.TIMEOUT_EXPIRED){
        reset();
        enabled=false;
      }else gl.deleteSync(pending.shift());
      return true;
    },
    submitted(){
      if(!enabled)return;
      const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(fence)pending.push(fence);
      else {reset();enabled=false}
    }
  };
}
