import {createScrollVideo} from '../scroll-video.js?rev=115';
import {filmSource} from '../film-source.js';
import {opening} from './opening.js?rev=73';
const root=document.querySelector('.rg-story');
const el=s=>root.querySelector(s);
const path=file=>new URL(file+new URL(import.meta.url).search,import.meta.url).href;
const shot=el('.rg-shot');
const positions={'עמית':[16,36],'פלד':[28,38],'קריניצי':[42,37],'שאמה':[56,36],'בר':[70,33],'זינגר':[83,35]};
for(const b of root.querySelectorAll('.person')){
 const key=Object.keys(positions).find(k=>b.dataset.name.includes(k));
 if(!key) continue;
 const [x,y]=positions[key];b.style.setProperty('--x',x+'%');b.style.setProperty('--y',y+'%');
}
const gallery=el('.office-gallery');
gallery.tabIndex=-1;
const projects=[
 ['מתחם הבורסה',[11,7,10],'מגובה הרחוב רואים כל מגדל בנפרד. במבט מלמעלה אפשר לעקוב אחרי נתיבי איילון ומסילות הרכבת ולראות איך הם משרטטים את גבול המתחם.'],
 ['הפארק הלאומי',[5,1,4,12],'מהאוויר אפשר לזהות את הפיתולים של שפת האגם ואת השבילים שבין המדשאות. בצילום האחרון יורדים לגובה הדשא ופוגשים את רכבת הפארק.'],
 ['כיכר רמב״ם',[8,15],'במבט מלמעלה קל לראות איך העצים מחלקים את הכיכר לאזורים של אור וצל. חפשו את האנשים ברחבה כדי לקבל תחושה של גודלה.'],
 ['גן המלך דוד',[14,13],'בשעות היום השבילים והעצים מגדירים את הגן. עם רדת החשכה סילוני המים המוארים הופכים למוקד המפגש.'],
 ['בית העירייה',[6,9,0,2],'בין הדגלים לערוגות הפרחים מסתתר פרט שקל לפספס. התקרבו בתמונה הבאה לשלט שעל הקיר בכניסה.'],
 ['מזרקת המאה',[3],'בתצלום הלילה אפשר להבחין בשורות נפרדות של מים. כל שורה מוארת בגוון אחר, מסגול וכחול ועד כתום וזהב.'],
 ['גן שאול',[16],'אבנים שטוחות מלוות את שולי הבריכה. במרכז התצלום אפשר לראות את הגשר הקטן שמחבר בין שתי הגדות.'],
 ['גן אברהם',[17],'השביל מתעקל סביב הבריכה, ובמים משתקפים הגזעים והצמרות של העצים שמעליה.'],
 ['בית יד לבנים',[18],'ספר פתוח ולהבה מוזהבת מעל שם הבית. התצלום מתמקד בפרטים שנחרטו באבן בכניסה.'],
];
const photoURL=id=>path('citypress-'+id+'.webp');
let current=0;
const slide=el('.city-slide'), view=el('.city-view'), art=el('.mayors-art');

const marker=el('.map-light');
const model=el('.map-model');
const images=new Map();
function loadPhoto(i){
 if(!images.has(i)){
  const image=new Image();
  image.src=photoURL(projects[i][1][0]);
  images.set(i,image.decode().then(()=>image));
 }
 return images.get(i);
}
// Photo masks in source coordinates. Separate recessed and foreground layers
// share a single registration, so every surface retains its original detail.
const models=[
 [500,748,[
 'M141 222V137L153 134L166 137V196L170 173H181V155L198 153V186L223 185V163L235 161L249 164V191L259 176H278L283 195L289 185V119H299V103L312 102L317 104V120L340 121V144L348 143V170H358V219L347 236L346 275L322 280L278 286L236 287L191 281L153 267L141 246Z',
 'M129 199L170 198V174H187V213H191V185L199 182L213 180L217 186V255L208 262L175 258L158 260L130 250Z M232 237V188L249 186L255 191V203H261V237L243 244Z M281 236V204H288V231Z M303 245V143H326V139L346 142L348 275L335 278L308 274Z',
 'M143 259L166 257L186 259L203 264L211 264L223 253L264 249L254 266L243 273L242 283L229 290L163 288L143 281Z'
 ]],
 [360,824,[
 'M23 107L35 90L46 85L55 86L58 81L72 85L82 89L104 87L114 91L126 82L143 81L150 85L158 78L171 80L177 75L192 80L200 78L206 84L225 89L241 85L256 92L268 90Q299 105 266 123L252 131L239 144L215 152Q193 166 148 175L118 181Q48 193 21 156L34 139L46 126L25 120Z',
 'M59 172L90 168L124 169L152 148L173 133L185 137L197 122L216 118L228 112L238 116L220 131L211 149L194 156L174 167L146 180L97 185L67 183Z'
 ]],
 [360,748,[
 'M71 81L67 59L74 42L87 38L100 46L112 42L111 30L125 19L140 14L162 21L170 33L184 39L197 36L201 20L217 12L230 4L244 8L253 15L265 19L272 38L256 54L240 56L235 77L212 83L198 96L107 107Z',
 'M87 120Q95 92 137 89L201 84L236 96L272 112Q247 132 215 133Q167 155 92 132Z M236 93L246 81L266 81L282 95L276 109L261 112L259 140L254 139L255 112L240 108Z'
 ]],
 [240,681,['M19 181L29 134L46 143L55 116L67 131L80 89L91 133L102 106L121 32L138 128L148 94L161 138L174 85L181 118L197 82L203 127L221 163L207 183L186 190L87 190L70 180Z']],
 [360,717,[
 'M72 191L87 20L97 1L117 1L161 39L156 40L158 55L182 78L240 68L257 174L202 190Z',
 'M117 193L138 178L130 145L145 127L144 106L173 87L196 102L213 111L229 136L233 163L256 173L280 176L302 184L320 200Q218 221 108 202Z'
 ]],
 [360,737,['M12 172L18 82L29 75L45 66L54 53L61 49L73 71L84 42L95 72L103 30L115 44L124 15L135 53L151 0L164 45L179 60L193 11L207 56L220 22L240 58L244 29L254 54L263 33L276 64L288 59L296 66L301 58L311 77L327 69L341 171Q194 203 12 172Z']],
 [240,712,[
 'M42 216L68 212L61 195L67 182L85 171L98 174L112 187L106 199L92 202L93 215L129 215L134 190L147 180L166 182L184 204L176 229L133 244L81 242Z',
 'M29 246Q38 233 58 230L92 221L125 223L164 228Q234 250 221 275Q218 305 173 307L85 303Q35 300 14 278Q4 256 29 246Z'
 ]],
 [360,820,[
 'M63 135L73 108L125 98L154 96L166 82L177 82L188 97L213 100L235 93L258 107L273 134L221 148L154 138Z',
 'M19 163Q35 126 117 130L170 135Q270 136 330 168L317 199Q291 232 151 218Q65 215 15 185Z'
 ]],
 [338,580,['M101 168L135 86L241 89Q237 74 256 54Q275 74 271 88L321 89L322 306L100 305Z','M49 158L268 161L269 206L49 202Z']]
];
function paintModel(image,i){
 const [grid,width,paths]=models[i];
 const ratio=grid/image.naturalWidth;
 const [left,top,right,bottom]=[
  [129,102,358,290],[21,75,283,185],[67,4,295,140],
  [19,32,221,190],[72,1,320,210],[12,0,341,185],
  [7,121,229,308],[15,82,330,218],[49,54,322,306]
 ][i];
 const middle=(left+right)/2;
 const zoom=Math.min(width/(right-left),480/(bottom-top));
 model.replaceChildren();
 model.style.setProperty('--span',(right-left)*zoom/13.2+'%');
 paths.forEach((pathData,n)=>{
  const layer=document.createElement('canvas');
  layer.width=1320;layer.height=808;
  const ctx=layer.getContext('2d');
  ctx.setTransform(zoom,0,0,zoom,660-middle*zoom,660-bottom*zoom);
  ctx.clip(new Path2D(pathData));
  ctx.drawImage(image,0,0,grid,image.naturalHeight*ratio);
  if(i===3||i===5){
   ctx.resetTransform();
   const frame=ctx.getImageData(0,0,1320,808),data=frame.data;
   for(let j=0;j<data.length;j+=4){
    data[j+3]*=Math.min(1,Math.max(0,(Math.max(data[j],data[j+1],data[j+2])-52)/90));
   }
   ctx.putImageData(frame,0,0);
  }
  model.append(layer);
 });
}
function project(){
 if(gallery.hidden)return;
 const box=gallery.getBoundingClientRect(), desk=art.getBoundingClientRect();
 const left=desk.left-box.left,top=desk.top-box.top;
 if(!selected)positionPins(left,top,desk.width,desk.height);
 bar.style.left=left+desk.width*192/720+'px';
 bar.style.width=desk.width*330/720+'px';
 // The photographed front edge is at 96.9% of the film height. Leave a
 // small reveal below the plinth even when the touch keys are taller.
 const limit=Math.min(top+desk.height*.956,box.height-7);
 bar.style.top='min('+(top+desk.height*.924)+'px, calc('+limit+'px - .80em))';

 slide.style.left=(left+desk.width*192/720)+'px';
 slide.style.width=desk.width*330/720+'px';
 slide.style.top=(top+desk.height*190/405)+'px';
 slide.style.height=desk.height*202/405+'px';
 if(selected&&!bar.hidden){
  // Move the miniature, not the paper, when a short screen limits the space.
  const key=parseFloat(getComputedStyle(bar).fontSize);
  const edge=Math.min(top+desk.height*.924,limit-.80*key)-.65*key;
  const clearance=edge-(top+.887*desk.height)-.48*key;
  view.style.translate='0 '+Math.min(0,clearance)+'px';
 }

}
const ground=['exchange','national','rambam','david','cityhall','centennial','shaul','abraham','memorial'].map(key=>path('ground-'+key+'.webp'));
const surfaces=new Map();
function preloadGround(id){
 if(!surfaces.has(id)){
  const image=new Image();image.src=ground[id];
  surfaces.set(id,image.decode().then(()=>image).catch(()=>null));
 }
 return surfaces.get(id);
}
const baseSheet=el('.paper-base');
const plane=document.createElement('div');plane.className='desk-plane';baseSheet.append(plane);
slide.append(baseSheet,marker);
function revealPaper(id,open){
 baseSheet.style.setProperty('--ground','url("'+ground[id]+'")');

 plane.classList.toggle('after-dark',id===5||id===3);
 const progress=Number(baseSheet.dataset.cover||0);
 const token=++paperRun;
 return new Promise(resolve=>{
  const start=performance.now();
  function step(now){
   if(token!==paperRun){resolve();return}
   const u=reduced.matches?1:Math.min(1,(now-start)/(open?760:420));
   const q=progress+((open?1:0)-progress)*u*u*(3-2*u);
   baseSheet.dataset.cover=q;
   plane.style.setProperty('--radius',(-34+q*136)+'%');
   baseSheet.style.opacity=Number(q>0);
   if(u<1)requestAnimationFrame(step);else resolve();
  }
  step(start);
 });
}
let paperRun=0;
let shown=null,revision=0;
const scenes=new Map(),pending=new Map();
const originOf=id=>{
 const [u,v]=spots[id];
 return [((u*7.2-192)/3.3)+'%',((v*4.05-190)/2.02)+'%'];
};
function prepareModel(id){
 if(!pending.has(id)){
  const load=id===0?import('./exchange.js?rev=113').then(m=>m.exchange()):
    id===1?import('./park.js?rev=113').then(m=>m.park()):
    id===5?import('./fountain.js?rev=113').then(m=>m.fountain()):
    import('./places.js?rev=114').then(m=>m.place(id));
  pending.set(id,load.then(scene=>{scenes.set(id,scene);return scene}).catch(error=>{
   console.warn('Falling back to the city photograph',projects[id][0],error);
   pending.delete(id);
   return null;
  }));
 }
 return pending.get(id);
}
function move(node,steps,duration){
 if(reduced.matches)return Promise.resolve();
 return node.animate(steps,{duration,easing:'cubic-bezier(.42,0,.21,1)',fill:'both'}).finished.catch(()=>{});
}
// Stop the two water animations when the sticky scene leaves the viewport.
let inFrame=true;
new IntersectionObserver(([entry])=>{
 inFrame=entry.isIntersecting;
 if(shown!==null&&!closing)scenes.get(shown)?.setVisible(inFrame);
}).observe(gallery);
function resetSequence(){
 revision++;
 scenes.forEach(scene=>scene.stop());
 for(const n of [marker,view,...model.children])n.getAnimations().forEach(a=>a.cancel());
 shown=null;
 view.style.opacity=0;
 marker.style.opacity=0;
}
async function kindle(){
 const id=current;
 resetSequence();
 baseSheet.getAnimations().forEach(a=>a.cancel());
 baseSheet.dataset.cover='0';
 baseSheet.style.opacity=0;
 const token=revision;
 const valid=()=>token===revision&&!gallery.hidden;
 const loading=prepareModel(id).then(scene=>scene||loadPhoto(id)).catch(()=>null);
 const [x,y]=originOf(id);
 await move(marker,[
  {opacity:0,left:x,top:y,scale:'.4'},
  {opacity:1,left:x,top:y,scale:'1.06',offset:.5},
  {opacity:1,left:x,top:y,scale:'1'}
 ],390);
 if(!valid())return;
 move(marker,[{opacity:1,left:x,top:y},{opacity:0,left:x,top:y}],260);
 await preloadGround(id);
 if(!valid())return;
 const openingSheet=revealPaper(id,true);
 if(bar.hidden||bar.inert)foldHolder(true);
 await openingSheet;
 const item=await loading;
 if(!valid())return;
 if(!item){images.delete(id);closePlace();return}
 const spatial=item===scenes.get(id);
 model.classList.toggle('spatial',spatial);

 if(spatial)model.replaceChildren(item.canvas);
 else paintModel(item,id);
 shown=id;
 view.getAnimations().forEach(a=>a.cancel());
 view.style.opacity=1;

 if(spatial){
  if(!reduced.matches)item.canvas.animate([{filter:'blur(clamp(.5px,.072vw,1.35px))'},{filter:'blur(0px)'}],{duration:1750,easing:'ease-out'});
  item.play(false,reduced.matches);
  item.setVisible(inFrame);
 }
 else if(!reduced.matches)Array.from(model.children).forEach((layer,n)=>{
  layer.animate([
   {clipPath:'inset(82% 0 18% 0)',translate:'0 6%',opacity:0},
   {opacity:1,offset:.26},
   {clipPath:'inset(0)',translate:'0 0',opacity:1}
  ],{duration:680,delay:n*95,easing:'cubic-bezier(.2,.66,.3,1)',fill:'backwards'});
 });

}
const board=el('.place-board'),bar=el('.city-bar'),back=el('.return-map');
// WGS84. King David, Ordea (square), city hall and Abraham: directory_map.py.
// Other anchors and registration notes in PROJECT-CANON.md.
const coordinates=[
 [32.085,34.801944],[32.049225,34.825803],[32.084049,34.814524],
 [32.086108,34.813670],[32.082575,34.814294],[32.04903,34.82399],
 [32.08231,34.81181],[32.087116,34.818669],[32.07707,34.82126]
];
// Local affine fit to map.png, then project the eight matched outline points
// onto the rotated sheet in take01 (1280 x 720). All positions approximate.
 const h=[.45716854,1.62834585,-97.250105,-.68236955,-.007092,508.15539,.000896246,-.000103114,1];
function mapPoint([lat,lon]){
 const x=343+572.068*(lat-32.085)+7439.04*(lon-34.801944);
 const y=176-8423.588*(lat-32.085)+446.267*(lon-34.801944);

 const z=h[6]*x+h[7]*y+1;
 return [(330+(h[0]*x+h[1]*y+h[2])/z/1.5)/12.8,(536+(h[3]*x+h[4]*y+h[5])/z/1.5)/7.2];
}
const spots=coordinates.map(mapPoint);
marker.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="7" fill="#ff983f" stroke="#281d16" stroke-width="2"/></svg>';
// The tip stays at the map coordinate. Only the heads move apart when a
// small projection leaves too little room between adjacent locations.
const lean=[[-9,-14],[-18,-28],[-1,-37],[-25,-13],[21,-29],[16,-13],[12,-12],[-22,-32],[23,-15]];
const pins=projects.map(([title],id)=>{
 const pin=document.createElement('button');
 pin.type='button';pin.className='office-tag';pin.dataset.site=id;
 pin.setAttribute('aria-label',title);
 pin.innerHTML='<i class="pin-hit"></i><i class="pin-shadow"></i><i class="pin-shaft"><b></b></i><span></span>';
 pin.lastElementChild.textContent=title;
 let warmTimer;
 const warm=()=>{
  endHint();
  if(selected||closing||navigator.connection?.saveData)return;
  clearTimeout(warmTimer);
  // The user may be moving across several neighbouring pins.
  warmTimer=setTimeout(()=>{
   if(selected||closing||board.hidden)return;
   prepareHolder();
   preloadGround(id);
  },130);
 };
 pin.addEventListener('pointerenter',warm);
 pin.addEventListener('pointerleave',()=>clearTimeout(warmTimer));
 pin.addEventListener('focus',warm);
 pin.onclick=()=>{endHint();openPlace(id)};
 board.append(pin);return pin;
});

function pinLayout(width,height){
 const size=Math.max(19,Math.min(31,width*.017));
 const separation=Math.max(36,Math.min(48,width*.033));
 const points=spots.map(([x,y],i)=>{
  const tx=width*x/100,ty=height*y/100;
  return {tx,ty,x:tx+lean[i][0]*size/24,y:ty+lean[i][1]*size/24};
 });
 for(let pass=0;pass<18;pass++){
  let clear=true;
  points.forEach((a,i)=>{
   for(let j=0;j<i;j++){
    const b=points[j],dx=b.x-a.x,dy=b.y-a.y;
    const length=Math.hypot(dx,dy);
    if(length>=separation-.05)continue;
    clear=false;
    const shift=(separation-length)/(2*length);
    a.x-=dx*shift;a.y-=dy*shift;
    b.x+=dx*shift;b.y+=dy*shift;
   }
  });
  for(const p of points)p.y=Math.min(p.y,p.ty-size*.60);
  if(clear)break;
 }
 return {points,size};
}

// Split overlapping touch areas along their perpendicular bisectors.
// The closest head wins regardless of DOM order, focus, and hover z-index.
function hitRegion(point,points,half){
 let region=[[-half,-half],[half,-half],[half,half],[-half,half]];
 for(const other of points){
  if(other===point)continue;
  const dx=other.x-point.x,dy=other.y-point.y;
  if(Math.abs(dx)>half*2||Math.abs(dy)>half*2)continue;
  const distance=([x,y])=>dx*x+dy*y-(dx*dx+dy*dy)/2;
  const clipped=[];
  region.forEach((a,i)=>{
   const b=region[(i+1)%region.length],da=distance(a),db=distance(b);
   if(da<=0)clipped.push(a);
   if((da<0&&db>0)||(da>0&&db<0)){
    const t=da/(da-db);
    clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
   }
  });
  region=clipped;
 }
 return 'polygon('+region.map(([x,y])=>(half+x).toFixed(2)+'px '+(half+y).toFixed(2)+'px').join(',')+')';
}

let lastProjection='';
function positionPins(left,top,width,height){
 const signature=[left,top,width,height,innerWidth].join('/');
 if(signature===lastProjection)return;
 lastProjection=signature;
 const {points,size}=pinLayout(width,height);
 const half=Math.max(23,Math.ceil(size*.91));
 board.style.setProperty('--hit',half*2+'px');
 board.style.setProperty('--cap',size+'px');
 pins.forEach((pin,id)=>{
  const {x,y,tx,ty}=points[id],dx=x-tx,dy=y-ty;
  const angle=Math.atan2(dx,-dy);
  const style=pin.style;
  style.left=left+x-half+'px';
  style.top=top+y-half+'px';
  style.setProperty('--tip-offset',Math.min(innerWidth-84,Math.max(84,left+x))-(left+x)+'px');
  style.setProperty('--foot-x',-dx+'px');
  style.setProperty('--foot-y',-dy+'px');
  style.setProperty('--lean',angle+'rad');
  style.setProperty('--tilt',(-angle*.78)+'rad');
  style.setProperty('--length',Math.hypot(dx,dy)+'px');
  style.setProperty('--hit-region',hitRegion(points[id],points,half));
  style.setProperty('--arrival',([4,0,5,7,3,1,8,6,2][id]*55)+'ms');
 });
}

let hintTimer,usedHint=false;
function endHint(){
 usedHint=true;
 clearTimeout(hintTimer);
 pins[1].classList.remove('suggest');
}
function hintWhenIdle(){
 if(usedHint||reduced.matches||selected||gallery.hidden||gallery.inert)return;
 clearTimeout(hintTimer);
 hintTimer=setTimeout(()=>{
  const box=bar.parentElement.getBoundingClientRect();
  if(usedHint||selected||gallery.hidden||gallery.inert||reduced.matches||
     document.hidden||box.top>innerHeight*.2||box.bottom<innerHeight*.85)return;
  usedHint=true;
  pins[1].classList.add('suggest');
  hintTimer=setTimeout(endHint,2400);
 },1100);
}
let selected=false,closing=false;
function fade(node,opening,ms=240){
 node.getAnimations().forEach(a=>a.cancel());
 if(reduced.matches){node.style.opacity=opening?1:0;return Promise.resolve()}
 const a={opacity:0},b={opacity:1};
 return move(node,opening?[a,b]:[b,a],ms);
}
// The nameplate is separate from the model. Turning a page never detaches
// its controls or moves focus, even when the requested scene is still loading.
const faces=[...bar.querySelectorAll('.desk-face')];
const heading=bar.querySelector('h3');
let holder,holderLoad,hinge=0,hingeFrame=0,desired=0,turning=false;
function prepareHolder(){
 if(!holderLoad){
  holderLoad=import('./holder.js?rev=117').then(({buildHolder})=>{
   holder=buildHolder(bar);
   drawHolder(hinge);
  }).catch(()=>{}); // The DOM nameplate also works without WebGL.
 }
}
function drawHolder(value){
 hinge=value;
 const amount=v=>Math.min(1,Math.max(0,v));
 const phases=[amount(value*1.09),amount((value-.09)*1.1)];
 faces.forEach((face,i)=>{
  const progress=phases[i];
  face.style.setProperty('--tilt',(1.55-1.38*progress)+'rad');
  face.style.setProperty('--rise',Math.min(1,progress*4));
  face.style.opacity=amount((progress-.42)*2.3);
 });
 bar.style.setProperty('--shadow',value);
 holder?.render(...phases);
}
function foldHolder(open){
 cancelAnimationFrame(hingeFrame);
 const from=hinge,to=Number(open);
 bar.hidden=false;
 bar.inert=!open;
 project();
 holder?.layout();
 const start=performance.now();
 function step(now){
  const t=reduced.matches?1:Math.min(1,Math.max(0,(now-start)/(open?660:380)));
  const eased=t*t*(3-2*t);
  drawHolder(from+(to-from)*eased);
  if(t<1)hingeFrame=requestAnimationFrame(step);
  else if(!open)bar.hidden=true;
 }
 step(start);
}
function caption(id){
 heading.getAnimations().forEach(a=>a.cancel());
 heading.textContent=projects[id][0];
 if(!reduced.matches&&!bar.hidden)heading.animate([
  {opacity:0,translate:'0 .14em'},{opacity:1,translate:'0 0'}
 ],{duration:220,easing:'ease-out'});
}
async function openPlace(id){
 if(selected||closing)return;
 selected=true;
 current=desired=id;
 gallery.focus({preventScroll:true});
 prepareHolder();
 preloadGround(id);
 prepareModel(id);
 const ticket=revision;
 board.dataset.visited='';
 board.inert=true;
 await fade(board,false,195);
 if(ticket!==revision||gallery.hidden||closing)return;
 board.hidden=true;
 slide.hidden=false;
 caption(id);
 project();
 await kindle();
 if(!selected||closing||gallery.hidden||shown!==id)return;
 if(document.activeElement===gallery)back.focus({preventScroll:true});
}
async function retract(){
 paperRun++;
 const id=shown;
 resetSequence();
 const token=revision;
 if(id!==null&&!reduced.matches){
  view.style.opacity=1;
  const scene=scenes.get(id);
  if(scene){
   scene.canvas.animate([{filter:'blur(0px)'},{filter:'blur(clamp(.5px,.072vw,1.35px))'}],510);
   scene.play(true,false);
   await new Promise(done=>setTimeout(done,550));
   if(token===revision)scene.stop();
  }else{
   await move(view,[{opacity:1,clipPath:'inset(0)'},{opacity:0,clipPath:'inset(82% 0 18% 0)'}],310);
  }
 }
 if(token===revision){
  view.style.opacity=0;
  if(Number(baseSheet.dataset.cover)>0)await revealPaper(current,false);
 }
 return token===revision;
}
async function browse(delta){
 if(!selected||closing||bar.hidden)return;
 desired=(desired+delta+projects.length)%projects.length;
 caption(desired);
 preloadGround(desired);
 prepareModel(desired);
 // Coalesce repeated clicks during the return animation into one destination.
 if(turning)return;
 turning=true;
 if(!await retract()||closing)return;
 turning=false;
 current=desired;
 kindle();
}
async function closePlace(){
 if(!selected||closing)return;
 closing=true;
 gallery.focus({preventScroll:true});
 if(!bar.hidden)foldHolder(false);
 if(!await retract())return;
 selected=closing=turning=false;
 slide.hidden=true;
 board.hidden=false;board.inert=false;
 project();
 fade(board,true,280);
 pins[desired].focus({preventScroll:true});
}
back.onclick=()=>closePlace();
el('.map-prev').onclick=()=>browse(-1);
el('.map-next').onclick=()=>browse(1);
gallery.addEventListener('keydown',event=>{
 if(selected&&!bar.hidden&&['ArrowLeft','ArrowRight'].includes(event.key)){
  event.preventDefault();browse(event.key==='ArrowLeft'?1:-1);
 }
 if(event.key==='Escape'&&selected){event.preventDefault();event.stopPropagation();closePlace()}
});
function revealSlide(t){
 // Anchor the pins to a real frame even if the network or decoder stalls.
 const filmedDesk=film.classList.contains('ready') && player.time>=8.35;
 const fallback=reduced.matches || !filmedDesk;
 const useStill=t>=9.94 || (t>=8.45 && (selected||fallback)) || (t>=6 && !film.classList.contains('ready'));
 deskStill.hidden=!(useStill && deskStill.naturalWidth);
 const deskVisible=!deskStill.hidden || filmedDesk;
 const amount=Math.max(0,Math.min(1,(t-8.45)/1.23));
 const wasHidden=gallery.hidden;
 const shift=Math.max(0,Math.min(1,(t-5)/2.65));
 art.style.setProperty('--desk-zoom',shift*Math.min(98,Math.max(0,innerHeight/innerWidth*120-100))+'vw');

 gallery.hidden=amount===0 || !deskVisible;
 gallery.inert=amount<.65;
 gallery.style.opacity=reduced.matches?Number(amount>=.65):amount;
 if(gallery.hidden&&!wasHidden){
  paperRun++;
  board.inert=false;
  board.getAnimations().forEach(a=>a.cancel());
  board.style.opacity=1;
  resetSequence();
  selected=closing=turning=false;
  cancelAnimationFrame(hingeFrame);
  hinge=0;
  slide.hidden=bar.hidden=true;
  board.hidden=false;
 }
 if(!gallery.hidden){
  project();
  hintWhenIdle();
  if(wasHidden&&!navigator.connection?.saveData)prepareHolder();
 }
}
const layout=new ResizeObserver(project);
[gallery,slide,art].forEach(node=>layout.observe(node));
const scene=el('.mayors'), film=document.createElement('video');
film.className='rg-film';
film.muted=true;
film.playsInline=true;
film.preload='none';
film.setAttribute('aria-label','המחשה של המעבר מקבוצת ראשי העיר ללשכה');
shot.after(film);
const detail=new Image();
detail.className="rg-detail-frame";
detail.alt="";
detail.decoding="async";
film.after(detail);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const intro=opening(root);
const deskStill=new Image();
deskStill.alt='';
deskStill.className='desk-still';
deskStill.hidden=true;
deskStill.decoding='async';
el('.rg-card').append(deskStill);
const player=createScrollVideo(film,schedule,new AbortController().signal);
const direct=new URLSearchParams(location.search).has('projects');
let frame=0,primed=false;
function schedule(){
 if(!frame)frame=requestAnimationFrame(sync);
}
function prime(){
 if(primed)return;
 primed=true;
 shot.loading='eager';
 deskStill.fetchPriority='high';
 deskStill.addEventListener('load',schedule);
 deskStill.src=path('desk-final.webp');
 detail.fetchPriority='low';
 detail.src=path('portrait69.webp');
}
function requestFilm(){
 if(film.hasAttribute('src')||reduced.matches||document.hidden)return;
 // A same-origin URL lets Safari and Chromium request individual byte
 // ranges. No full-file fetch, object URL or local-only CSP exception.
 film.preload='auto';
 film.src=filmSource(path('take01.mp4'));
}
new IntersectionObserver(([entry],observer)=>{
 if(!entry.isIntersecting)return;
 observer.disconnect();
 prime();
 if(!direct)requestFilm();
},{rootMargin:navigator.connection?.saveData?'300px 0px':'2600px 0px'}).observe(root);

function sync(){
 frame=0;
 const bounds=root.getBoundingClientRect();
 const distance=Math.max(1,bounds.height-scene.offsetHeight);
 const progress=Math.min(15,Math.max(0,-bounds.top/distance*15));
 const time=Math.min(10,Math.max(0,progress-4));
 const visible=bounds.bottom>0 && bounds.top<innerHeight;
 if(visible){
  prime();
  if(!reduced.matches && time<9.94){
   requestFilm();
   player.seek(time,.018);
  }else player.suspend();
 }else player.suspend();
 intro(reduced.matches?(time===0?.65:1):Math.min(1,progress/4));
 revealSlide(time);
}
addEventListener('scroll',schedule,{passive:true});
addEventListener('resize',schedule);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)player.suspend();
 else schedule();
});
addEventListener('pageshow',event=>{
 if(event.persisted)player.resume();
 schedule();
});
reduced.addEventListener('change',()=>{
 if(reduced.matches)endHint();
 sync();
 if(!gallery.hidden&&selected&&!closing&&shown!==null){
  const scene=scenes.get(current);
  if(scene){scene.stop();scene.play(false,reduced.matches);scene.setVisible(inFrame)}
 }
});
sync();

if(direct){
 prime();
 const jump=()=>requestAnimationFrame(()=>scrollTo({top:scrollY+root.getBoundingClientRect().top+(root.offsetHeight-scene.offsetHeight)*14.2/15,behavior:'instant'}));
 // Jump when modules have installed the sticky sections, without
 // waiting for unrelated images and videos to finish downloading.
 if(document.readyState==='complete')jump();
 else addEventListener('DOMContentLoaded',jump,{once:true});
}
