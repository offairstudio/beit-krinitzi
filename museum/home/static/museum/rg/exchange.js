import {soften} from './finish.js?rev=113';
import {getRenderer,player} from './stage.js?rev=113';
import * as T from '../vendor/three/three.js';

// Local model units. Front elevation from citypress-11, roof forms and
// relative depths from citypress-7 and citypress-10. Not a survey.
export function exchange(){
 const renderer=getRenderer();
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-15.5,15.5,14.8,-4.18,.1,160);
 const sun=new T.DirectionalLight(0xffe5c8,2.45);
 sun.position.set(-11,25,14);
 sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:65});
 sun.shadow.mapSize.set(1024,1024);
 sun.shadow.bias=-.00028;
 sun.shadow.normalBias=.015;
 scene.add(sun,new T.HemisphereLight(0xeaf5ff,0xd0c9bd,2.14));
 const ground=new T.Mesh(new T.PlaneGeometry(27,16),new T.ShadowMaterial({opacity:.26}));
 ground.rotation.x=-Math.PI/2;
 ground.receiveShadow=true;
 scene.add(ground);
 // Soft ambient occlusion at the paper contact, independent of the sun.
 const contact=document.createElement('canvas');
 contact.width=contact.height=128;
 const brush=contact.getContext('2d');
 const fade=brush.createRadialGradient(64,64,8,64,64,64);
 fade.addColorStop(0,'#301b11b0');fade.addColorStop(.54,'#301b1155');fade.addColorStop(1,'#301b1100');
 brush.fillStyle=fade;brush.fillRect(0,0,128,128);
 const ambient=new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),transparent:true,depthWrite:false});
 const plane=new T.Plane(new T.Vector3(0,1,0),0);
 const materials=new Map(),box=new T.BoxGeometry(),towers=[];
 let seed=1407;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 function surface(color,map){
  const key=map||color;
  if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,map:map||null,roughness:.53,metalness:.12,clippingPlanes:[plane],clipShadows:true}));
  return materials.get(key);
 }
 const finishes=[
  ['#9eb9c6','#477995','#182e40','#648290'],
  ['#d1d1c3','#849eb0','#334959','#b1bab6'],
  ['#e5c59c','#786d65','#453e3e','#c29a77'],
  ['#7798aa','#183445','#102538','#437b94']
 ];
 function glass(kind,floors,bays){
  const sheet=document.createElement('canvas');
  sheet.width=bays*16;sheet.height=floors*14;
  const ctx=sheet.getContext('2d'),[frame,sky,low,reflection]=finishes[kind];
  const grad=ctx.createLinearGradient(0,0,0,sheet.height);
  grad.addColorStop(0,sky);grad.addColorStop(.46,reflection);grad.addColorStop(1,low);
  ctx.fillStyle=grad;ctx.fillRect(0,0,sheet.width,sheet.height);
  for(let f=0;f<floors;f++){
   for(let b=0;b<bays;b++){
    ctx.fillStyle=random()<.035?'#ffdea37d':random()<.5?'#0d1b2a40':'#c4e4f41a';
    ctx.fillRect(b*16,f*14,16,14);
    ctx.fillStyle=frame;
    ctx.fillRect(b*16,f*14,kind===2?4:b%4===0?2:1,14);
   }
   if(kind!==2){
    const offset=(.17+.18*Math.cos(f*.073))*sheet.width;
    ctx.fillStyle='#c8e7ec1e';ctx.fillRect(offset,f*14,sheet.width*.20,12);
    ctx.fillStyle='#0a29412c';ctx.fillRect(.67*sheet.width,f*14,sheet.width*.24,12);
   }
   ctx.fillStyle=frame;ctx.fillRect(0,f*14,sheet.width,kind===2?4:kind===1?2:1);
   ctx.fillStyle=low;ctx.fillRect(0,f*14+12,sheet.width,2);
  }
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return surface(0xffffff,map);
 }
 function part(parent,x,y,z,w,h,d,mat,round=false){
  const geo=round?new T.CylinderGeometry(.5,.5,1,40):box;
  const mesh=new T.Mesh(geo,mat);
  mesh.scale.set(w,h,d);mesh.position.set(x,y+h/2,z);
  mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  return mesh;
 }
 const stone=surface(0xd4c7b0),steel=surface(0x9ba9ae),roof=surface(0x686d6b);
 function tower(x,z,w,d,h,kind,start,rotation,shape='square'){
  const group=new T.Group();scene.add(group);group.position.set(x,0,z);group.rotation.y=rotation;
  const round=shape==='round',trim=kind===2?stone:steel;
  const facade=glass(kind,Math.round(h*3.65),round?48:Math.round(w*5));
  part(group,0,0,0,w,h,d,round?[facade,roof,roof]:[facade,facade,roof,roof,facade,facade],round);
  part(group,0,0,0,w+.09,.24,d+.09,roof,round);
  part(group,0,h,0,w+.045,.09,d+.045,trim,round);
  part(group,0,h+.09,0,w*.9,.025,d*.9,roof,round);
  if(!round){
   for(const dx of [-1,1])for(const dz of [-1,1])part(group,dx*w*.497,0,dz*d*.497,.052,h,.052,trim);
   if(kind===1||kind===2)for(const dx of [-.26,0,.26])part(group,w*dx,0,d/2,.046,h,.04,trim);
  }
  if(shape==='spire'){
   const cap=new T.Mesh(new T.ConeGeometry(w*.635,.84,4),roof);
   cap.rotation.y=Math.PI/4;cap.position.y=h+.545;cap.castShadow=true;group.add(cap);
   for(const dir of [-1,1])part(group,w*.385*dir,h-.20,0,.06,.42,d*.87,stone);
   part(group,0,h+.78,0,.026,.65,.026,steel);
  }else{
   part(group,0,h+.12,0,w*.49,.23,d*.55,trim,round);
   part(group,.1,h+.35,0,w*.32,.055,d*.4,roof,round);
   if(round){
    part(group,0,h-.37,0,w+.04,.09,d+.04,stone,true);
    if(h>10){
     for(let j=0;j<16;j++){
      const a=j*Math.PI/8;
      part(group,.44*w*Math.cos(a),h+.085,.44*d*Math.sin(a),.024,.26,.024,steel);
     }
     part(group,0,h+.31,0,w*.92,.035,d*.92,steel,true);
    }
   }else if(h>6){
    for(let j=0;j<3;j++)part(group,(j-1)*w*.221,h+.125,d*.337,w*.164,.13,d*.1,steel);
   }
  }
  const shade=new T.Mesh(new T.PlaneGeometry(w*2.3,d*2.25),ambient);
  shade.rotation.x=-Math.PI/2;shade.position.set(x,.015,z);scene.add(shade);
  towers.push({group,shade,h:h+1.6,start});
  return group;
 }
 tower(-7.03,-1.09,2.05,1.94,8.45,2,.1,-.31,'spire');
 tower(-4.4,-2.62,1.86,1.86,9,3,.3,-.12,'round');
 tower(-2.20,-2.51,1.32,1.47,7.55,0,.5,.24);
 tower(.055,-2.55,1.93,1.94,6.9,1,.68,-.24);
 tower(2.75,-3.04,1.98,1.98,11.95,0,.89,.16,'round');
 tower(2.04,-1.10,1.46,.68,10.6,1,1,-.14);
 tower(4.85,-2.2,1.38,1.15,10.48,0,1.13,-.18);
 tower(6.94,-1.22,1.64,1.7,6.75,1,1.32,-.28);
 tower(-4.84,.095,1.84,1.5,4.36,3,.46,.12);
 tower(-3.025,.06,1.04,1.44,6.18,0,.66,.1);
 const front=tower(-1.16,.20,1.69,1.72,5.58,1,.85,-.29);
 // Vertical flag on the light facade in the street-level reference.
 const flag=document.createElement('canvas');flag.width=100;flag.height=240;
 const ink=flag.getContext('2d');
 ink.fillStyle='#fffefa';ink.fillRect(0,0,100,240);
 ink.fillStyle=ink.strokeStyle='#114792';ink.fillRect(6,0,10,240);ink.fillRect(84,0,10,240);
 ink.lineWidth=5;
 for(const dir of [-1,1]){
  ink.beginPath();ink.moveTo(50+dir*27,120);ink.lineTo(50-dir*13,97);ink.lineTo(50-dir*13,143);ink.closePath();ink.stroke();
 }
 const cloth=new T.CanvasTexture(flag);cloth.colorSpace=T.SRGBColorSpace;
 part(front,-.25,2.25,.89,.69,2.45,.035,surface(0xffffff,cloth));
 tower(.94,.375,1.27,1.59,4.9,0,1.03,-.21);
 tower(4.41,.46,1.98,1.84,9.02,3,1.46,-.27);
 tower(2.59,1.56,.51,1.44,8.39,1,1.52,-.27);
 tower(-2.18,2.69,4.63,1.31,1.57,2,1.28,.08);
 tower(1.07,2.86,1.22,1.24,1.07,1,1.62,.08);
 tower(-6.04,2.14,1.68,1.41,2.2,0,.56,.09);
 const smooth=x=>{const q=Math.min(1,Math.max(0,x));return q*q*(3-2*q)};
 function draw(t){
  const angle=.042;
  camera.position.set(60*Math.sin(angle),19,60*Math.cos(angle));camera.lookAt(0,0,0);
  for(const {group,shade,h,start} of towers){
   const p=smooth((t-start)/(.52+.035*h));
   shade.visible=group.visible=p>0;shade.scale.setScalar(Math.min(1,p*6));
   group.position.y=-h*(1-p);
  }
  renderer.render(scene,camera);
 }
 soften(scene);
 return player(draw,2550);
}
