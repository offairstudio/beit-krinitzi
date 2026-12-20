import {pondReflection} from './water.js?rev=113';
import {plant} from './trees.js?rev=113';
import {detail,soften,contact,photosReady} from './finish.js?rev=113';
import {getRenderer,player} from './stage.js?rev=113';
import * as T from '../vendor/three/three.js';

// Compressed aerial study of the park from citypress-5, 1 and 4.
// Coordinates describe the miniature, not survey or construction dimensions.
export async function park(){
 const renderer=getRenderer();
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-15.5,15.5,13.95,-5.03,.1,160);
 const sun=new T.DirectionalLight(0xffe4bf,2.45);
 sun.position.set(-13,23,9);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:60});
 sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00025;sun.shadow.normalBias=.012;
 scene.add(sun,new T.HemisphereLight(0xe1f3ff,0xdecab4,1.75));
 const base=new T.Group();scene.add(base);
 let seed=574;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const materials=new Map();
 function mat(c){
  if(c.isMaterial)return c;
  if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.86,side:T.DoubleSide}));
  return materials.get(c);
 }
 function add(parent,geometry,c,x,y,z){
  const m=new T.Mesh(geometry,mat(c));m.position.set(x,y,z);
  m.castShadow=m.receiveShadow=true;parent.add(m);return m;
 }
 const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,64);
 function block(parent,x,y,z,w,h,d,c){
  const m=add(parent,cube,c,x,y+h/2,z);m.scale.set(w,h,d);return m;
 }
 function disc(parent,r,y,h,c){
  const m=add(parent,round,c,0,y+h/2,0);m.scale.set(r,h,r);return m;
 }
 const growth=[];
 function sprout(parent,x,y,z,delay,duration,vertical=false){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);
  growth.push({g,delay,duration,vertical});return g;
 }
 function surface(points,y,color){
  const path=new T.SplineCurve(points.map(([x,z])=>new T.Vector2(x,-z)));
  const shape=new T.Shape(path.getPoints(160));
  const geo=new T.ShapeGeometry(shape);
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)+13)/26,(uv.getY(i)+8)/16);
  const mesh=add(base,geo,color,0,y,0);mesh.rotation.x=-Math.PI/2;mesh.castShadow=false;
  return mesh;
 }
 // Broken reflections along the shore, with a lighter strip of sky
 // across the open water and a vertically compressed pavilion reflection.
 function lakeWater(){
  const sheet=document.createElement('canvas');sheet.width=1024;sheet.height=640;
  const ctx=sheet.getContext('2d');
  const grad=ctx.createLinearGradient(0,108,0,530);
  for(const [stop,c] of [[0,'#233c33'],[.25,'#365648'],[.48,'#658fa2'],[.69,'#35617e'],[1,'#234457']])grad.addColorStop(stop,c);
  ctx.fillStyle=grad;ctx.fillRect(0,0,1024,640);
  for(let i=0;i<135;i++){
   const x=rand()*1024;
   const top=115+63*Math.sin(x*.017);
   const blur=ctx.createLinearGradient(0,top,0,top+118);
   blur.addColorStop(0,'#1c352593');blur.addColorStop(1,'#354d2a00');
   ctx.fillStyle=blur;ctx.fillRect(x,top,5+rand()*22,120);
  }
  for(let n=0;n<9400;n++){
   ctx.fillStyle=rand()>.5?'#fffced36':'#102a3036';
   ctx.fillRect(rand()*1024,rand()*640,rand()*24,rand()*1.9);
  }
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,roughness:.32,side:T.DoubleSide});
 }
 const shore=[[-9,0],[-7,-1.7],[-5,-2],[-5.8,-3.7],[-3,-4.5],[-1,-3.4],[2,-2.5],[4,-4.5],[7,-4.8],[6,-3],[3,-.9],[0,1.2],[-4,4.2],[-7,4.5],[-9.1,2.8],[-9,0]];
 // The retaining course follows the lake, not the outline of a plinth.
 const outline=new T.SplineCurve(shore.map(([x,z])=>new T.Vector2(x,-z)));
 const bank=new T.Shape(outline.getPoints(180));
 const masonry=new T.ExtrudeGeometry(bank,{depth:.36,bevelThickness:.055,bevelSize:.12,bevelSegments:3});
 const wall=add(base,masonry,0x89775c,0,.055,0);
 wall.rotation.x=-Math.PI/2;
 const curb=add(base,new T.ExtrudeGeometry(bank,{depth:.085,bevelSize:.19,bevelThickness:.035,bevelSegments:3}),0xd9c6a0,0,.44,0);
 curb.rotation.x=-Math.PI/2;
 const lake=surface(shore,.572,lakeWater());
 const reflect=pondReflection(lake,0x96b3c3,.46);
 contact(base,-1,.014,0,25,14,.51);
 for(const p of outline.getSpacedPoints(44))contact(base,p.x+.14,.017,-p.y-.08,2.8,1.68,.32);
 const floor=add(scene,new T.PlaneGeometry(28,15),new T.ShadowMaterial({opacity:.24}),0,0,0);
 floor.rotation.x=-Math.PI/2;floor.castShadow=false;
 const path=block(base,2.3,.018,.48,16.3,.26,.7,0xe3c59e);path.rotation.y=.625;
 const edge=block(base,2.56,.02,.84,16.3,.255,.23,0xae6646);edge.rotation.y=.625;
 for(let i=0;i<23;i++){
  const offset=(i-11)*.69;
  block(base,2.3+offset*.811,.28,.48-offset*.585,.022,.008,.69,0xac967c).rotation.y=.625;
 }
 const pier=sprout(base,-6.37,.58,-1.27,.48,.52);
 block(pier,1.24,.05,0,4,.13,.42,0xceb389);
 for(let i=0;i<8;i++)block(pier,i*.48-.55,0,.14,.055,.29,.055,0x80654a);
 for(let i=0;i<5;i++){
  const boat=add(pier,new T.SphereGeometry(.23,12,6),[0xaf4330,0xfff9ec,0x428ab0,0xf3c85a,0xb73521][i],i*.46-.42,.045,.61);
  boat.scale.set(.66,.46,1.48);
 }
 const rise=sprout(base,-2.55,.58,-.56,.48,1.26,true);
 const pavilion=new T.Group();rise.add(pavilion);
 pavilion.scale.set(1.59,2.02,1.59);
 contact(rise,0,.008,0,7.6,6,.66);
 const ivory=0xfff4d9,glass=0x294750;
 disc(pavilion,1.4,0,.16,0x97896c);
 disc(pavilion,1.18,.15,.29,0x696e5c);
 disc(pavilion,1.44,.42,.16,ivory);
 disc(pavilion,1.18,.58,.97,glass);
 disc(pavilion,1.36,.36,.055,0x706858);
 disc(pavilion,1.28,1.49,.052,0x655f52);
 for(let n=0;n<36;n++){
  const a=n*Math.PI/18;
  block(pavilion,1.387*Math.cos(a),.58,1.387*Math.sin(a),.018,.24,.018,0x544337);
 }
 const rail=add(pavilion,new T.TorusGeometry(1.386,.019,6,72),0x534434,0,.82,0);
 rail.rotation.x=Math.PI/2;
 disc(pavilion,1.53,1.54,.16,ivory);
 disc(pavilion,1.16,1.7,.12,0xb5aea0);
 disc(pavilion,.84,1.81,.53,glass);
 disc(pavilion,.91,2.34,.1,ivory);
 add(pavilion,new T.ConeGeometry(.93,.19,48),ivory,0,2.53,0);
 for(let i=0;i<28;i++){
  const a=i*Math.PI/14;
  block(pavilion,1.19*Math.cos(a),.57,1.19*Math.sin(a),.117,1,.117,ivory);
  if(i%2===0)block(pavilion,.84*Math.cos(a),1.8,.84*Math.sin(a),.1,.56,.1,ivory);
 }
 for(const h of [.68,1.44])disc(pavilion,1.225,h,.043,ivory);
 const trunk=new T.CylinderGeometry(.064,.108,1,7);
 let treeIndex=0;
 function tree(x,z,size,delay,purple=false){
  const g=sprout(base,x,.04,z,delay,.64);
  const i=treeIndex++;
  plant(g,size*(z<-2?3.62:2.85),37+i*73,[1,2,3,0,2][i%5],purple);
 }
 for(let i=0;i<14;i++){
  const x=-9.65+i*1.48;
  tree(x,-6.03+.018*x*x+rand()*.53,(1.22+rand()*.85)*(Math.abs(x+2.55)<2.9?.63:1),.64+i*.079);
 }
 for(const [x,z] of [[-10,-1],[-9.9,.8],[-9.6,2.5],[-8.3,4.2],[-7,5.1],[8,-1],[9.3,-2],[7,2],[9,.4],[5.4,3.8],[3.3,4.5],[-1,5.3],[-3.2,5.5]]){
  tree(x,z,(x<-8||x>7?1.22:.72)+rand()*.61,1.44+rand()*.88,x===3.3||x===-1);
 }
 // Pinnate palm crowns follow the straight lakeside walk.
 const frond=new T.BufferGeometry();
 frond.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.35,.26,-.116,.35,.26,.116,.7,.2,-.09,.7,.2,.09,.98,-.17,0],3));
 frond.setIndex([0,1,2,1,3,2,2,3,4,3,5,4]);frond.computeVertexNormals();
 for(let i=0;i<10;i++){
  const x=-3.92+i*1.26,z=.48-(x-2.3)*.721-.57;
  const palm=sprout(base,x,.09,z,1.2+i*.103,.62);
  // Leave a sightline through the near row to the colonnade.
  const h=(i<3?1.22:2.52)+rand()*.64;
  contact(palm,0,.012,0,1.4,1,.46);
  add(palm,trunk,0x836345,0,h/2,0).scale.set(.8,h,.8);
  for(let f=0;f<11;f++){
   const leaf=add(palm,frond,[0x567d2c,0x9fae3b,0x496725][f%3],0,h,0);
   leaf.rotation.order='YXZ';leaf.rotation.y=f*2.4;leaf.rotation.z=f%2?.53:-.12;leaf.scale.setScalar((i<3?.65:.95)+rand()*.15);
  }
 }
 const smooth=x=>{const q=Math.min(1,Math.max(0,x));return q*q*(3-2*q)};
 function draw(t){
  const a=0;
  camera.position.set(50*Math.sin(a),21,50*Math.cos(a));camera.lookAt(0,0,0);
  base.scale.setScalar(Math.max(.001,.81*smooth(t/.81)));
  base.visible=t>0;
  for(const {g,delay,duration,vertical} of growth){
   const q=smooth((t-delay)/duration);
   g.visible=q>0;
   const span=vertical?1:Math.sqrt(q);
   g.scale.set(span,q,span);
  }
  reflect(renderer,scene,camera,Math.min(1,t/2.95));
  renderer.render(scene,camera);
 }
 await photosReady();
 soften(scene);
 return player(draw,3100);
}
