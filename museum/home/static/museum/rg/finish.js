import * as T from '../vendor/three/three.js';
// Surface references: cropped sections of canopy, lawn and limestone from
// the municipal photos. Coordinates are normalized in each original frame.
const refs=new Map();
const pendingPhotos=new Set();
export function pressMap(id){
 const texture=new T.Texture();
 const ready=new T.ImageLoader().loadAsync(new URL('citypress-'+id+'.webp',import.meta.url).href).then(image=>{
  texture.image=image;texture.needsUpdate=true;
 });
 pendingPhotos.add(ready);
 ready.then(()=>pendingPhotos.delete(ready),()=>pendingPhotos.delete(ready));
 return texture;
}
export const photosReady=()=>Promise.all([...pendingPhotos]);
export function detail(id,x,y,w,h){
 const key=[id,x,y,w,h].join('-');
 if(!refs.has(key)){
  const texture=pressMap(id);
  texture.colorSpace=T.SRGBColorSpace;
  texture.repeat.set(w,h);texture.offset.set(x,1-y-h);
  texture.anisotropy=4;
  refs.set(key,texture);
 }
 return refs.get(key);
}
export function soften(scene){
 scene.traverse(node=>{
  if(node.isDirectionalLight){
   node.position.set(-13,30,9);
   node.shadow.radius=6.4;
   node.shadow.normalBias=.018;
   node.intensity*=.88;
  }
  if(node.isMesh&&node.material.isShadowMaterial){
   const mat=node.material;
   mat.opacity=.30;
   mat.color.set(0x39271d);
   mat.depthWrite=false;
   // Fade at the receiving plane boundary so no rectangular cutoff shows.
   mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 paperUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n paperUV=uv;');
    shader.fragmentShader='varying vec2 paperUV;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',
     'vec2 edge=min(paperUV,1.-paperUV); gl_FragColor.a*=smoothstep(0.,.12,min(edge.x,edge.y));\n#include <tonemapping_fragment>');
   };
  }
 });
}
let contactTexture;
function falloff(){
 if(contactTexture)return contactTexture;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
 const ctx=canvas.getContext('2d'),fall=ctx.createRadialGradient(48,48,0,48,48,48);
 fall.addColorStop(0,'#291704');fall.addColorStop(.45,'#3621169a');fall.addColorStop(1,'#36211600');
 ctx.fillStyle=fall;ctx.fillRect(0,0,96,96);
 contactTexture=new T.CanvasTexture(canvas);
 return contactTexture;
}
export function contact(g,x,y,z,w,d,strength=.32){
 const shade=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:falloff(),transparent:true,depthWrite:false,opacity:strength}));
 shade.position.set(x,y,z);shade.rotation.x=-Math.PI/2;
 g.add(shade);
}
