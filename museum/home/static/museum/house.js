// Coordinates follow the Blender survey, in metres (Z up).
const rooms = {
  archive: { xyz: [1.2, .45, 3.25], face: -.52, span: .66 },
  interior: { xyz: [8.5, 1.2, 3.05], face: -.34, span: .53 },
  entry: { xyz: [3.0, 2.4, 2.35], face: -1.28, span: .65 },
  dining: { xyz: [7.25, 2.7, 2.7], face: .53, span: .48 },
  salon: { xyz: [12.65, 2.7, 2.65], face: 1.56, span: .68 },
};
const openingAngle = -0.29;
const centre = [7, 0, 3.5];
const pitch = 0.31;
const siteGrid = { left: -11, right: 26, front: -17, back: -9, height: -0.22 };

async function loadWire(section, canvas) {
  const response = await fetch(section.dataset.mesh);
  if (!response.ok) throw Error("House geometry unavailable");
  const buffer = await response.arrayBuffer();
  if (!buffer.byteLength || buffer.byteLength % 12) throw Error("House geometry is incomplete");
  const segments = new Int16Array(buffer);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("House canvas unavailable");

  return {
    draw(w, h, angle) {
      const density = Math.min(devicePixelRatio, 2);
      const width = Math.round(w * density), height = Math.round(h * density);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.setTransform(density, 0, 0, density, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const inset = w * (w < 600 ? .01 : .055);
      ctx.save();
      ctx.beginPath();
      ctx.rect(inset, 0, w - inset * 2, h * .96);
      ctx.clip();
      const cs = Math.cos(angle), sn = Math.sin(angle);
      const scale = Math.min(w / (w < 600 ? 43 : 47), h / 17);
      const rightX = cs * scale, rightY = -sn * scale;
      const downX = -sn * Math.sin(pitch) * scale, downY = -cs * Math.sin(pitch) * scale;
      const downZ = -Math.cos(pitch) * scale;
      const originX = w / 2 - centre[0] * rightX - centre[1] * rightY;
      const originY = h * .46 - centre[0] * downX - centre[1] * downY - centre[2] * downZ;
      function project([x, y, z]) {
        return [originX + x * rightX + y * rightY, originY + x * downX + y * downY + z * downZ];
      }
      function line(x1, y1, z1, x2, y2, z2) {
        ctx.moveTo(originX + x1 * rightX + y1 * rightY, originY + x1 * downX + y1 * downY + z1 * downZ);
        ctx.lineTo(originX + x2 * rightX + y2 * rightY, originY + x2 * downX + y2 * downY + z2 * downZ);
      }
      const { left, right, front, back, height: ground } = siteGrid;
      ctx.beginPath();
      for (let x = left; x <= right; x++) line(x, front, ground, x, back, ground);
      for (let y = front; y <= back; y++) line(left, y, ground, right, y, ground);
      ctx.strokeStyle = "rgba(248,151,60,.62)";
      ctx.lineWidth = .65;
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i < segments.length; i += 6) {
        line(segments[i] / 100, segments[i + 1] / 100, segments[i + 2] / 100,
          segments[i + 3] / 100, segments[i + 4] / 100, segments[i + 5] / 100);
      }
      ctx.lineWidth = w < 600 ? .66 : .88;
      ctx.strokeStyle = "rgba(248,151,60,.80)";
      ctx.stroke();
      ctx.restore();
      return project;
    },
  };
}

export async function createHouseViewer(section) {
  const view = section.querySelector(".house-view");
  const canvas = view.querySelector(".house-orbit");
  const poster = view.querySelector(".house-poster");
  const surface = document.createElement("canvas");
  surface.className = "house-surface";
  surface.setAttribute("aria-hidden", "true");
  let wire, textured;
  let wireWidth, wireHeight, wireAngle;
  const pins = [...view.querySelectorAll(".room-pin")];
  const cards = [...view.querySelectorAll(".house-inset")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let angle = openingAngle;
  let idleOffset = 0, idleTime = 0, lastIdleFrame = 0;
  let inView = false, pointerOver = false;
  let frame = 0;
  let dragging;
  let selected;

  function showPhoto(pin) {
    selected?.setAttribute("aria-expanded", "false");
    selected = pin;
    for (const card of cards) {
      const open = pin?.getAttribute("aria-controls") === card.id;
      card.hidden = !open;
      if (open) {
        for (const photo of card.querySelectorAll("[data-house-photo]")) {
          photo.hidden = photo.dataset.housePhoto !== pin.dataset.photo;
        }
      }
    }
    pin?.setAttribute("aria-expanded", "true");
    schedule();
  }
  for (const pin of pins) {
    pin.addEventListener("click", () => {
      showPhoto(pin.dataset.photo && pin !== selected ? pin : null);
    });
  }
  function closePhoto() {
    const trigger = selected;
    showPhoto(null);
    (trigger?.hidden ? canvas : trigger)?.focus({ preventScroll: true });
  }
  for (const card of cards) card.querySelector("button").addEventListener("click", closePhoto);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && selected && !document.querySelector("dialog[open]")) closePhoto();
  });

  function draw(now) {
    frame = 0;
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) return;
    const facingFront = Math.acos(Math.cos(angle - openingAngle)) < .25;
    const idle = textured && inView && facingFront && !document.hidden && !reducedMotion.matches
      && !dragging && !selected && !pointerOver && !view.querySelector(":focus-visible")
      && !section.classList.contains("house-tracing");
    if (idle) {
      if (lastIdleFrame) idleTime += Math.min(now - lastIdleFrame, 50);
      idleOffset = .10 * Math.sin(idleTime * Math.PI * 2 / 10400);
      lastIdleFrame = now;
      schedule();
    } else {
      lastIdleFrame = 0;
    }
    const orientation = angle + idleOffset;
    let project = textured?.draw(w, h, orientation);
    // Repaint the survey only while its lines contribute to the composition.
    if (wire && (!textured || section.classList.contains("house-tracing"))) {
      if (!textured || w !== wireWidth || h !== wireHeight || orientation !== wireAngle) {
        const wireProjection = wire.draw(w, h, orientation);
        project ??= wireProjection;
        wireWidth = w;
        wireHeight = h;
        wireAngle = orientation;
      }
    }
    if (!project) return;
    for (const pin of pins) {
      const room = rooms[pin.dataset.anchor];
      if (!room) continue;
      const [x, y] = project(room.xyz);
      const distance = Math.acos(Math.cos(orientation - room.face));
      const exposure = Math.max(0, Math.min(1, (room.span - distance) / .15));
      pin.hidden = !exposure || x < 16 || x > w - 16 || y < 16 || y > h - 16;
      pin.inert = pin.hidden || exposure < .45;
      pin.style.setProperty("--pin-exposure", exposure);
      if (pin === selected && pin.inert) showPhoto(null);
      pin.style.left = x + "px";
      pin.style.top = y + "px";
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  new ResizeObserver(schedule).observe(view);
  section.addEventListener("housetrace", schedule);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    schedule();
  }, { threshold: .15 }).observe(view);
  view.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "touch") return;
    pointerOver = true;
    schedule();
  });
  view.addEventListener("pointerleave", () => {
    pointerOver = false;
    schedule();
  });
  view.addEventListener("focusin", schedule);
  view.addEventListener("focusout", schedule);
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) idleOffset = idleTime = 0;
    schedule();
  });
  document.addEventListener("visibilitychange", schedule);
  function takeControl() {
    angle += idleOffset;
    idleOffset = idleTime = 0;
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    takeControl();
    dragging = { id: event.pointerId, x: event.clientX, angle };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (dragging?.id !== event.pointerId) return;
    angle = dragging.angle + (event.clientX - dragging.x) * .009;
    schedule();
  });
  canvas.addEventListener("lostpointercapture", () => {
    dragging = null;
    schedule();
  });
  canvas.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home"].includes(event.key)) return;
    event.preventDefault();
    takeControl();
    if (event.key === "Home") angle = openingAngle;
    else angle += event.key === "ArrowLeft" ? -.18 : .18;
    schedule();
  });
  function ready() {
    canvas.dataset.renderMode = textured ? "textured" : "outline";
    canvas.hidden = false;
    view.classList.toggle("house-layers", Boolean(wire && textured));
    schedule();
    if (poster) poster.hidden = true;
  }
  // Either renderer can work on its own. Keep the first one usable while
  // textures decode or if the other representation is unavailable.
  await Promise.allSettled([
    loadWire(section, canvas).then((drawing) => {
      wire = drawing;
      ready();
    }),
    import("./house-model.js").then(async ({ loadHouseModel }) => {
      textured = await loadHouseModel(section.dataset.model, surface, centre, pitch, siteGrid);
      canvas.before(surface);
      ready();
    }),
  ]);
}
