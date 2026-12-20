import * as T from '../vendor/three/three.js';
import {contact,pressMap} from './finish.js?rev=113';

// Branch samples in the press frames at 640px on their long side.
// Keep the canopy outline and the daylight between the leaves.
const frames=[
 [16,426,640,292,140,424,348],
 [12,640,426,276,64,464,166],
 [8,640,359,345,1,497,111],
 [16,426,640,98,287,215,366]
];
const materials=new Map(),depths=new Map();
function foliage(index){
 if(materials.has(index))return materials.get(index);
 const [id,w,h,x,y,r,b]=frames[index];
 const map=pressMap(id);
 const mat=new T.ShaderMaterial({
  uniforms:{photo:{value:map},crop:{value:new T.Vector4(x/w,1-b/h,(r-x)/w,(b-y)/h)},kind:{value:index}},
  side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  vertexShader:`
   attribute vec3 shade;varying vec3 tint;varying vec2 st;
   void main(){st=uv;tint=shade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
   varying vec3 tint;varying vec2 st;uniform sampler2D photo;uniform vec4 crop;uniform int kind;
   void main(){
    vec3 c=texture2D(photo,crop.xy+st*crop.zw).rgb;
    float d=length((st-.5)*2.);
    float edge=1.-smoothstep(.68,1.,d);
    float green=c.g-max(c.b,c.r*.87);
    float mask=smoothstep(.005,.067,green);
    if(kind==0)mask=max(mask,.9*(1.-smoothstep(.14,.31,c.b)));
    if(kind==1)mask=max(mask,.75*(1.-smoothstep(.24,.46,max(c.b,c.r))));
    if(mask*edge<.04)discard;
    vec3 color=c*tint;
    if(kind==1)color*=vec3(.68,.77,.55);
    if(kind==0)color=color*1.34+vec3(.045,.054,.019);
    gl_FragColor=vec4(color,min(1.,mask*edge*(kind==1?1.45:1.)));
   }
  `
 });
 // Match the colour pass cutout in the light pass. Only opaque leaf
 // clusters cast, leaving small openings for light between the branches.
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 depth.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,mat.uniforms);
  shader.vertexShader='varying vec2 st;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n st=uv;');
  const clip=mat.fragmentShader.split('void main(){')[1].split('vec3 color=')[0].replace('<.04','<.54');
  shader.fragmentShader='varying vec2 st;uniform sampler2D photo;uniform vec4 crop;uniform int kind;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',clip);
 };
 depths.set(index,depth);
 materials.set(index,mat);return mat;
}
const bark=new T.MeshStandardMaterial({color:0x715744,roughness:1});
export function plant(parent,height,seed,kind,flower=false,night=false){
 let state=seed;
 const rand=()=>((state=state*16807%2147483647)/2147483647);
 const v=(x,y,z)=>new T.Vector3(x,y,z);
 const wood=[],panels=[];
 const wide=kind===0?.24:kind===1?.42:.34;
 const lean=(rand()-.5)*.14;
 function limb(a,b,r,s){
  const axis=b.clone().sub(a).normalize(),u=axis.clone().cross(v(0,0,1)).normalize(),w=axis.clone().cross(u);
  const ring=(p,t,i)=>p.clone().addScaledVector(u,t*Math.sin(i*Math.PI/3)).addScaledVector(w,t*Math.cos(i*Math.PI/3));
  for(let i=0;i<6;i++){
   const p=ring(a,r,i),q=ring(a,r,i+1),m=ring(b,s,i),n=ring(b,s,i+1);
   for(const pt of [p,m,q,m,n,q])wood.push(...pt.toArray());
  }
 }
 const fork=v(lean*.46,.29+rand()*.13,0),mid=v(lean,.59,.02);
 limb(v(0,0,0),fork,.021,.014);limb(fork,mid,.014,.009);
 for(let j=0;j<10;j++){
  const a=j*2.4+rand()*.6,dist=wide*(.65+rand()*.34)*Math.sqrt(1-j*.094);
  const end=v(lean+dist*Math.cos(a),.52+j*.044+rand()*.07,dist*Math.sin(a));
  const start=j<5?fork:mid;
  const joint=start.clone().lerp(end,.56);joint.y-=.035;
  limb(start,joint,.008,.005);limb(joint,end,.005,.0016);
  for(let n=0;n<(kind==1?3:2);n++){
   const point=end.clone().add(v((rand()-.5)*.15,rand()*.09-.025,(rand()-.5)*.16));
   limb(joint,point,.0038,.001);
   panels.push({point,width:(.24+rand()*.18)*(kind===0?.72:1),angle:(rand()-.5)*1.2,light:.67+.35*point.y+rand()*.18});
  }
 }
 function geometry(pos){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));return g;
 }
 const trunk=geometry(wood);trunk.computeVertexNormals();
 const branches=new T.Mesh(trunk,bark);branches.castShadow=true;
 const pos=[],uv=[],shade=[];
 panels.sort((a,b)=>a.point.z-b.point.z);
 for(const {point,width,angle,light} of panels){
  const flip=rand()>.5,roll=(rand()-.5)*.57;
  for(const [x,y] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
   const dx=(x-.5)*width,dy=(y-.5)*width*(kind===0?1.5:.76);
   pos.push(point.x+dx*Math.cos(angle)-dy*roll,point.y+dy+dx*roll,point.z+dx*Math.sin(angle)-dy*.29);
   uv.push(flip?1-x:x,y);
   shade.push(...(night?[light*.44,light*.29,light*.48]:flower?[light*1.24,light*.71,light*1.46]:[light,light,light*.95]));
  }
 }
 const leaves=geometry(pos);
 leaves.setAttribute('uv',new T.Float32BufferAttribute(uv,2));leaves.setAttribute('shade',new T.Float32BufferAttribute(shade,3));
 const crown=new T.Mesh(leaves,foliage(kind));
 crown.customDepthMaterial=depths.get(kind);crown.castShadow=true;
 branches.scale.setScalar(height);crown.scale.setScalar(height);
 parent.add(branches,crown);
 contact(parent,0,.018,0,height*.65,height*.47,.42);
}
