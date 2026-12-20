// Contours in the first frame's 1280 x 720 coordinate system.
const outlines = {
 'עמית': '142 720 137 588 128 585 132 539 119 535 108 447 115 381 123 344 133 332 176 314 184 304 183 283 176 266 180 235 188 224 206 215 224 217 239 226 245 241 244 260 246 265 239 281 230 309 269 332 276 339 282 399 288 526 284 563 277 579 272 581 249 720 204 720 202 593 193 720',
 'פלד': '324 720 317 584 300 579 291 546 287 518 285 445 297 350 305 338 350 318 352 306 343 293 339 270 342 248 356 237 373 230 392 237 401 247 410 270 407 290 404 310 459 338 465 345 453 418 458 534 447 572 439 577 431 720 384 720 375 584 368 720',
 'קריניצי': '494 720 488 574 470 567 464 538 455 535 451 405 462 350 471 335 513 316 524 303 521 289 516 270 514 253 522 238 538 227 555 228 577 240 586 252 589 269 577 311 615 333 625 356 636 459 637 552 628 568 612 720 562 720 558 596 547 720',
 'שאמה': '676 720 663 564 650 557 640 526 634 473 643 366 651 338 660 332 695 319 701 309 695 286 690 271 693 242 699 230 712 223 733 223 745 228 752 239 755 271 748 288 746 306 754 317 798 335 804 344 814 414 815 490 810 525 798 558 783 566 785 720 738 720 721 570 710 720',
 'בר': '849 720 837 535 822 534 813 504 813 403 820 303 825 294 873 273 876 262 865 247 861 227 867 203 880 190 896 185 913 189 924 198 930 224 935 228 928 246 920 263 928 273 975 289 982 298 992 417 988 518 977 539 964 546 950 720 905 720 899 552 890 720',
 'זינגר': '1022 720 1011 567 998 563 987 526 991 409 1000 334 1006 326 1039 305 1039 294 1029 274 1025 252 1030 233 1044 217 1059 211 1078 216 1091 228 1097 248 1094 263 1088 279 1086 290 1096 303 1147 322 1154 332 1168 426 1154 534 1143 567 1132 576 1134 720 1086 720 1072 566 1067 720'
};
export function opening(root) {
 const art=root.querySelector('.mayors-art'), title=art.querySelector('h2'), group=art.querySelector('.people'), copy=root.querySelector('.mayor-copy');
 for(const b of group.querySelectorAll('button')){
  const key=Object.keys(outlines).find(k=>b.dataset.name.includes(k));
  if(!key)continue;
  // Keep the hit target precise, but diffuse the exposure across its edges.
  const exposure=document.createElement('span');
  exposure.className='rg-exposure';
  exposure.setAttribute('aria-hidden','true');
  const mask='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><filter id="diffuse" x="-50%" y="-30%" width="200%" height="160%"><feGaussianBlur stdDeviation="12"/></filter><polygon points="'+outlines[key]+'" filter="url(#diffuse)"/></svg>';
  exposure.style.maskImage='url("data:image/svg+xml,'+encodeURIComponent(mask)+'")';
  b.after(exposure);
  const pairs=outlines[key].match(/\d+ \d+/g).map(row=>row.split(' ').map(Number));
  const x=Math.min(...pairs.map(p=>p[0])),y=Math.min(...pairs.map(p=>p[1]));
  const w=Math.max(...pairs.map(p=>p[0]))-x,h=720-y;
  const polygon=pairs.map(([u,v])=>((u-x)/w*100)+'% '+((v-y)/h*100)+'%').join(',');
  b.style.cssText+=';left:'+x/12.8+'%;top:'+y/7.2+'%;width:'+w/12.8+'%;height:'+h/7.2+'%;clip-path:polygon('+polygon+')';
 }
 const smooth=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)};
 // Only the letters are masked. The people always stay in the original film.
 const layer=document.createElement('div');
 layer.className='rg-lettering';
 title.before(layer);
 layer.append(title);

 // The card straightens before the title reaches the hairline.
 const card=document.createElement('div');
 card.className='rg-card';
 art.prepend(card);
 card.append(...art.querySelectorAll('.rg-shot,.rg-film,.rg-detail-frame'));
 const hair=[
  'M176 286L176 255C175 203 246 201 246 253L246 286Z',
  'M339 295L339 265C338 221 402 218 408 265L408 295Z',
  'M514 295L514 260C515 217 580 216 589 260L589 295Z',
  'M690 290L690 255C690 211 755 211 755 255L755 290Z',
  'M861 267L861 228Q861 224 867 225C864 172 934 172 930 226Q937 225 935 234L927 267Z',
  'M1025 286L1025 250C1025 203 1093 194 1097 248L1097 286Z'
 ];
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -1440 1280 2160"><mask id="heads"><rect y="-1440" width="1280" height="2160" fill="white"/><path d="'+hair.join(' ')+'" fill="black" filter="url(#soft)"/></mask><filter id="soft"><feGaussianBlur stdDeviation="1.2"/></filter><rect y="-1440" width="1280" height="2160" mask="url(#heads)"/></svg>';
 layer.style.maskImage='url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
 const narrow=matchMedia('(max-aspect-ratio:1/1)');
 let enabled;
 return phase=>{
  const exit=smooth(.74,1,phase);
  const remaining=Math.max(0,1-phase/.54);
  const tilt=Math.max(0,(remaining-.21)/.79);
  const slide=(narrow.matches?45:53)*remaining;
  card.style.transform='rotate('+2.2*tilt+'deg) scale('+(1-.32*tilt)+')';
  card.style.borderRadius=24*tilt+'px';
  art.style.setProperty('--lift',slide+'svh');
  title.style.translate='0 calc('+-slide+'svh - '+exit*155+'%)';
  title.style.opacity=1-exit;
  // Finish dissolving into the stationary film before the first step.
  art.style.setProperty("--detail-strength",.38*(1-smooth(.73,.965,phase)));
  const enter=smooth(.45,.58,phase);
  copy.style.opacity=enter*(1-smooth(.74,.9,phase));
  copy.style.translate='0 '+(22*(1-enter)-28*exit)+'px';
  const active=phase>=.54&&phase<.76;
  if(active!==enabled){enabled=active;group.inert=copy.inert=!active;root.toggleAttribute('data-inspect',active)}
 };
}
