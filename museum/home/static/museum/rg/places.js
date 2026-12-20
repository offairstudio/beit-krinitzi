import {attachJets} from './fountain.js?rev=113';
import {pondReflection} from './water.js?rev=113';
import {plant} from './trees.js?rev=113';
import {detail,soften,contact,photosReady} from './finish.js?rev=113';
import * as T from '../vendor/three/three.js';
import {getRenderer,player} from './stage.js?rev=113';

// Small-scale architectural studies using the city press references.
// Origins are on the base, so each assembly grows from its point of contact.
export async function place(id){
 const renderer=getRenderer(),scene=new T.Scene();
 // Scale about the desk origin, keeping the shadow and wall registered.
 const scale=id===8?.90:1;
 const camera=new T.OrthographicCamera(-15.5/scale,15.5/scale,13.8/scale,-5.18/scale,.1,140);
 const sun=new T.DirectionalLight(0xffebca,2.25);
 sun.position.set(-15,29,13);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:66});
 sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00035;sun.shadow.normalBias=.011;
 scene.add(sun,new T.HemisphereLight(0xfffaff,0xc1ae93,1.74));
 const root=new T.Group();scene.add(root);
 const tilt={2:-.23,3:.014,4:.18,6:-.19,7:.19,8:-.11};
 const growth=[],jets=[],palette=new Map();
 let reflect;
 const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,48),ball=new T.IcosahedronGeometry(1,1);
 let seed=29*id;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 function material(c){
  if(c.isMaterial)return c;
  if(!palette.has(c))palette.set(c,new T.MeshStandardMaterial({color:c,roughness:.78,side:T.DoubleSide}));
  return palette.get(c);
 }
 function mesh(g,geo,c,x,y,z){
  const m=new T.Mesh(geo,material(c));m.position.set(x,y,z);g.add(m);
  m.castShadow=m.receiveShadow=true;return m;
 }
 function group(parent,x,y,z,delay,time=.72){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);
  if(delay!=null)growth.push({g,delay,time});
  return g;
 }
 function box(g,x,y,z,w,h,d,c){
  const m=mesh(g,cube,c,x,y+h/2,z);m.scale.set(w,h,d);return m;
 }
 function disk(g,x,y,z,r,h,c,depth=r){
  const m=mesh(g,cylinder,c,x,y+h/2,z);m.scale.set(r,h,depth);return m;
 }
 function oval(g,x,y,z,w,h,d,c){
  const m=mesh(g,ball,c,x,y,z);m.scale.set(w,h,d);return m;
 }
 function curve(g,points,r,c){
  const p=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));
  return mesh(g,new T.TubeGeometry(p,24,r,6,false),c,0,0,0);
 }
 const rock=0xb9a689,cream=0xf0e5cc,grass=new T.MeshStandardMaterial({map:detail(5,.81,.49,.17,.21),color:0xc9bf97,roughness:1}),bark=0x674430,iron=0x303b39;
 const pool=new T.MeshStandardMaterial({color:0x387b80,roughness:.17,metalness:.24});
 const shadow=mesh(scene,new T.PlaneGeometry(25,14),new T.ShadowMaterial({opacity:.25}),0,0,0);
 shadow.rotation.x=-Math.PI/2;shadow.castShadow=false;
 let treeIndex=0;
 function tree(x,z,h,delay,y=.2){
  const g=group(root,x,y,z,delay);
  const i=treeIndex++;
  const kind=id===6?[0,2,1,3][i]:id===7?[0,1,0,2,3][i]:[2,1,3,0][i%4];
  plant(g,h*.94,109+id*91+i*37,kind,false,id===3);
 }
 function archBridge(x,z,w,y,delay){
  const g=group(root,x,y,z,delay);
  for(let j=0;j<20;j++){
   const a=(j+.5)/20;
   box(g,(a-.5)*w,.48*Math.sin(a*Math.PI),0,w/19,.13,1.16,bark).rotation.z=.48*Math.PI/w*Math.cos(a*Math.PI);
  }
  for(const side of [-.56,.56]){
   const pts=[];
   for(let j=0;j<=10;j++){
    const a=j/10,b=.48*Math.sin(a*Math.PI);
    pts.push([(a-.5)*w,b+.91,side]);
    disk(g,(a-.5)*w,b,side,.036,.91,iron);
   }
   curve(g,pts,.055,iron);
  }
 }
 function flowerRing(g,x,y,z,r,color){
  for(let n=0;n<44;n++){
   const a=n*Math.PI/22;
   oval(g,x+Math.sin(a)*r,y,z+Math.cos(a)*r,.23,.15,.21,color);
  }
 }
 // Small architectural details are built at the display scale of the maquette.
 function label(g,x,y,z,w,h,lines,color='#f9e8ae',bg=null){
  const c=document.createElement('canvas');c.width=768;c.height=384;
  const ctx=c.getContext('2d');ctx.direction='rtl';ctx.textAlign='center';ctx.textBaseline='middle';
  if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,768,384)}
  ctx.fillStyle=color;ctx.font='bold '+Math.round(320/lines.length)+'px Arial';
  lines.forEach((s,k)=>ctx.fillText(s,384,384*(k+.5)/lines.length,716));
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}),x,y,z);
 }
 function grain(color,amount=28,repeat=2){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),pix=ctx.createImageData(128,128);
  for(let i=0;i<pix.data.length;i+=4){
   const v=255-rand()*amount;
   pix.data.set([v,v,v,255],i);
  }
  ctx.putImageData(pix,0,0);
  const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(repeat,repeat);
  return new T.MeshStandardMaterial({map,color,roughness:.94,bumpMap:map,bumpScale:.032});
 }
 const plaster=grain(0xfff3de,22),pale=grain(0xdad1bb,39),glazing=0x40555e;
 function windowBay(g,x,y,z,w,h,rail=false){
  box(g,x,y,z,w+.12,h+.12,.11,0xa5967f);
  box(g,x,y+.055,z+.058,w,h,.04,glazing);
  box(g,x,y+h*.55,z+.082,w,.34*h,.04,0x647880);
  box(g,x,y,z+.13,w+.25,.078,.29,cream);
  box(g,x,y,z+.12,.042,h,.04,cream);
  if(!rail)return;
  box(g,x,y-.1,z+.36,w+.5,.13,.76,cream);
  box(g,x,y+.48,z+.7,w+.5,.054,.055,iron);
  for(let i=-4;i<=4;i++)box(g,x+i*(w+.42)/8,y,z+.7,.029,.51,.025,iron);
 }
 function chair(g,x,z,angle=0){
  const seat=group(g,x,0,z);seat.rotation.y=angle;
  for(let n=0;n<4;n++)box(seat,0,.43,n*.16-.22,.68,.055,.14,bark);
  for(const a of [-1,1]){
   box(seat,.27*a,.02,0,.045,.55,.046,iron).rotation.x=.7;
   box(seat,.27*a,.02,0,.045,.55,.046,iron).rotation.x=-.7;
   box(seat,.27*a,.43,-.27,.04,.6,.04,iron);
  }
  for(let n=0;n<3;n++)box(seat,0,.68+.12*n,-.27,.68,.1,.06,bark);
 }
 // citypress-6: national flag, white municipal wordmark, blue civic crest.
 // The fabric falls from the hoist. Its texture deforms with the mesh.
 async function flagsForHall(){
  const files=['house-model/textures/israel-flag.webp','city-footer.webp','house-model/textures/ramat-gan-flag.webp'];
  return Promise.all(files.map(async (file,i)=>{
   const texture=await new T.TextureLoader().loadAsync(new URL('../art/'+file,import.meta.url).href);
   texture.colorSpace=T.SRGBColorSpace;
   texture.anisotropy=4;
   if(i===1){
    // Print the existing horizontal lockup down a white vertical banner.
    const sheet=document.createElement('canvas');sheet.width=384;sheet.height=768;
    const ctx=sheet.getContext('2d');
    ctx.fillStyle='#fffef8';ctx.fillRect(0,0,384,768);
    ctx.translate(192,384);ctx.rotate(-Math.PI/2);
    ctx.drawImage(texture.image,-309,-81,618,162);
    texture.image=sheet;texture.needsUpdate=true;
   }
   return texture;
  }));
 }
 function banner(parent,x,height,index,map){
  const pole=group(parent,x,0,0,1.03+index*.075,.54);
  const silver=new T.MeshStandardMaterial({color:0xdad6cd,roughness:.33,metalness:.23});
  disk(pole,0,0,0,.036,height,silver);
  disk(pole,0,0,0,.088,.22,iron);
  oval(pole,0,height,0,.098,.098,.098,silver);
  const cloth=new T.PlaneGeometry(1,1,24,32);
  const {position,uv}=cloth.attributes;
  for(let i=0;i<position.count;i++){
   const u=uv.getX(i),v=1-uv.getY(i);
   const curl=Math.sin(8*u+v*1.7+index*.8);
   const fall=.29*u*u+.068*u*curl;
   position.setXYZ(i,-.03-u*(.66+.33*v+.087*curl),height-.14-v*2.13-fall,
     u*.22+(.13*curl+.039*Math.sin(17*u+v*4))*Math.sqrt(u));
   if(index===0)uv.setXY(i,v,u);
   if(index===1)uv.setXY(i,1-u,1-v);
   if(index===2)uv.setXY(i,.5+(.5-u)*.55,1-v);
  }
  cloth.computeVertexNormals();
  mesh(pole,cloth,new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.97}),0,0,0);
 }
 // Curved, ribbed blades growing from the dense stems of the bird of paradise.
 function broadLeaves(g,x,z,height){
  const plant=group(g,x,0,z);
  const colors=[0x426128,0x385322,0x678433,0x314924,0x2f5224];
  for(let n=0;n<24;n++){
   const a=2.39996*n,s=Math.sin(a),c=Math.cos(a);
   const r=.21+rand()*.87,h=height*(.28+.53*(1-r*.53)+rand()*.22);
   curve(plant,[[0,0,0],[s*r*.3,h*.57,c*r*.3],[s*r,h,c*r]],.03,0x697b35);
   const blade=new T.PlaneGeometry(1,1,4,12);
   const {position,uv}=blade.attributes;
   const len=1.25+rand()*.97,bend=.35+rand()*.75;
   for(let i=0;i<position.count;i++){
    const t=uv.getY(i),w=uv.getX(i)-.5;
    const breadth=Math.pow(Math.sin(Math.PI*t),.55)*.59;
    const reach=r+len*t*(.33+bend*.52);
    position.setXYZ(i,s*reach+w*c*breadth,h+len*(t-.76*bend*t*t)+Math.abs(w)*breadth*.45,c*reach-w*s*breadth);
   }
   blade.computeVertexNormals();mesh(plant,blade,colors[n%5],0,0,0);
  }
 }
 function streetlight(g,x,z,h){
  disk(g,x,0,z,.06,h,iron);disk(g,x,0,z,.12,.38,iron);
  box(g,x+.19,h,z,.53,.066,.08,iron);
  disk(g,x+.39,h-.1,z,.19,.12,iron);
  disk(g,x+.39,h-.14,z,.15,.043,cream);
 }
 if(id===2){
  // citypress-8 and 15: paved square, Ordea's rounded corner and lily pool.
  root.position.y=-.19;shadow.position.y=-.2;
  contact(root,0,.204,0,21,12,.32);
  contact(root,4.85,.218,-.1,8.9,6.4,.6);
  const block=group(root,5.43,.2,-.67,.2,1);
  block.rotation.y=-.51;
  // Extrude a single D-ended footprint for the projecting horizontal bands.
  function band(y,h,r,c){
   const outline=new T.Shape();
   outline.moveTo(-r,4.34);outline.lineTo(-r,0);
   outline.absarc(0,0,r,Math.PI,Math.PI*2,false);
   outline.lineTo(r,4.34);outline.closePath();
   const geo=new T.ExtrudeGeometry(outline,{depth:h,bevelEnabled:false,curveSegments:32});
   mesh(block,geo,c,0,y,0).rotation.x=-Math.PI/2;
  }
  band(0,1.4,1.72,glazing);band(1.38,.18,2.34,cream);
  band(1.56,4.92,2.08,plaster);
  for(const y of [2.42,4.69]){
   const arc=(radius,h,dy,c)=>mesh(block,new T.CylinderGeometry(radius,radius,h,44,1,true,-1.36,3.15),c,0,y+dy,0);
   arc(2.098,.62,0,glazing);arc(2.17,.09,-.33,cream);arc(2.24,.12,.36,pale);
   for(let n=-6;n<=8;n++)box(block,2.12*Math.sin(n*.21),y-.32,2.12*Math.cos(n*.21),.045,.64,.05,cream);
   box(block,2.10,y-.3,-1.64,.06,.58,3.34,glazing);
  }
  band(6.47,.11,2.15,pale);band(6.58,.09,2.01,0xa69782);
  box(block,-.6,6.67,-2.85,1.8,.52,1.67,cream);
  for(let i=-5;i<=5;i++){
   const angle=i*.255;
   box(block,1.73*Math.sin(angle),.04,1.73*Math.cos(angle),.045,1.28,.05,0xcdbfa9);
  }
  // Join only at the flat side of the cinema, clear of its curved glazing.
  const wing=group(block,-2.09-.715*.77,0,-2.54);
  wing.scale.x=.77;
  box(wing,-1,0,0,3.43,6.45,2.49,plaster);
  box(wing,-1,0,1.29,3.25,1.3,.1,glazing);
  for(let i=0;i<4;i++)box(wing,-2.45+i*.83,0,1.38,.09,1.4,.1,cream);
  box(wing,-1,1.38,1.63,3.42,.18,.88,cream);
  for(const [r,z,c] of [[.66,1.3,pale],[.54,1.38,glazing]]){
   const eye=disk(wing,-1.76,3.32,z,r,.11,c);eye.rotation.x=Math.PI/2;
  }
  box(wing,-1.76,2.86,1.45,.045,1.03,.045,cream);
  for(let k=0;k<3;k++)windowBay(wing,-2.24+.78*k,5.37,1.28,.46,.34);
  for(let n=0;n<4;n++)box(wing,-1,.045*n,2.2-n*.19,3,.059,.25,pale);
  const island=group(root,-2.45,.2,-2.76,.25);
  disk(island,0,0,0,3.35,.15,cream,1.74);disk(island,0,.14,0,3.24,.06,grass,1.62);
  tree(-6.8,-.92,6.95,.35);tree(-3.3,-2.7,6.38,.63);tree(.13,-3,5.62,.84);
  const basin=group(root,-1.67,.22,1.52,.71);
  disk(basin,0,0,0,2.64,.42,0xaaa396);const basinWater=disk(basin,0,.42,0,2.43,.035,new T.MeshStandardMaterial({color:0x33432a,roughness:.24}));
  basinWater.castShadow=false;
  reflect=pondReflection(basinWater,0xabb6ae,.32);
  const rim=mesh(basin,new T.TorusGeometry(2.53,.092,8,84),pale,0,.427,0);
  rim.rotation.x=Math.PI/2;
  contact(basin,0,.01,0,7.4,7.4,.48);
  for(let n=0;n<42;n++){
   const a=n*2.4,r=.59+rand()*1.62;
   const px=Math.cos(a)*r,pz=Math.sin(a)*r;
   oval(basin,px,.47,pz,.10+rand()*.11,.024,.14,n%3?0x819044:0xb8b260);
   if(n%7===0)oval(basin,px,.517,pz,.083,.046,.081,0xede2c4);
  }
  for(let n=0;n<9;n++){
   const a=n*.698;
   curve(basin,[[0,.47,0],[Math.cos(a)*.16,.93,Math.sin(a)*.16],[Math.cos(a)*.54,.48,Math.sin(a)*.54]],.023,0xbbd8db);
  }
  const fittings=group(root,0,.2,0,1.21);
  for(let i=0;i<3;i++)chair(fittings,-6.43+i*.78,1.92,-.42);
  chair(fittings,1.56,1.74,.9);chair(fittings,1.9,2.64,.84);
  streetlight(fittings,-4.73,-.81,3.92);
  box(fittings,5.51,0,2.39,1.3,.16,1.34,0xbc9572);
  tree(5.5,2.38,3.62,1.41);
  disk(fittings,3.37,0,3.41,.04,2.84,iron);
  mesh(fittings,new T.ConeGeometry(.34,2.12,10),cream,3.37,1.8,3.41);
  root.rotation.y=.11;
 }
 if(id===3){
  for(const [x,z,h] of [[-7,-1.84,7.2],[-5.78,-3.74,8.5],[-2.98,-4.14,7.15],[3.25,-3.95,7.43],[5.63,-3.72,8.48],[7.46,-1.47,6.87]]){
   tree(x,z,h,.16+rand()*.39,.05);
  }
  for(const dir of [-1,1]){
   const curb=group(root,dir*5.54,0,-3.62,.12);
   box(curb,0,0,0,4.35,.31,1.82,rock);
   box(curb,0,.31,0,4.42,.11,1.91,cream);
   box(curb,0,.42,0,4.22,.042,1.69,grass);
   contact(curb,0,.005,0,6.7,3.45,.54);
   const lamp=new T.PointLight(0xfb2589,28,8);
   lamp.position.set(dir*3.8,1.04,-1.52);scene.add(lamp);
  }
  streetlight(root,-7.92,-1.18,5.12);
  streetlight(root,7.74,-1.21,5.12);
  sun.intensity=1.04;
  scene.children.find(c=>c.isHemisphereLight).intensity=.79;
  jets.push(attachJets(root,true));
 }
 if(id===4){
  // Bialik Street. The forecourt is compressed to show the entrance
  // and planted clock together from the fixed desk camera.
  const flagsMaps=await flagsForHall();
  const plaqueTex=await new T.TextureLoader().loadAsync(new URL('citypress-9.webp',import.meta.url).href);
  plaqueTex.colorSpace=T.SRGBColorSpace;plaqueTex.anisotropy=4;
  root.position.y=-.17;shadow.position.y=-.18;
  contact(root,-.35,.205,.4,21,11,.58);
  const hall=group(root,-3.91,.19,-1.24,.08,1.08);
  hall.rotation.y=-.46;
  // Inverse transform of the right-hand wall at local x = 1.97.
  // Both the garden and the rear wing are cut on this same line.
  const joinAt=z=>hall.position.x+(1.97+Math.sin(hall.rotation.y)*(z-hall.position.z))/Math.cos(hall.rotation.y);
  function course(parent,y,height,back,front,right,finish,clearance=.028){
   const left=z=>joinAt(z+parent.position.z)-parent.position.x+clearance;
   const plan=new T.Shape([new T.Vector2(left(back),-back),new T.Vector2(right,-back),
    new T.Vector2(right,-front),new T.Vector2(left(front),-front)]);
   const geo=new T.ExtrudeGeometry(plan,{depth:height,bevelEnabled:false});
   mesh(parent,geo,finish,0,y,0).rotation.x=-Math.PI/2;
  }
  const lintel=grain(0xdbcbb1,38),bronze=0x56463a;
  box(hall,0,0,-1.1925,3.94,9.65,7.175,plaster);
  // Recessed porch with a roof, shaft, reveal and a stepped parapet.
  for(const side of [-1,1]){
   box(hall,side*1.83,0,2.935,.28,5.3,1.09,plaster);
   box(hall,side*1.84,0,2.92,.31,.45,1.19,lintel);
  }
  box(hall,0,5.25,2.93,3.94,4.4,1.09,plaster);
  box(hall,0,3.12,2.97,3.94,.22,1.22,lintel);
  box(hall,0,3.31,3.41,3.9,.81,.15,plaster);
  box(hall,0,4.14,2.42,3.38,1.1,.06,0x695a45);
  box(hall,0,5.19,2.91,3.41,.074,1.08,0x987d5c);
  box(hall,0,4.12,3.41,3.96,.06,.19,lintel);
  box(hall,0,9.65,-.65,4.12,.11,8.42,0x91765c);
  box(hall,0,9.76,-.65,4.04,.09,8.34,cream);
  box(hall,0,9.85,-.65,3.76,.02,8.12,0xc6b69e);
  const side=group(hall,1.98,0,0);side.rotation.y=Math.PI/2;
  for(let i=0;i<3;i++)disk(side,-2.35+i*.34,3.84,.045,.078,.064,bronze).rotation.x=Math.PI/2;
  for(const x of [-1.98,-.28]){
   windowBay(side,x,7.64,0,1.06,.58);
   windowBay(side,x,5.53,0,.92,.84);
  }
  disk(hall,2.035,0,-1.46,.048,9.61,0x907e66);
  box(hall,0,.55,2.43,2.85,2.45,.065,0x343a36);
  for(let i=0;i<4;i++){
   box(hall,-1.035+i*.69,2.54,2.47,.62,.36,.028,0x6d5b43);
   box(hall,-1.035+i*.69,.62,2.47,.62,1.83,.028,i%2?0x39433d:0x46524c);
  }
  for(let n=0;n<5;n++)box(hall,-1.38+n*.69,.52,2.51,.054,2.55,.08,bronze);
  for(const y of [.54,2.52,2.98])box(hall,0,y,2.51,2.83,.056,.09,bronze);
  for(const x of [-.14,.14])disk(hall,x,1.27,2.59,.024,.48,0xbba577);
  for(const x of [-.9,.9])disk(hall,x,3.098,2.94,.12,.03,new T.MeshBasicMaterial({color:0xffdfa1}));
  box(hall,0,0,2.91,3.48,.64,1.02,pale);
  for(let i=0;i<6;i++){
   box(hall,0,0,4.86-i*.25,3.47,.105*(i+1),.26,lintel);
   box(hall,0,.105*(i+1),4.86-i*.25,3.5,.025,.28,cream);
  }
  for(const x of [-1.63,1.63]){
   for(let i=0;i<=3;i++)disk(hall,x,.11+i*.18,4.87-i*.5,.035,.93,iron);
   curve(hall,[[x,1.04,4.87],[x,1.58,3.37],[x,1.58,2.6]],.044,iron);
   curve(hall,[[x,.58,4.87],[x,1.12,3.37],[x,1.12,2.6]],.025,iron);
  }
  contact(root,-5.17,.2,2.7,6.6,6.3,.56);
  const rear=group(root,2.06,.19,-3.09,.38,1);
  course(rear,0,7.76,-1.28,1.28,3.65,plaster);
  course(rear,7.76,.10,-1.34,1.36,3.73,0x977859);
  course(rear,7.86,.12,-1.32,1.34,3.68,cream);
  course(rear,7.98,.014,-1.22,1.24,3.57,0xc6b69e,.13);
  box(rear,3.59,0,1.31,.086,7.74,.086,cream);
  // The recess forms a shadow seam at the inside corner.
  const seam=joinAt(-1.81)-rear.position.x;
  box(rear,seam+.063,0,1.29,.061,7.74,.044,0x8f7e63);
  for(const x of [-2.13,.18,2.46]){
   windowBay(rear,x,6.6,1.3,1.06,.47);
   for(let n=0;n<3;n++){
    windowBay(rear,x,.56+n*1.85,1.3,1.12,1.22,true);
    if(n>0&&x>.1){
     box(rear,x,.75+n*1.85,1.85,.93,.17,.19,0x965437);
     for(let k=-4;k<=4;k++)oval(rear,x+k*.1,.94+n*1.85,1.85,.096,.118,.085,k%3?0x416329:0xbc391f);
    }
   }
  }
  const garden=group(root,1.84,.2,1.12,.59);
  // Leave a clear sidewalk alongside the entrance and beneath the balconies.
  course(garden,0,.61,-1.52,2.57,4.52,cream,1.03);
  course(garden,.61,.088,-1.55,2.62,4.57,0x725541,.99);
  course(garden,.698,.07,-1.5,2.54,4.49,grass,1.065);
  const planting=group(garden,0,.76,0,.87);
  broadLeaves(planting,-1.45,.62,5.24);broadLeaves(planting,-2.39,1.12,3.91);broadLeaves(planting,-.83,-.62,4.23);
  tree(7.70,-.62,7.36,.59);tree(-7.69,-1.94,6.41,.86);
  for(let i=0;i<5;i++){
   const shrub=group(garden,-3.06+i*.61,.76,.31+rand()*.56,.91+i*.04);
   plant(shrub,1.28+rand()*.83,503+i*17,2);
  }
  const flags=group(root,-2.81,.21,3.95);
  for(let n=0;n<3;n++)banner(flags,n*1.075,7.58+n*.071,n,flagsMaps[n]);
  const clock=group(garden,1.48,1.08,.31,1.09);
  const face=group(clock,0,0,0);face.rotation.x=.17;face.scale.setScalar(.913);
  disk(face,0,-.36,0,2.13,.58,0x526128);
  disk(face,0,.22,0,2.14,.07,0xd7c3a1);
  disk(face,0,.29,0,2.04,.055,0x49512b);
  // Instancing preserves relief and individual petal shadows in one draw.
  const blooms=new T.InstancedMesh(ball,new T.MeshStandardMaterial({roughness:.94}),1900);
  const pose=new T.Object3D(),tint=new T.Color();
  let count=0;
  function flower(x,y,z,r,red){
   pose.position.set(x,y,z);pose.scale.set(r,r*(.73+rand()*.4),r);pose.updateMatrix();
   blooms.setMatrixAt(count,pose.matrix);
   blooms.setColorAt(count++,tint.set(red?0xb82118:0xfff5df).multiplyScalar(.61+rand()*.55));
  }
  for(let k=0;k<1450;k++){
   const a=k*2.399963,r=2.01*Math.sqrt(k/1450);
   flower(Math.sin(a)*r,.356+.063*rand(),Math.cos(a)*r,.066+.031*rand(),r>.88&&r<1.63);
  }
  blooms.count=count;blooms.castShadow=blooms.receiveShadow=true;face.add(blooms);
  for(let k=0;k<12;k++){
   const a=k*Math.PI/6;
   box(face,Math.sin(a)*1.44,.51,Math.cos(a)*1.44,.066,.038,.19,cream).rotation.y=a;
  }
  disk(face,0,.54,0,.12,.16,bronze);
  box(face,-.45,.58,-.21,1.06,.093,.128,bronze).rotation.y=-.42;
  box(face,-.45,.63,-.21,1.06,.018,.074,cream).rotation.y=-.42;
  box(face,.58,.61,-.49,.139,.095,1.56,bronze).rotation.y=-.88;
  box(face,.58,.67,-.49,.079,.015,1.56,cream).rotation.y=-.88;
  disk(face,0,.68,0,.089,.06,0xe4bd72);
  // Curved border with red flowers at either end; batch the whole strip.
  const border=new T.InstancedMesh(ball,blooms.material,360);
  for(let k=0;k<360;k++){
   const u=k/359;
   pose.position.set(-4.38+u*8.45,.14+rand()*.096,1.85+.38*Math.sin(u*Math.PI)+rand()*.24);
   pose.scale.set(.084,.087,.09);pose.updateMatrix();border.setMatrixAt(k,pose.matrix);
   border.setColorAt(k,tint.set(u<.13||u>.87?0xab2117:0xfff7df).multiplyScalar(.7+rand()*.4));
  }
  border.castShadow=border.receiveShadow=true;planting.add(border);
  const entry=group(root,0,.18,0,1.25);
  // Bialik sidewalk furniture in front of the planted bed (citypress-6).
  const cafe=group(entry,1.46,0,4.47);
  cafe.scale.setScalar(.80);
  chair(cafe,-1.08,0,-.38);chair(cafe,1.02,.04,.46);
  box(cafe,0,.79,0,1.07,.067,.75,bark);
  for(const x of [-.39,.39])for(const side of [-1,1])box(cafe,x,.02,0,.039,.91,.042,iron).rotation.x=side*.56;
  contact(entry,1.37,.025,4.1,4.6,1.75,.43);
  box(entry,7.03,0,3.99,2.58,2.41,.57,cream);
  box(entry,7.03,2.41,3.99,2.71,.12,.68,bark);
  const plaqueGeo=new T.PlaneGeometry(2.29,1.56);
  const signUV=plaqueGeo.attributes.uv;
  signUV.setXY(0,345/540,1-145/359);signUV.setXY(1,534/540,1-119/359);
  signUV.setXY(2,354/540,1-277/359);signUV.setXY(3,538/540,1-285/359);
  mesh(entry,plaqueGeo,new T.MeshBasicMaterial({map:plaqueTex}),7.03,1.42,4.29);



 }
 if(id===6||id===7){
  const shaul=id===6;
  const rim=new T.MeshStandardMaterial({map:detail(16,.14,.87,.54,.125),color:shaul?0xfff5df:0xe8d7ad});
  root.position.y=-.17; shadow.position.y=-.18;
  contact(root,0,.19,0,17,10,.48);
  const pond=group(root,0,.2,0,.28,.86);
  const edge=shaul?[[-6,2],[-5,.59],[-2.1,.22],[-1.23,-1.23],[-1.49,-3.7],[1.39,-3.6],[1.16,-1.03],[2.96,.17],[5.37,1.4],[5,3.14],[2.33,4.12],[-1.61,3.27],[-5,3.45]]:[[-6.8,-.76],[-5.4,-1.76],[-2.73,-1.58],[3.52,-.64],[6.24,.63],[6.54,2.56],[3.35,3.94],[-1.16,4.06],[-5.32,2.8],[-6.75,1.13]];
  const shore=new T.CatmullRomCurve3(edge.map(([x,z])=>new T.Vector3(x,0,z)),true);
  const pts=shore.getSpacedPoints(85);
  const shape=new T.Shape(pts.map(p=>new T.Vector2(p.x,-p.z)));
  const lake=mesh(pond,new T.ShapeGeometry(shape),new T.MeshStandardMaterial({map:shaul?detail(16,.46,.71,.24,.12):null,color:shaul?0xfafaff:0x555c33,roughness:.18,side:T.DoubleSide}),0,.034,0);
  const shoreUV=lake.geometry.attributes.uv;
  for(let i=0;i<shoreUV.count;i++)shoreUV.setXY(i,.5+shoreUV.getX(i)/15,.5+shoreUV.getY(i)/9);
  lake.rotation.x=-Math.PI/2;lake.castShadow=false;
  reflect=pondReflection(lake,shaul?0x7a9bb2:0xa2b1b2,shaul?.46:.58);
  for(let i=0;i<85;i++){
   const p=pts[i],next=pts[i+1];
   const step=box(pond,p.x,shaul?.16:p.z<.62?.35:.085,p.z,shaul?.63+rand()*.31:.5,.11+rand()*.085,shaul?.79+rand()*.48:.75,rim);
   step.rotation.y=-Math.atan2(next.z-p.z,next.x-p.x)+(rand()-.5)*.45;
  }
  for(let i=0;i<55;i++){
   const x=(rand()-.5)*(shaul?7.45:10.12),z=shaul?1.6+rand()*.98:.94+rand()*1.42;
   oval(pond,x,.042,z,.07+rand()*.36,.007,.021,i%4?shaul?0x455e69:0x7c865e:0xbebea8);
  }
  const wallStone=grain(shaul?0xc4aa87:0xa9906c,53,3);
  const terraceStone=new T.MeshStandardMaterial({map:detail(17,.347,.324,.094,.045),color:0xffe9cd,roughness:.96});
  for(let i=0;i<85;i+=2){
   const p=pts[i],q=pts[i+2]||pts[0],z=(p.z+q.z)/2;
   if(z<.62||shaul){
    const block=box(pond,(p.x+q.x)/2,0,z,p.distanceTo(q)+.075,shaul?.21:.39,.73,wallStone);
    block.rotation.y=-Math.atan2(q.z-p.z,q.x-p.x);
   }
  }
  if(shaul){
   archBridge(0,-1.67,4.16,.51,.67);
   // Two stone landings set the spring line for the timber arch.
   for(const dir of [-1,1]){
    const bank=group(root,dir*2.14,.2,-1.67,.28,.57);
    box(bank,dir*.53,0,0,1.93,.31,1.65,wallStone);
    box(bank,dir*.53,.31,0,1.97,.065,1.7,rim);
    contact(bank,0,.012,0,3.22,2.51,.47);
   }
   for(let n=0;n<38;n++){
    const x=(n%2?3.46:-4.2)+rand()*.96,z=1.91+rand()*.9;
    oval(pond,x,.074,z,.16,.028,.12,0x537534);
    if(n%7===0)oval(pond,x,.13,z,.076,.05,.08,0xe7b5b6);
   }
   for(let j=0;j<4;j++)box(root,-4,.2,-1.8-j*.5,4,.14+j*.22,.55,cream);
   for(let j=0;j<9;j++)box(root,2.19+j*.63,.2,-2.87,.62,.71+rand()*.12,.42,rim);
   tree(6.13,-.51,8.37,.4);tree(4.65,-2.97,5.95,.7);tree(-6.6,.1,4.34,.9);tree(-3.2,-3.67,4.98,1.14);
   for(const x of [-5.84,-1.55,1.86,5.45]){
    const plantBed=group(root,x,.2,-4.36,.51+rand()*.64);
    plant(plantBed,1.56+rand()*1.45,364+Math.round(35*x),3);
   }
   for(let i=0;i<9;i++)box(root,2.18+i*.63,.97,-2.87,.64,.105,.54,pale);
   for(const x of [-6.68,6.18]){
    const z=x<0?.1:-.51;
    box(root,x,.22,z,1.61,.096,1.43,0x9a8462);
    for(const dir of [-1,1])curve(root,[[x+dir*.44,1.9,z],[x,2.06,z]],.027,iron);
   }
   for(const x of [-6.68,6.18])for(const side of [-1,1])disk(root,x+side*.44,.2,x<0?.1:-.51,.042,2.22,bark);
   for(let n=0;n<14;n++)disk(root,-5.63+n*.82,.23,-3.71,.03,1.19,iron);
   box(root,-.3,1.38,-3.71,10.73,.052,.053,iron);
   streetlight(root,-5.39,-.45,5.07);
  }else{
   for(let i=0;i<3;i++){
    const terrace=group(root,1.2,.2,-2.42-i*.87,.34+i*.19);
    for(let k=0;k<11;k++){
     const h=.69+i*.92+rand()*.10;
     for(let n=0;n<=i;n++){
      const width=1.11,dy=h/(i+1);
      box(terrace,k*width-5+(n%2)*.36,dy*n,0,1.096,dy-.016,1.02+rand()*.12,terraceStone);
     }
     if(k%2===0){
      const shrubs=group(terrace,k*1.11-5,h+.08,0);
      plant(shrubs,.74+rand()*.48,72+k+i*18,2);
     }
     box(terrace,k*1.11-5,h,0,1.11,.12,1,grass);
    }
   }
   const ramp=group(root,1,.58,-1.95,.84);
   box(ramp,1.18,1.09,0,6.35,.14,.81,pale).rotation.z=.35;
   for(let k=0;k<8;k++)disk(ramp,k*.83-1.73,k*.303,.42,.03,.96,iron);
   box(ramp,1.18,1.97,.42,6.35,.071,.078,iron).rotation.z=.35;
   const niche=group(root,6.03,1.02,-2.36,.78);
   for(let k=0;k<5;k++)for(let j=-1;j<=1;j++)
    box(niche,j*.842,k*.51,0,.834,.505,1.63+rand()*.06,terraceStone);
   box(niche,0,2.53,0,2.67,.15,1.91,rim);
   for(let i=-1;i<=1;i++){
    const shrub=group(niche,i*.76,2.61,0);plant(shrub,1.39+rand()*.65,41+i,2);
   }
   for(const side of [-1,1])for(let j=0;j<4;j++)box(niche,side*.732,j*.28,.928,.32,.263,.31,rim);
   box(niche,0,0,.86,1.14,1.21,.05,0x241c18);
   disk(niche,0,1.16,.89,.57,.048,0x241c18).rotation.x=Math.PI/2;
   for(let k=0;k<10;k++){
    const a=Math.PI*k/9;
    box(niche,.78*Math.cos(a),1.07+.78*Math.sin(a),.93,.22,.3,.2,rim).rotation.z=a;
   }
   for(let n=0;n<23;n++){
    const x=(n%2===0?-.98:3.78)+rand()*.86,z=3.06+rand()*.44;
    const reed=mesh(pond,new T.ConeGeometry(.062,.51+rand()*.72,5),n%3?0x65792a:0x9caa42,x,.41,z);
    reed.rotation.z=(rand()-.5)*.71;
   }
   for(let i=0;i<4;i++)tree(-6.31+i*2.92,-3.3,6.2+rand()*2,.52+i*.16);
   tree(-7.45,.2,5.19,1.17);
   const crossing=group(root,-4.08,.33,-1.12,1.21);
   for(let n=0;n<16;n++){
    const t=n/15;
    const piece=box(crossing,n*.24-1.8,.17+.51*Math.sin(t*Math.PI),0,.27,.24,1.02,rim);
    piece.rotation.z=.416*Math.cos(t*Math.PI);
   }
   for(const side of [-1,1])box(crossing,side*1.63,-.14,0,.53,.57,1.12,wallStone);
  }
 }
 if(id===8){
  // Separate clean masonry and book leaves. Only the projecting sign owns lettering.
  const photo=await new T.TextureLoader().loadAsync(new URL('citypress-18.webp',import.meta.url).href);
  photo.colorSpace=T.SRGBColorSpace;photo.anisotropy=4;
  const image=new T.MeshBasicMaterial({map:photo});
  const limestone=grain(0xdbc9ac,47);
  function relief(parent,outline,z,depth,side,front=image){
   const pts=outline.map(([x,y])=>new T.Vector2((x-211)*.038,(397-y)*.038));
   const geo=new T.ExtrudeGeometry(new T.Shape(pts),{depth,bevelEnabled:false});
   const uv=geo.getAttribute('uv'),pos=geo.getAttribute('position');
   for(let i=0;i<uv.count;i++)uv.setXY(i,(pos.getX(i)/.038+211)/422,1-(397-pos.getY(i)/.038)/450);
   const slab=new T.Mesh(geo,[front,material(side)]);
   slab.castShadow=slab.receiveShadow=true;slab.position.z=z;parent.add(slab);
  }
  root.position.y=-.28;shadow.position.y=-.29;
  contact(root,0,.31,1.16,18,3,.7);
  contact(root,.75,.30,-.68,22,7,.48);
  const wall=group(root,0,.29,-1.1,.22,.91);
  const stones=photo.clone();stones.repeat.set(132/422,115/450);
  stones.offset.set(8/422,1-377/450);stones.wrapS=stones.wrapT=T.MirroredRepeatWrapping;stones.needsUpdate=true;
  const stone=new T.MeshStandardMaterial({map:stones,bumpMap:stones,bumpScale:.23,roughness:.92});
  // Use separate, registered regions of plate 18. The blank substrate
  // carries no gold or lettering when the book and plaque rise.
  const substrate=box(wall,0,0,.7,15.26,9.38,1.4,stone);
  substrate.geometry=substrate.geometry.clone();
  const uv=substrate.geometry.attributes.uv;
  for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*3.12,uv.getY(k)*2.15);
  const photoStone=new T.MeshStandardMaterial({map:photo,color:0xefe8d7,roughness:.93,bumpMap:photo,bumpScale:.064});
  relief(wall,[[9,383],[9,143],[68,137],[128,141],[128,192],[59,192],[59,256],[157,256],[157,383]],1.40,.072,limestone,photoStone);
  const book=group(root,0,.29,.39,.54,.94);
  // Only sample the unlettered stone for the upright book. Its plaque
  // and top ornament are independent reliefs with their own growth timing.
  const clean=grain(0xfff3dd,36,3);
  const faceStone=new T.MeshStandardMaterial({map:photo,roughness:.97,color:0xfff6e6});
  // Sample at the native aspect ratio. Cover the original sign, flame
  // and dedication with adjacent bare stone during assembly.
  faceStone.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 paper=vMapUv;
    vec2 px=vec2(paper.x,1.-paper.y)*vec2(422.,450.);
    // Mirror only unmarked limestone for the areas covered by the
    // lettering, the flame, the dedication and the top of the wall.
    bool covered=px.y<121. || px.y>371. ||
      (px.y>185. && px.y<261. && px.x<342.) ||
      (px.x>294. && px.x<346. && px.y<138.) ||
      (px.x>220. && px.x<284. && px.y>306.);
    if(covered){
     vec2 tile=1.-abs(mod(px/vec2(60.,52.),2.)-1.);
     vec2 bare=vec2(233.,129.)+tile*vec2(58.,51.);
     paper=vec2(bare.x/422.,1.-bare.y/450.);
    }
    diffuseColor*=texture2D(map,paper);
   `);
  };
  const paleStone=grain(0xddcfb8,42,3);
  relief(book,[[165,386],[165,190],[134,190],[166,106],[401,109],[401,386]],0,.54,paleStone,faceStone);
  relief(book,[[134,191],[166,106],[195,106]],.54,.095,cream,photoStone);
  for(const [x,w,d] of [[174,17,.105],[223,2,.035],[336,2,.032],[391,20,.14]]){
   const h=x===174?5.05:10.32;
   box(book,(x-211)*.038,.46,.54+d*.5,w*.038,h,d,clean);
  }
  for(const x of [186,228,337,380]){
   box(book,(x-211)*.038,.46,.548,.038,x===186?5.02:10.39,.025,0xa09680);
  }
  relief(book,[[228,314],[275,314],[275,371],[228,371]],.553,.077,0xbd9155);
  const plaque=group(root,0,.29+(397-255)*.038,1.13,1.16,.56);
  const sign=[[60,197],[335,197],[335,254],[60,254]];
  const lettering=new T.MeshBasicMaterial({map:photo});
  lettering.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    float gold=smoothstep(.19,.34,diffuseColor.r-diffuseColor.b);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.92,.76,.60),gold);
   `);
  };
  relief(plaque,sign,0,.29,cream,lettering);
  plaque.children[0].position.y=-(397-255)*.038;
  const mark=group(root,0,.29+(397-124)*.038,1.11,1.47,.67);
  relief(mark,[[300,105],[305,91],[320,68],[337,89],[340,102],[335,117],[325,124],[310,121],[302,114]],0,.21,0xc8994e);
  mark.children[0].position.y=-(397-124)*.038;
  const bedding=group(root,0,.29,1.64,.19);
  box(bedding,0,0,0,15.37,.34,2.03,0x5e4432);
  for(let j=0;j<7;j++){
   box(bedding,(j-3)*2.21,0,1.12,2.187,.50,.91,limestone);
   box(bedding,(j-3)*2.21,.496,1.12,2.197,.094,.99,pale);
  }
  for(const x of [-6.3,-3.12,5.97])for(let j=0;j<15;j++){
   const blade=mesh(bedding,new T.ConeGeometry(.038,.45+rand()*.63,4),j%2?0x57622a:0x86934a,x+rand()*.71,.58,rand()*.5);
   blade.rotation.z=(rand()-.5)*1.23;
  }
  for(let k=0;k<13;k++){
   const bush=group(root,k*1.18-7.08,.26,-1.94,.19+k*.032);
   box(bush,0,0,0,1.198,9.28,1.24,0x253625);
   const top=group(bush,0,8.12,0);
   plant(top,2.15+rand()*1.25,183+k*13,k%3===1?0:2);
  }
  root.rotation.y=.043;
 }
 const smooth=x=>{const v=Math.min(1,Math.max(0,x));return v*v*(3-2*v)};
 await photosReady();
 soften(scene);
 return player((t,clock)=>{
  const a=tilt[id];
  camera.position.set(60*Math.sin(a),id===6||id===7?26:id===3?17:20,60*Math.cos(a));camera.lookAt(0,0,0);
  root.scale.setScalar(Math.max(.001,smooth(t/.54)));
  if(id===3)sun.shadow.autoUpdate=t<2.38||!sun.shadow.map;
  for(const {g,delay,time} of growth){
   const q=smooth((t-delay)/time);g.visible=q>0;g.scale.y=Math.max(.001,q);
  }
  for(const uniforms of jets){uniforms.clock.value=clock;uniforms.age.value=t}
  reflect?.(renderer,scene,camera,Math.min(t/2.32,1));
  renderer.render(scene,camera);
 },2400,jets.length>0);
}
