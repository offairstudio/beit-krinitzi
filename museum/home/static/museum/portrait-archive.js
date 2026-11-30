import { demoFirstFrame, demoOutline, outlineRows, plateOutlines, siteOutline } from "./portrait-contours.js";

const svgNamespace = "http://www.w3.org/2000/svg";
const clamp = (value) => Math.max(0, Math.min(1, value));
const mix = (a, b, t) => a + (b - a) * t;

function ease(value, start, end) {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}

const rows = { top: 0, middle: 1, bottom: 2, face: 3 };

function outlineAt(track, time) {
  const frame = time * 25;
  if (track === "demo") {
    // Resolve the silhouette of the displayed frame, including the held ending.
    const index = Math.max(0, Math.min(demoOutline.length - 1, Math.floor(frame + .0001) - demoFirstFrame));
    return demoOutline[index];
  }
  const next = siteOutline.findIndex(([sample]) => sample >= frame);
  if (next <= 0) return siteOutline.at(next).slice(1);
  const [start, ...from] = siteOutline[next - 1];
  const [end, ...to] = siteOutline[next];
  return from.map((value, i) => mix(value, to[i], (frame - start) / (end - start)));
}

function frameBox(media, scene, sceneBounds, demoPlate, screenToLocal) {
  const sourceWidth = media.videoWidth || media.naturalWidth || media.width;
  const sourceHeight = media.videoHeight || media.naturalHeight || media.height;
  if (!sourceWidth || !sourceHeight) return null;
  if (demoPlate) {
    // The preview fills the upper clearance and outer edges around this fitted plate.
    const style = getComputedStyle(scene, "::after");
    const border = parseFloat(style.width);
    if (style.content !== "none" && border > 0) {
      const root = document.documentElement;
      const nav = parseFloat(getComputedStyle(root).scrollPaddingTop);
      const gutter = Math.min(20, Math.max(12, root.clientWidth * .011574));
      const clearance = nav + gutter;
      const height = sceneBounds.height - Math.max(0, (clearance - .079 * sceneBounds.height) / .921);
      return { left: (sceneBounds.width - height * sourceWidth / sourceHeight) / 2,
        top: sceneBounds.height - height, width: height * sourceWidth / sourceHeight, height };
    }
  }
  const bounds = media.getBoundingClientRect();
  const boxWidth = screenToLocal ? media.offsetWidth : bounds.width;
  const boxHeight = screenToLocal ? media.offsetHeight : bounds.height;
  const center = screenToLocal?.transformPoint({ x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 });
  const left = center ? center.x - boxWidth / 2 : bounds.left - sceneBounds.left;
  const top = center ? center.y - boxHeight / 2 : bounds.top - sceneBounds.top;
  const scale = Math.max(boxWidth / sourceWidth, boxHeight / sourceHeight);
  const width = sourceWidth * scale, height = sourceHeight * scale;
  const [x = .5, y = .5] = [...getComputedStyle(media).objectPosition.matchAll(/(-?[\d.]+)%/g)]
    .map(match => Number(match[1]) / 100);
  return { left: left + (boxWidth - width) * x, top: top + (boxHeight - height) * y, width, height };
}

function outlinePoint(box, outline, side, row) {
  const x = outline[row * 2 + Number(side > 0)] / 10000;
  return {
    x: box.left + x * box.width,
    y: box.top + outlineRows[row] * box.height,
  };
}

export function createPortraitArchive(portrait) {
  const surface = portrait?.querySelector(".archives");
  if (!surface) return;
  const plate = portrait.querySelector(".cover");
  const lines = surface.querySelector(".archive-lines");
  if (!plate || !lines) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const cards = [...surface.querySelectorAll(".archive-card")].map((card) => {
    const line = document.createElementNS(svgNamespace, "path");
    line.setAttribute("pathLength", "1");
    lines.append(line);
    return {
      card, line,
      button: card.querySelector("button"),
      point: card.querySelector(".archive-link-point"),
      order: Number(card.dataset.order),
      side: card.dataset.side === "right" ? 1 : -1,
      row: rows[card.dataset.row],
      position: [0, 0],
      target: [0, 0],
    };
  });
  let frame = 0, lastTime = 0, selected;
  let scene = { progress: 1 }, inView = false;

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function select(card) {
    selected?.button.setAttribute("aria-expanded", "false");
    selected = card;
    selected?.button.setAttribute("aria-expanded", "true");
  }
  function render(now) {
    frame = 0;
    const { progress, video, time, plateMix, interactive, track, visible } = scene;
    const moving = !still.matches;
    const floating = moving && inView && visible !== false && progress > 0 && !document.hidden;
    const delta = Math.min(36, now - (lastTime || now - 16));
    lastTime = now;
    for (const item of cards) {
      const start = item.order * .095;
      const reveal = ease(progress, start + .055, start + .43);
      item.trace = ease(progress, start - .025, start + .35);
      item.card.style.setProperty("--card-reveal", reveal);
      item.button.disabled = interactive === false || reveal < .72;
      if (item === selected && item.button.disabled) select(null);

      for (let i = 0; i < 2; i++) {
        const goal = moving && !item.button.disabled ? item.target[i] : 0;
        item.position[i] = Math.abs(goal - item.position[i]) < .012 || !moving
          ? goal : mix(item.position[i], goal, 1 - Math.exp(-delta / 58));
      }
      const [x, y] = item.position;
      const phase = item.order * 2.4;
      const driftX = floating ? reveal * Math.sin(now / 1150 + phase) * 2.3 : 0;
      const driftY = floating ? reveal * (
        Math.cos(now / 980 + phase) * 4 + Math.sin(now / 1680 + phase) * .8
      ) : 0;
      item.card.style.setProperty("--float-x", (x * 12 + driftX) + "px");
      item.card.style.setProperty("--float-y", (y * 9 - (Math.abs(x) + Math.abs(y)) * 2 + driftY) + "px");
    }

    if (progress > 0 && visible !== false) {
      const rotating = portrait.parentElement.classList.contains("portrait-leaving");
      const bounds = surface.getBoundingClientRect();
      const width = rotating ? surface.clientWidth : bounds.width;
      const height = rotating ? surface.clientHeight : bounds.height;
      const view = { left: bounds.left, top: bounds.top, width, height };
      const viewBox = `0 0 ${width} ${height}`;
      if (lines.getAttribute("viewBox") !== viewBox) lines.setAttribute("viewBox", viewBox);
      // Measure the connections in the artwork's own coordinate space during the tilt.
      const transform = rotating ? lines.getScreenCTM() : null;
      const screenToLocal = transform ? DOMMatrix.fromMatrix(transform).inverse() : null;
      const demoPlate = plate.getAttribute("src").endsWith("/frames/standing.webp");
      const plateKey = demoPlate ? "demo" : "standard";
      const photo = frameBox(plate, portrait, view, demoPlate, screenToLocal);
      const film = video && getComputedStyle(video).visibility !== "hidden"
        ? frameBox(video, portrait, view, false, screenToLocal) : null;
      const outline = film && outlineAt(track, time);
      const blend = !film ? 1 : !photo ? 0 : plateMix;
      const matteReveal = film && track === "demo" ? ease(time, demoFirstFrame / 25, 2.64) : 1;
      const endpoints = cards.map(item => item.point.getBoundingClientRect());
      cards.forEach((item, i) => {
        if (!film && !photo) {
          item.line.style.opacity = 0;
          return;
        }
        const { side, trace } = item;
        // Keep the top two connections visible beside the head in the narrow crop.
        const row = item.row === rows.top && portrait.clientWidth <= 700 ? rows.face : item.row;
        const a = film && outlinePoint(film, outline, side, row);
        const b = photo && outlinePoint(photo, plateOutlines[plateKey], side, row);
        const from = a && b ? { x: mix(a.x, b.x, blend), y: mix(a.y, b.y, blend) } : a || b;
        const edge = endpoints[i];
        const point = { x: edge.left + edge.width / 2, y: edge.top + edge.height / 2 };
        const anchor = screenToLocal?.transformPoint(point);
        const x = anchor?.x ?? point.x - bounds.left;
        const y = anchor?.y ?? point.y - bounds.top;
        const space = (x - from.x) * side;
        const reach = (x - from.x) * .4;
        const emphasized = item.card.matches(":hover, :focus-within") || item === selected;
        item.line.setAttribute("stroke-dashoffset", String(1 - trace));
        item.line.style.opacity = trace * matteReveal * ease(space, 4, 16) * (emphasized ? .79 : .32);
        item.line.setAttribute("d", `M ${from.x} ${from.y} C ${from.x + reach} ${from.y - 7} ${x - reach} ${y} ${x} ${y}`);
      });
    } else {
      for (const item of cards) item.line.style.opacity = 0;
    }
    if (floating) schedule();
  }

  for (const item of cards) {
    function follow(event) {
      if (still.matches || !["mouse", "pen"].includes(event.pointerType)) return;
      const hit = item.button.getBoundingClientRect();
      if (!hit.width || !hit.height) return;
      item.target = [
        clamp((event.clientX - hit.left) / hit.width) * 2 - 1,
        clamp((event.clientY - hit.top) / hit.height) * 2 - 1,
      ];
      schedule();
    }
    item.button.addEventListener("pointerenter", (event) => {
      delete item.card.dataset.captionDismissed;
      follow(event);
    });
    item.button.addEventListener("pointermove", follow);
    item.button.addEventListener("pointerleave", () => {
      item.target = [0, 0];
      schedule();
    });
    item.button.addEventListener("focus", () => {
      delete item.card.dataset.captionDismissed;
      schedule();
    });
    item.button.addEventListener("blur", schedule);
    item.button.addEventListener("click", () => {
      delete item.card.dataset.captionDismissed;
      select(selected === item ? null : item);
      schedule();
    });
    item.button.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (selected === item) select(null);
      item.card.dataset.captionDismissed = "";
      schedule();
    });
  }
  document.addEventListener("pointerdown", (event) => {
    if (selected && !selected.card.contains(event.target)) {
      select(null);
      schedule();
    }
  });
  new ResizeObserver(schedule).observe(surface);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    schedule();
  }).observe(portrait);
  document.addEventListener("visibilitychange", schedule);
  plate.addEventListener("load", schedule);
  still.addEventListener("change", schedule);
  schedule();
  return {
    update(state) {
      scene = state;
      schedule();
    },
  };
}
