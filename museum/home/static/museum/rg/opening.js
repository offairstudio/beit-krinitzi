function smooth(start,end,value){
 const t=Math.min(1,Math.max(0,(value-start)/(end-start)));
 return t*t*(3-2*t);
}

export function opening(root){
 const art=root.querySelector('.mayors-art');
 const card=art.querySelector('.rg-card');
 const title=art.querySelector('h2');
 const names=art.querySelector('.mayor-copy');
 const narrow=matchMedia('(max-aspect-ratio:1/1)');
 return (progress,reduced,offset)=>{
  const rise=reduced?1:smooth(0,2,progress);
  const lift=(narrow.matches?42:51)*(1-rise);
  const exit=reduced?Number(progress>=10+offset):smooth(3.1,4,progress);
  card.style.transform='rotate('+2.2*(1-rise)+'deg) scale('+(.68+.32*rise)+')';
  card.style.borderRadius=24*(1-rise)+'px';
  art.style.setProperty('--lift',lift+'svh');
  title.style.translate='0 calc('+-lift+'svh - '+exit*125+'%)';
  title.style.opacity=1-exit;
  names.style.opacity=rise*(1-exit);
  names.style.translate='0 '+(18*(1-rise)-exit*12)+'px';
  // The poster and the movie share frame zero. Keep one crop throughout
  // the handoff and ease out on narrow screens as the camera moves.
  art.style.setProperty('--portrait-scale',reduced?1:1+.32*(1-smooth(4,7,progress-offset)));
 };
}
