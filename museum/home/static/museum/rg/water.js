import * as T from '../vendor/three/three.js';

// Mirror the actual planting, bridge and masonry in the final pose. The
// camera is fixed so only the opening needs more than one reflection pass.
export function pondReflection(mesh,sky,strength=.5){
 const target=new T.WebGLRenderTarget(640,392,{depthBuffer:true});
 const mirror=new T.OrthographicCamera();
 const project=new T.Matrix4();
 const surface=new T.Vector3(),line=new T.Vector3(),eye=new T.Vector3();
 const level=new T.Plane(new T.Vector3(0,1,0),0);
 const params={
  poolView:{value:target.texture},poolMatrix:{value:project},
  poolSky:{value:new T.Color(sky)},poolGain:{value:0}
 };
 mesh.material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,params);
  shader.vertexShader='uniform mat4 poolMatrix;varying vec4 poolCoord;\n'+shader.vertexShader.replace(
   '#include <project_vertex>','#include <project_vertex>\n poolCoord=poolMatrix*modelMatrix*vec4(transformed,1.);');
  shader.fragmentShader='uniform sampler2D poolView;uniform vec3 poolSky;uniform float poolGain;varying vec4 poolCoord;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 uvLake=poolCoord.xy/poolCoord.w*.5+.5;
   float wave=sin(uvLake.y*785.+sin(uvLake.x*39.))+.6*sin(uvLake.y*1510.+uvLake.x*127.);
   vec4 mirrorColor=texture2D(poolView,uvLake+vec2(.0027*wave,.0019*sin(uvLake.x*52.+wave)));
   vec3 env=mirrorColor.rgb+(1.-mirrorColor.a)*poolSky;
   outgoingLight=mix(outgoingLight,env,poolGain)+vec3(.044*pow(max(0.,wave*.622),8.));
   #include <opaque_fragment>
  `);
 };
 let last=-1;
 return (renderer,scene,camera,progress)=>{
  params.poolGain.value=strength*T.MathUtils.smoothstep(progress,.24,.84);
  if(progress<.24){last=-1;return}
  if(Math.abs(progress-last)<.19&&!(progress===1&&last!==1))return;
  last=progress;
  mesh.getWorldPosition(surface);
  eye.copy(camera.position);eye.y=2*surface.y-eye.y;
  camera.getWorldDirection(line);line.y*=-1;
  mirror.copy(camera);mirror.position.copy(eye);mirror.lookAt(eye.add(line));
  mirror.updateMatrixWorld();
  project.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
  const prev=renderer.getRenderTarget(),clip=renderer.clippingPlanes;
  level.constant=-surface.y-.003;
  renderer.clippingPlanes=[level];
  mesh.visible=false;
  try{
   renderer.setRenderTarget(target);
   renderer.render(scene,mirror);
  }finally{
   renderer.setRenderTarget(prev);renderer.clippingPlanes=clip;
   mesh.visible=true;
  }
 };
}
