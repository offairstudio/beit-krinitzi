import * as T from '../vendor/three/three.js';

// Everything, including the DOM keys, is measured in multiples of a key width.
// Each live control uses its panel’s projection, including the view down onto the desk.
function finish(stops, grain) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const ramp = ctx.createLinearGradient(0, 10, 760, 125);
  for (const [at, color] of stops) ramp.addColorStop(at, color);
  ctx.fillStyle = ramp;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let seed = 316;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 1750; i++) {
    ctx.fillStyle = random() > .5 ? '#fff2ca' : '#301707';
    ctx.globalAlpha = grain * random();
    ctx.fillRect(random()*920-152, random()*128, 15+random()*183, .5+random()*.5);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function panel(parent, material, width, height, radius, depth, bevel, x, y, z) {
  const w = width/2-bevel, h = height/2-bevel;
  const r = Math.min(radius, w, h);
  const shape = new T.Shape();
  shape.moveTo(-w+r,-h);
  shape.lineTo(w-r,-h);
  shape.quadraticCurveTo(w,-h,w,-h+r);
  shape.lineTo(w,h-r);
  shape.quadraticCurveTo(w,h,w-r,h);
  shape.lineTo(-w+r,h);
  shape.quadraticCurveTo(-w,h,-w,h-r);
  shape.lineTo(-w,-h+r);
  shape.quadraticCurveTo(-w,-h,-w+r,-h);
  const geo = new T.ExtrudeGeometry(shape, {
    depth, curveSegments: 5, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3
  });
  const {position, normal, uv} = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const top = Math.abs(normal.getY(i)) > .7;
    uv.setXY(i, position.getX(i)/width+.5, top ? position.getZ(i)/depth : position.getY(i)/height+.5);
  }
  const mesh = new T.Mesh(geo, material);
  mesh.position.set(x,y,z-depth-bevel);
  parent.add(mesh);
  return mesh;
}

export function buildHolder(bar) {
  const canvas = bar.querySelector('canvas');
  const faces = [...bar.querySelectorAll('.desk-face')];
  const renderer = new T.WebGLRenderer({ canvas, alpha:true, antialias:true });
  renderer.setClearColor(0,0);
  // Resolve the edges at a fraction of a CSS pixel. WebKit rounds small
  // CSS blur radii differently. Only the case is softened, never the controls.
  const surface = new T.WebGLRenderTarget(1,1,{samples:4});
  const step = new T.Vector2();
  const resolve = new T.Scene();
  const quad = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
    uniforms: { image: {value:surface.texture}, tap:{value:step} },
    vertexShader:`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      uniform sampler2D image;
      uniform vec2 tap;
      varying vec2 vUv;
      void main(){
        vec2 d=vec2(tap.x,-tap.y);
        vec4 col=texture2D(image,vUv)*.36;
        col+=.16*(texture2D(image,vUv+tap)+texture2D(image,vUv-tap)
                +texture2D(image,vUv+d)+texture2D(image,vUv-d));
        if(col.a<.001)discard;
        // Unpremultiply before converting the linear samples to display RGB.
        gl_FragColor = vec4(col.rgb/col.a,col.a);
        #include <colorspace_fragment>
        gl_FragColor.rgb *= col.a;
      }`,
    depthTest:false, depthWrite:false
  }));
  quad.frustumCulled=false;
  resolve.add(quad);
  const screenCamera = new T.Camera();
  const scene = new T.Scene();
  // The vanishing point is above the front edge of the same sheet as the model.
  const camera = new T.PerspectiveCamera(10,1,.1,180);
  const desk = new T.Group();
  desk.rotation.x = .46;
  scene.add(desk);
  const key = new T.DirectionalLight(0xfff4de, 2.05);
  key.position.set(-3,5,5);
  const edge = new T.DirectionalLight(0xffe3bd, 1.28);
  edge.position.set(3,4,-1);
  scene.add(key,edge,new T.HemisphereLight(0xfffaf4,0xc3aba0,1.64));
  const wood = new T.MeshPhongMaterial({map:finish([
    [0,'#492f23'],[.18,'#684731'],[.54,'#563621'],[.79,'#674735'],[1,'#402518']
  ],.18), specular:0x221711, shininess:28});
  const brass = new T.MeshPhongMaterial({map:finish([
    [0,'#94683b'],[.13,'#eac996'],[.34,'#ba8d54'],[.76,'#dfbc81'],[1,'#946b40']
  ],.08),specular:0xb09d81,shininess:30});
  const paper = new T.MeshPhongMaterial({map:finish([
    [0,'#d1b48a'],[.18,'#f3dbb4'],[.48,'#eed4a8'],[.7,'#e6c99a'],[1,'#d8b68a']
  ],.048),specular:0x34281c,shininess:30});
  const dark = new T.MeshPhongMaterial({color:0x211b16, specular:0x1b1510});
  const lining = new T.MeshPhongMaterial({color:0x71563b});
  const mounts = faces.map(() => {
    const base = new T.Group(), leaf = new T.Group();
    const rail = new T.Group();
    base.add(leaf,rail);
    const shadow = new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial({
      transparent:true, depthWrite:false,
      uniforms:{span:{value:0},strength:{value:1}},
      vertexShader:`
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 vUv;
        uniform float span, strength;
        float contact(vec2 p, vec2 halfSize, float blur){
          vec2 d = abs(p)-halfSize;
          float distanceToBox = length(max(d,0.))+min(max(d.x,d.y),0.);
          return 1.-smoothstep(-blur,blur,distanceToBox);
        }
        void main(){
          vec2 p = (vUv-.5)*vec2(span+2.,3.2);
          float occlusion = contact(p,vec2(span*.5+.12,.60),.16);
          float penumbra = contact(p-vec2(.24,.27),vec2(span*.5+.14,.64),.45);
          gl_FragColor = vec4(.107,.060,.028,(.46*occlusion+.30*penumbra)*strength);
        }`
    }));
    shadow.rotation.x = -Math.PI/2;
    shadow.position.z = -.36;
    desk.add(base,shadow);
    return {base,leaf,rail,shadow,local:new T.Matrix4(),screen:new T.Matrix4()};
  });
  function assemble({base,leaf,rail,shadow}, width, isMain) {
    shadow.scale.set(width+2,3.2,1);
    shadow.position.x=base.position.x;
    shadow.material.uniforms.span.value=width;
    // Plinth, stepped brass lip and solid walnut case sit on the paper at y=0.
    panel(rail,dark,width+.24,.085,.023,1.08,.012,0,.043,.18);
    panel(rail,wood,width+.21,.095,.024,1.04,.015,0,.102,.171);
    panel(rail,brass,width+.145,.029,.009,.99,.008,0,.149,.13);
    panel(leaf,wood,width,1.30,.058,.63,.038,0,.65,-.077);
    panel(leaf, brass,width-.055,1.25,.072,.044,.017,0,.65,-.035);
    panel(leaf, dark,width-.121,1.19,.063,.032,.012,0,.65,-.016);
    if (isMain) {
      const cx = -1.218;
      panel(leaf, lining,width-2.62,1.113,.044,.022,.012,cx,.65,.014);
      panel(leaf, paper,width-2.675,1.065,.039,.025,.018,cx,.65,.039);
      for (const dx of [.708,1.856]) {
        panel(leaf,lining,1.074,1.072,.135,.033,.017,width/2-dx,.65,.018);
      }
    } else {
      panel(leaf,brass,1.083,1.083,.132,.04,.016,0,.65,.018);
    }
  }
  let previous = '', values = [0,0];
  function layout() {
    if (bar.hidden || !bar.clientWidth) return;
    const unit = parseFloat(getComputedStyle(bar).fontSize);
    const w = bar.clientWidth/unit, h = canvas.clientHeight/unit;
    const signature = [unit,w,h].join('/');
    if (signature === previous) return;
    previous = signature;
    const ratio = Math.min(2,Math.max(1.5,devicePixelRatio));
    renderer.setSize(Math.round(bar.clientWidth*ratio),Math.round(canvas.clientHeight*ratio),false);
    surface.setSize(canvas.width,canvas.height);
    const soft = Math.min(.75,unit*.016);
    step.set(soft/bar.clientWidth,soft/canvas.clientHeight);
    const focal=w*1.65;
    camera.position.z=focal;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*focal)));
    camera.aspect=w/h;
    camera.setViewOffset(w,h,0,-.68,w,h);
    camera.updateProjectionMatrix();
    for (const [i,face] of faces.entries()) {
      const mount = mounts[i];
      mount.base.traverse(node => node.geometry?.dispose());
      mount.leaf.clear();
      mount.rail.clear();
      const width = parseFloat(getComputedStyle(face).width)/unit;
      mount.base.position.set((face.offsetLeft+face.offsetWidth/2)/unit-w/2,0,0);
      // DOM pixels > local face coordinates > camera > DOM pixels.
      // Project the key tops a few millimetres in front of the wooden case.
      mount.local.makeScale(1/unit,-1/unit,1);
      mount.local.setPosition(-width/2,1.30,.05);
      mount.screen.makeScale(bar.clientWidth/2,-canvas.clientHeight/2,1);
      mount.screen.setPosition(bar.clientWidth/2-face.offsetLeft,bar.clientHeight/2,0);
      assemble(mount,width,i===0);
    }
    render(...values);
  }
  function render(main, close) {
    values = [main,close];
    if (!previous) return;
    mounts.forEach(({base,leaf,rail,shadow},i) => {
      const amount = values[i];
      const rise = Math.max(.001,(amount-.16)/.84);
      base.visible=amount>0;
      rail.scale.y=base.scale.z=Math.max(.001,Math.min(1,amount*4));
      leaf.visible=amount>.16;
      leaf.position.y=.15*rail.scale.y;
      leaf.scale.y=rise;
      leaf.rotation.x=-.09*rise;
      shadow.material.uniforms.strength.value=Math.min(1,amount*4);
    });
    renderer.setRenderTarget(surface);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(resolve,screenCamera);
    mounts.forEach(({leaf,screen,local},i)=>{
      if(!leaf.visible)return;
      const matrix = screen.clone().multiply(camera.projectionMatrix)
        .multiply(camera.matrixWorldInverse).multiply(leaf.matrixWorld).multiply(local);
      matrix.multiplyScalar(1/camera.position.z);
      // Flatten the depth channel only. Buttons retain the projected quadrilateral.
      const m=matrix.elements;
      m[2]=m[6]=m[14]=0;
      m[10]=1;
      faces[i].style.setProperty('--projection','matrix3d('+m.join(',')+')');
    });
  }
  const resize = new ResizeObserver(layout);
  resize.observe(bar);
  faces.forEach(face=>resize.observe(face));
  canvas.addEventListener('webglcontextlost',()=>bar.classList.remove('has-holder'));
  canvas.addEventListener('webglcontextrestored',()=>{
    layout();
    render(...values);
    bar.classList.add('has-holder');
  });
  layout();
  bar.classList.add('has-holder');
  return {layout,render};
}
