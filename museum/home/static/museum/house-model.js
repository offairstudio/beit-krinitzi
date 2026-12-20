import {
  ACESFilmicToneMapping, BufferGeometry, DirectionalLight, HemisphereLight,
  LineBasicMaterial, LineSegments, OrthographicCamera, Scene, Vector3, WebGLRenderer,
} from "./vendor/three/three.js";
import { GLTFLoader } from "./vendor/three/loader.js";

// Use a single cancellable request for the building, keeping its textures
// relative to the original glTF. The wireframe is independent of this request.
async function loadSurvey(url, bundle) {
  const loader = new GLTFLoader();
  if (!bundle || typeof DecompressionStream === "undefined") return loader.loadAsync(url);

  const request = new AbortController();
  const cancel = () => request.abort();
  window.addEventListener("pagehide", cancel, { once: true });
  try {
    const response = await fetch(bundle, { signal: request.signal });
    if (!response.ok) return loader.loadAsync(url);
    // On navigation WebKit can cancel a pending read before firing pagehide.
    // Only try the larger source when a complete bundle fails to decode.
    const file = await response.blob();
    return await decodeSurvey(file, loader, url, request.signal);
  } finally {
    window.removeEventListener("pagehide", cancel);
  }
}

async function decodeSurvey(file, loader, url, signal) {
  try {
    // Inspect the payload in case the server already decoded the gzip stream.
    const header = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    const bytes = header[0] === 0x1f && header[1] === 0x8b
      ? await new Response(file.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()
      : await file.arrayBuffer();
    signal.throwIfAborted();
    return await loader.parseAsync(bytes, new URL(".", new URL(url, document.baseURI)).href);
  } catch (error) {
    if (signal.aborted) throw error;
    return loader.loadAsync(url);
  }
}

// The survey is authored Z-up in Blender. glTF maps (x, y, z) to (x, z, -y).
export async function loadHouseModel(url, canvas, centre, pitch, grid, bundle) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  try {
    const { scene: model } = await loadSurvey(url, bundle);
    // The exhibition view places the house on the survey grid.
    model.traverse((object) => {
      if (!object.isMesh) return;
      for (const material of [object.material].flat()) {
        if (material.name === "Site earth" || material.name === "Site pale paving") material.visible = false;
      }
    });
    const scene = new Scene();
    scene.add(model, new HemisphereLight(0xfff2dd, 0x79736b, 1.65));
    const key = new DirectionalLight(0xffeed3, 2.35);
    key.position.set(-16, 27, 17);
    scene.add(key);
    const fill = new DirectionalLight(0xffefe0, .65);
    fill.position.set(12, 7, -15);
    scene.add(fill);
    const axis = ([x, y, z]) => new Vector3(x, z, -y);
    const points = [];
    for (let x = grid.left; x <= grid.right; x++) {
      points.push(axis([x, grid.front, grid.height]), axis([x, grid.back, grid.height]));
    }
    for (let y = grid.front; y <= grid.back; y++) {
      points.push(axis([grid.left, y, grid.height]), axis([grid.right, y, grid.height]));
    }
    scene.add(new LineSegments(new BufferGeometry().setFromPoints(points),
      new LineBasicMaterial({ color: 0xf8973c, opacity: .31, transparent: true, toneMapped: false })));

    const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 140);

    let width, height, previousUnit;
    return {
      draw(w, h, angle, unit, focus = centre, elevation = pitch) {
        const target = axis(focus);
        if (width !== w || height !== h || previousUnit !== unit) {
          previousUnit = unit;
          width = w;
          height = h;
          renderer.setSize(w, h, false);
          camera.left = -w * unit / 2;
          camera.right = -camera.left;
          camera.top = h * unit * .46;
          camera.bottom = -h * unit * .54;
          camera.updateProjectionMatrix();
        }
        const distance = 65;
        const radius = distance * Math.cos(elevation);
        camera.position.copy(target).add(new Vector3(-Math.sin(angle) * radius,
          distance * Math.sin(elevation), Math.cos(angle) * radius));
        camera.lookAt(target);
        renderer.render(scene, camera);
        return (xyz) => {
          const screen = axis(xyz).project(camera);
          return [(screen.x + 1) * w / 2, (1 - screen.y) * h / 2];
        };
      },
    };
  } catch (error) {
    renderer.dispose();
    throw error;
  }
}
