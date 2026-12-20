// Coordinates follow the Blender survey, in metres (Z up).
const anchors = {
  archive: [8.2, -.8, 3.2],
  interior: [-4.55, -6.25, .95],
  entry: [2.8, 2.35, 2.55],
  dining: [7.3, 4.1, 2.27],
  salon: [13.25, 4.05, 2.82],
  sewing: [-5.11, -8.53, 1.17],
};
const openingAngle = -0.29;
const centre = [7, 0, 3.5];
const pitch = 0.31;
const siteGrid = { left: -11, right: 26, front: -17, back: -9, height: -0.22 };

function separatePins(points, width, height) {
  const gap = 44;
  for (let pass = 0; pass < 8; pass++) {
    let overlaps = false;
    for (const [index, point] of points.entries()) {
      for (let prior = 0; prior < index; prior++) {
        const other = points[prior];
        const dx = point.x - other.x;
        const dy = point.y - other.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= gap - .2) continue;
        overlaps = true;
        const offset = distance ? (gap - distance) / 2 : gap / 2;
        const x = distance ? dx / distance * offset : offset;
        const y = distance ? dy / distance * offset : 0;
        point.x = Math.max(22, Math.min(width - 22, point.x + x));
        point.y = Math.max(22, Math.min(height - 22, point.y + y));
        other.x = Math.max(22, Math.min(width - 22, other.x - x));
        other.y = Math.max(22, Math.min(height - 22, other.y - y));
      }
    }
    if (!overlaps) break;
  }
}

async function loadWire(section, canvas) {
  const response = await fetch(section.dataset.mesh);
  if (!response.ok) throw Error("House geometry unavailable");
  const buffer = await response.arrayBuffer();
  if (!buffer.byteLength || buffer.byteLength % 12) throw Error("House geometry is incomplete");
  const segments = new Int16Array(buffer);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("House canvas unavailable");

  return {
    draw(w, h, angle, unit, centre, pitch) {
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
      const scale = 1 / unit;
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
  for (const pin of pins) {
    const line = document.createElement("span");
    line.className = "room-pin-line";
    line.setAttribute("aria-hidden", "true");
    pin.append(line);
  }
  const information = document.getElementById("information");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let angle = openingAngle;
  const controls = section.querySelector(".survey-controls");
  const lines = controls?.querySelector("[data-lines]");
  let stop = "all";
  function selectStop(key) {
    stop = key;
    angle = openingAngle;
    wireWidth = undefined;
    for (const button of controls.querySelectorAll("[data-stop]")) {
      button.setAttribute("aria-pressed", String(button.dataset.stop === key));
    }
    for (const note of section.querySelectorAll("[data-note]")) {
      note.hidden = note.dataset.note !== key;
    }
    schedule();
  }
  controls?.addEventListener("click", event => {
    const key = event.target.dataset.stop;
    if (key) selectStop(key);
    if (event.target === lines) {
      const outline = section.classList.toggle("house-tracing");
      lines.setAttribute("aria-pressed", String(outline));
      section.style.setProperty("--house-surface", outline ? "0" : "1");
      schedule();
    }
  });
  let idleOffset = 0, idleTime = 0, lastIdleFrame = 0;
  let inView = false;
  let frame = 0;
  let dragging;
  information?.addEventListener("close", schedule);

  function draw(now) {
    frame = 0;
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) return;
    const facingFront = Math.acos(Math.cos(angle - openingAngle)) < .25;
    const idle = !controls && textured && inView && facingFront && !document.hidden && !reducedMotion.matches
      && !dragging && !information?.open
      && (document.documentElement.hasAttribute("data-pointer-input") || !view.querySelector(":focus-visible"))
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
    const focus = anchors[stop] || centre;
    const close = focus !== centre;
    const elevation = close && stop !== "archive" ? 1.05 : pitch;
    const detail = stop === "sewing" || stop === "interior";
    const unit = close ? Math.max((detail ? 5 : 10) / w, (detail ? 4 : 8) / h) : Math.max((w < 600 ? 43 : 47) / w, 17 / h);
    let project = textured?.draw(w, h, orientation, unit, focus, elevation);
    // Repaint the survey only while its lines contribute to the composition.
    if (wire && (!textured || section.classList.contains("house-tracing"))) {
      if (!textured || w !== wireWidth || h !== wireHeight || orientation !== wireAngle) {
        const wireProjection = wire.draw(w, h, orientation, unit, focus, elevation);
        project ??= wireProjection;
        wireWidth = w;
        wireHeight = h;
        wireAngle = orientation;
      }
    }
    if (!project) return;
    const points = [];
    for (const pin of pins) {
      const anchor = anchors[pin.dataset.anchor];
      if (!anchor) continue;
      const [x, y] = project(anchor);
      pin.hidden = x < 16 || x > w - 16 || y < 16 || y > h - 16;
      if (!pin.hidden) points.push({ pin, x, y, anchorX: x, anchorY: y });
    }
    separatePins(points, w, h);
    for (const { pin, x, y, anchorX, anchorY } of points) {
      const dx = anchorX - x, dy = anchorY - y;
      pin.style.left = x + "px";
      pin.style.top = y + "px";
      pin.style.setProperty("--pin-line", Math.hypot(dx, dy) + "px");
      pin.style.setProperty("--pin-bearing", Math.atan2(dy, dx) + "rad");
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
    if (event.key === "Home" && controls) selectStop("all");
    else if (event.key === "Home") angle = openingAngle;
    else angle += event.key === "ArrowLeft" ? -.18 : .18;
    schedule();
  });
  function ready() {
    canvas.dataset.renderMode = textured ? "textured" : "outline";
    canvas.hidden = false;
    if (controls) {
      controls.hidden = false;
      lines.hidden = !(wire && textured);
      if (stop === "all") selectStop(stop);
    }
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
      textured = await loadHouseModel(section.dataset.model, surface, centre, pitch, siteGrid, section.dataset.bundle);
      canvas.before(surface);
      ready();
    }),
  ]);
}
