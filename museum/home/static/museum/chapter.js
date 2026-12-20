const link=document.querySelector('.chapter-entry');
const button=link.querySelector('.btn');
const fine=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
const reset=()=>link.classList.remove('tracking');
function follow(e){
 if(!fine.matches||e.pointerType!=='mouse')return reset();
 const box=link.getBoundingClientRect();
 const x=button.offsetWidth/2+8,y=button.offsetHeight/2+8;
 link.style.setProperty('--cx',Math.max(x,Math.min(box.width-x,e.clientX-box.left))+'px');
 link.style.setProperty('--cy',Math.max(y,Math.min(box.height-y,e.clientY-box.top))+'px');
 link.classList.add('tracking');
}
link.addEventListener('pointermove',follow);
link.addEventListener('pointerenter',follow);
link.addEventListener('pointerleave',reset);
link.addEventListener('pointercancel',reset);
fine.addEventListener('change',reset);
