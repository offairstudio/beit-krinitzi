function smooth(start,end,value){
 const t=Math.min(1,Math.max(0,(value-start)/(end-start)));
 return t*t*(3-2*t);
}

export function opening(root){
 const art=root.querySelector('.mayors-art');
 const card=art.querySelector('.rg-card');
 const title=art.querySelector('h2');
 const names=art.querySelector('.mayor-copy');
 const photo=art.querySelector('.pair-portrait');
 const film=art.querySelector('.rg-film');
 const divider=art.querySelector('.pair-divider');
 const width=40; // % of the frame separating the outgoing and incoming figures
 divider.style.width=width+'%';
 const narrow=matchMedia('(max-aspect-ratio:1/1)');
 return (progress,reduced,ready)=>{
  const rise=reduced?1:smooth(0,2,progress);
  const lift=(narrow.matches?42:51)*(1-rise);
  const exit=reduced?Number(progress>=8.46):smooth(3.8,4.6,progress);
  card.style.transform='rotate('+2.2*(1-rise)+'deg) scale('+(.68+.32*rise)+')';
  card.style.borderRadius=24*(1-rise)+'px';
  art.style.setProperty('--lift',lift+'svh');
  title.style.translate='0 calc('+-lift+'svh - '+exit*125+'%)';
  title.style.opacity=1-exit;
  names.style.opacity=rise*(1-exit);
  names.style.translate='0 '+(18*(1-rise)-exit*12)+'px';
  // Slide the two rooms past a shared wooden partition. Their frames
  // remain opaque, so a paused scroll never shows a double exposure.
  const pan=ready&&!reduced?smooth(4.15,5.85,progress):0;
  const travel=(100+width)*pan;
  photo.style.transform='translateX('+(-travel)+'%)';
  film.style.translate=(100+width-travel)+'% 0';
  film.style.opacity=pan>0?1:0;
  divider.style.translate=(100-travel)*100/width+'% 0';
 };
}
