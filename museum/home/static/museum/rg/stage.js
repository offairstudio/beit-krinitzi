import * as T from '../vendor/three/three.js';
let shared;
export function getRenderer(){
 if(!shared){
  shared=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  shared.setSize(1320,808,false);
  shared.shadowMap.enabled=true;
  shared.shadowMap.type=T.PCFShadowMap;
  shared.localClippingEnabled=true;
 }
 return shared;
}
// Only one scene owns the canvas at a time. Render on movement, not while idle.
export function player(draw,duration,animateWater){
 const renderer=getRenderer();
 let pausedAt=null,activeClock=0,raf,progress=0,start=0,reverse=false,running=false,still=false,last=0;
 function frame(now){
  raf=0;
  if(!running)return;
  const elapsed=now-start;
  const phase=still?1:Math.min(1,elapsed/(reverse?540:duration));
  progress=reverse?1-phase:phase;
  const ripple=animateWater&&!still&&!reverse;
  if(phase<1||now-last>=33||!ripple){
   if(!reverse)activeClock=still?0:elapsed/1000;
   draw(progress*duration/1000,activeClock);
   last=now;
  }
  if(phase<1||ripple)raf=requestAnimationFrame(frame);
  else running=false;
 }
 return {
  canvas:renderer.domElement,
  setVisible(visible){
   if(!running)return;
   if(!visible&&pausedAt===null){
    pausedAt=performance.now();
    cancelAnimationFrame(raf);raf=0;
   }else if(visible&&pausedAt!==null){
    start+=performance.now()-pausedAt;
    pausedAt=null;
    raf=requestAnimationFrame(frame);
   }
  },
  stop(){pausedAt=null;running=false;cancelAnimationFrame(raf);raf=0},
  play(out,reduce){
   cancelAnimationFrame(raf);
   pausedAt=null;
   if(!out)progress=0;
   running=true;reverse=out;still=reduce;
   start=performance.now()-(out?(1-progress)*540:0);
   frame(performance.now());
  }
 };
}
