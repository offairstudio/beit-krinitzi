import * as T from '../vendor/three/three.js';
import {getRenderer,player} from './stage.js?rev=113';

// Fixed desk perspective. The spacing and colour zones interpret citypress-3.
export function fountain(){
 const renderer=getRenderer(), scene=new T.Scene();
 const camera=new T.OrthographicCamera(-15.5,15.5,13.8,-5.18,.1,140);
 camera.position.set(0,17,60);camera.lookAt(0,0,0);
 const uniforms=attachJets(scene,false);
 return player((age,clock)=>{
  uniforms.age.value=age;uniforms.clock.value=clock;
  renderer.render(scene,camera);
 },2350,true);
}

// In the garden the outer jets arc inwards, with one tall plume in the
// centre (citypress-14). Centennial has graded rows instead (citypress-3).
export function attachJets(scene,garden){
 const uniforms={age:{value:0},clock:{value:0}};
 let seed=1391;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const outlets=[];
 const palette=[0x5224ff,0x6e36ff,0xab43ff,0xf028ce,0x50ded1,0xffad69,0xff7739,0xffb74c];
 if(garden){
  const add=(x,z,h,dx,dz,color,power=1)=>outlets.push({x,z,h,dx,dz,power,color:new T.Color(color).convertLinearToSRGB(),phase:rand()*6.283});
  for(let k=0;k<19;k++){
   const a=2*Math.PI*k/19;
   add(5.61*Math.cos(a),2.79*Math.sin(a),3.95+rand()*1.47,0,0,k%3?0xf62891:0xff427b,1.3);
  }
  for(const side of [-1,1]){
   for(let k=0;k<9;k++){
    const z=(k-4)*.43;
    add(side*(7.38-.21*Math.abs(z)),z,2.21+rand()*.57,-side*(3.72+rand()*1.98),-.26*z,k%3?0xff41b3:0xb990ff,.81);
   }
  }
  for(let k=0;k<9;k++){
   const a=2*Math.PI*k/9;
   add(1.48*Math.cos(a),1.48*Math.sin(a),2.14+rand()*1.2,-.55*Math.cos(a),-.55*Math.sin(a),0xf822b8,1.37);
  }
  for(let k=0;k<3;k++)add((k-1)*.138,0,8.52+rand()*.92,0,0,k===1?0xfa40be:0xd71e8a,.82);
 }else
 for(let row=0;row<3;row++){
  const count=[15,18,21][row];
  for(let i=0;i<count;i++){
   const u=i/(count-1),x=(u-.5)*(13.6+row*1.28)+.12*Math.sin(i*2.3+row);
   const z=(row-1)*1.84+1.24-2.42*(2*u-1)**2;
   const h=(9.55-4.8*Math.abs(2*u-1))*(1-.175*row)*(.89+rand()*.19);
   const phase=rand()*6.283;
   const color=new T.Color(palette[Math.round(u*7)]).convertLinearToSRGB();
   if(row===0)color.lerp(new T.Color(1,1,1),.19);
   if(row===1&&Math.abs(x)<2.9)color.setRGB(1,.22,.77);
   outlets.push({x,z,h,phase,color});
  }
 }
 // One instanced mesh per optical layer. Time of flight and exit speed
 // follow y = v*t - g*t*t/2, with the same pressure driving the light.
 function layer(geometry,vertex,fragment,additive=false){
  const geo=new T.InstancedBufferGeometry().copy(geometry);
  geo.instanceCount=outlets.length;
  const attribute=(key,size,fn)=>geo.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(outlets.flatMap(fn)),size));
  attribute('jet',4,j=>[j.x,j.z,j.h,j.phase]);
  attribute('hue',3,j=>j.color.toArray());
  attribute('flow',3,j=>[j.dx||0,j.dz||0,j.power||1]);
  const common=`
   uniform float clock,age;attribute vec4 jet;attribute vec3 flow;attribute vec3 hue;
   varying vec3 tint;varying float light;varying vec2 st;
   void main(){
    st=uv;tint=hue;
    float phase=jet.w+clock*1.66;
    float delay=.21+.066*abs(jet.x)+.043*jet.y;
    float rise=smoothstep(delay,delay+1.35,age);
    light=rise*(.88+.12*sin(phase))*flow.z;
    float height=jet.z*rise*(.94+.055*sin(phase)+.031*sin(clock*2.8+jet.x));
    vec3 p=vec3(jet.x,.038,jet.y);
  `;
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   blending:additive?T.AdditiveBlending:T.NormalBlending,
   vertexShader:common+vertex+' gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
   fragmentShader:'uniform float clock;varying vec3 tint;varying float light;varying vec2 st;'+fragment});
  const item=new T.Mesh(geo,mat);item.frustumCulled=false;item.renderOrder=scene.children.length;scene.add(item);
 }
 // Ripples break up reflected columns on the wet tiles.
 layer(new T.PlaneGeometry(1,1),`
  p.x+=position.x*1.63;p.z+=st.y*6.7;
 `,`
  void main(){
   float y=st.y;
   float wave=sin(158.*y+clock*4.)*.028+sin(259.*y-clock*3.)*.043;
   float x=abs(st.x-.5+wave*(.35+y));
   float a=(1.06*exp(-x*20.)+.21*exp(-x*5.))*pow(1.-y,1.38)*light;
   gl_FragColor=vec4(tint+vec3(.085),a*.87);
  }`,true);
 layer(new T.PlaneGeometry(1,1),`
  p.xz+=position.xy*vec2(3.46,3.31);
 `,`
  void main(){
   float r=length(st-.5)*2.;
   float ring=sin(r*55.-clock*5.);
   gl_FragColor=vec4(tint+.22*exp(-r*14.),light*(1.04*exp(-r*3.05)+.065*exp(-r*2.)*ring)*(1.-smoothstep(.66,1.,r)));
  }`,true);
 // Several fine filaments per nozzle separate at the crest and fall back.
 // Highlight suspended spray around the head of each stream, without
 // putting opaque particles into the surrounding air.
 layer(new T.PlaneGeometry(1,1,1,12),`
  p.y+=st.y*height*1.04;
  p.x+=position.x*(.65+.62*st.y);
  p.xz+=flow.xy*st.y*.36*rise;
 `,`
  void main(){
   vec2 d=st-.5;
   float density=exp(-d.x*d.x*19.)*(1.-smoothstep(.68,1.,st.y));
   gl_FragColor=vec4(tint,light*density*.147);
  }`,true);
 const points=[],uv=[],indices=[];
 for(let k=0;k<7;k++){
  for(let i=0;i<=44;i++){
   const n=points.length/3;
   for(const side of [-1,1]){
    points.push(side,i/44,k);uv.push((side+1)*.5,i/44);
   }
   if(i<44)indices.push(n,n+1,n+2,n+2,n+1,n+3);
  }
 }
 const filaments=new T.BufferGeometry();
 filaments.setAttribute('position',new T.Float32BufferAttribute(points,3));
 filaments.setAttribute('uv',new T.Float32BufferAttribute(uv,2));filaments.setIndex(indices);
 layer(filaments,`
  float t=position.y,k=position.z,a=k*2.4+jet.w;
  float lift=4.*t*(1.-t);
  float arc=step(.01,abs(flow.x));
  p.xz+=flow.xy*t*rise;
  float spread=t*(.48+.47*t)*rise*(1.-arc*.71);
  // The crown expands and contracts with nozzle pressure.
  spread*=1.+.18*sin(phase+12.*t);
  float wobble=sin(32.*t-clock*5.+a)*.026+.013*sin(99.*t-clock*9.+a);
  p.xz+=vec2(cos(a),sin(a))*spread*(.53+.38*cos(a*4.));
  p.x+=(wobble+.05*sin(phase))*lift;
  p.y+=height*lift*(.957+.043*cos(a+clock))+.022*lift*sin(a+45.*t-clock*8.);
  p.x+=position.x*(.068+.053*lift)*flow.z;
  st.y=t;
 `,`
  void main(){
   float t=st.y;
   float core=exp(-pow(abs(st.x-.5)*3.6,2.));
   float shimmer=.71+.29*sin(t*103.-clock*8.+tint.g*12.);
   float falling=1.-.71*smoothstep(.38,.76,t);
   falling*=1.-smoothstep(.87,1.,t);
   float caustic=sin(287.*t-clock*16.+tint.x*5.)*.17;
   vec3 c=mix(tint,vec3(1.),.026+.205*sin(3.14159*t)+.53*exp(-t*26.)+caustic*.32);
   gl_FragColor=vec4(c,light*core*(shimmer+.065)*falling*.62);
  }`);
 // Droplets fall away from each jet, breaking up the smooth outer edge.
 // Instanced quads retain their motion even on GPUs with small point sizes.
 const spray=new T.BufferGeometry(),cloud=[],st=[],tri=[];
 for(let n=0;n<56;n++){
  const a=rand()*Math.PI*2,seed=rand();
  for(let j=0;j<4;j++){cloud.push(a,seed,randSize(n));st.push(j%2,Math.floor(j/2))}
  const v=n*4;tri.push(v,v+1,v+2,v+2,v+1,v+3);
 }
 function randSize(n){return .5+.5*Math.sin(n*87.31)}
 spray.setIndex(tri);spray.setAttribute('position',new T.Float32BufferAttribute(cloud,3));spray.setAttribute('uv',new T.Float32BufferAttribute(st,2));
 layer(spray,`
  float a=position.x+jet.w;
  float t=fract(position.y+clock*.54+jet.w);
  float fall=4.*t*(1.-t);
  float dist=t*(.32+.84*position.z)*rise;
  p.xz+=vec2(cos(a),sin(a))*dist+flow.xy*t*rise;
  p.y+=fall*height*(.89+.13*position.z);
  p.xy+=(st-.5)*vec2(.068,.10+.14*abs(t-.5));
  light*=.43*fall;
 `,`
  void main(){
   vec2 v=st-.5;
   gl_FragColor=vec4(tint+.25,light*exp(-dot(v,v)*14.));
  }`);
 // Small incandescent nozzle cores.
 layer(new T.PlaneGeometry(1,1),`
  p.x+=position.x*.91;p.y+=position.y*.86;
 `,`
  void main(){
   vec2 d=st-.5;
   float r=length(d*vec2(.88,1.65));
   float a=.62*exp(-r*7.8)+1.22*exp(-r*26.);
   gl_FragColor=vec4(tint+vec3(.59),light*a);
  }`,true);
 return uniforms;
}
