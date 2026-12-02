import { createScrollVideo } from "./scroll-video.js";

// Coordinates in the four 1672 × 941 production plates, expressed as fractions.
const W = 1672, H = 941;
const handoffScreens = 1.94;
const deskEntry = .82;
// Card proportions and angles from the portrait-to-desk frame in Figma.
const cardWidth = 1410, portraitHeight = 1102.378, deskHeight = 842.899;
const fork = [.505, .467];
const villageFork = [.505, .50];
// Registration of the painted streets on the tilted desk, centred on the main fork.
const mapOnDesk = new DOMMatrix([.5462, .0036 * H / W, .0325 * W / H, .325, .0549 * W, .5914 * H]);
const deskFromMap = mapOnDesk.inverse();
const unit = value => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * t;
function ease(t, a, b) {
  const k = unit((t - a) / (b - a));
  return k * k * (3 - 2 * k);
}
function point(matrix, [x, y]) {
  return matrix.transformPoint({ x: x * W, y: y * H });
}
// Aim the camera at a place on a plate. Keep the viewport inside the photograph.
function camera(w, h, zoom, subject, screen) {
  const s = Math.max(w / W, h / H) * zoom;
  const x = Math.min(0, Math.max(w - W * s, screen[0] * w - subject[0] * W * s));
  const y = Math.min(0, Math.max(h - H * s, screen[1] * h - subject[1] * H * s));
  return new DOMMatrix([s, 0, 0, s, x, y]);
}
function between(start, end, t) {
  return new DOMMatrix(["a", "b", "c", "d", "e", "f"].map(key => mix(start[key], end[key], t)));
}
const stations = [
  { at: [.50, .47], window: [.375, .41, .51, .55] },
  { at: [.465, .437], window: [.59, .63, .715, .755] },
  { at: [.272, .59], window: [.785, .835, .94, .985] },
];
// The two takes meet on frame 87. The ink-to-earth section gets 1.72 viewport
// heights. Scrub the walkers all the way to the final frame before releasing the stage.
const takeStops = [[.19, 16], [.42, 87], [.545, 113], [.745, 158], [.95, 231]];
// Once the stage releases, keep the walkers moving as the gallery starts
// entering from below. Land before the fixed navigation reaches their faces.
const exitStops = [...takeStops.slice(0, -1), [.86, 199], [1.04, 231]];
const takeStations = [
  { track: [[70,.50,.51], [87,.508,.51], [109,.508,.52]], window: [.376, .407, .468, .50] },
  { track: [[114,.439,.456], [123,.434,.496], [132,.420,.52], [141,.407,.555],
            [150,.396,.58], [159,.385,.609], [168,.379,.627]], window: [.58, .62, .72, .77] },
  { track: [[159,.435,.65], [179,.418,.687], [200,.418,.704], [231,.432,.714]],
    window: [.78, .82, .89, .94] },
];
function trackedPoint(frame, track) {
  for (let i = 1; i < track.length; i++) {
    const [a, x1, y1] = track[i - 1], [b, x2, y2] = track[i];
    if (frame <= b) {
      const t = unit((frame - a) / (b - a));
      return [mix(x1, x2, t), mix(y1, y2, t)];
    }
  }
  return track.at(-1).slice(1);
}
function takeFrame(p, stops) {
  for (let i = 1; i < stops.length; i++) {
    const [a, first] = stops[i - 1], [b, last] = stops[i];
    if (p < b) return Math.round(mix(first, last, unit((p - a) / (b - a))));
  }
  return stops.at(-1)[1];
}
function progressForFrame(frame, stops) {
  for (let i = 1; i < stops.length; i++) {
    const [a, first] = stops[i - 1], [b, last] = stops[i];
    if (frame < last) return mix(a, b, unit((frame - first) / (last - first)));
  }
  return stops.at(-1)[0];
}
function exposure(p, [a, b, c, d]) {
  return ease(p, a, b) * (1 - ease(p, c, d));
}

export function createMapJourney(opening, schedule) {
  const map = opening.nextElementSibling;
  if (!map?.matches(".map-story[data-map-preview]:not([data-film])")) return;
  const desk = map.querySelector(".desk");
  const frames = [...map.querySelectorAll(".map-frame")];
  const sections = [desk, ...frames];
  const comparison = map.nextElementSibling;
  const streetExit = map.dataset.mapPreview && comparison?.matches(".comparison");
  const stops = streetExit ? exitStops : takeStops;
  const photos = sections.map(section => section?.querySelector("img.cover"));
  if (frames.length !== stations.length || photos.some(photo =>
    !photo || (photo.complete && photo.currentSrc && !photo.naturalWidth))) return;
  const original = photos.map(img => ({ parent: img.parentNode, loading: img.loading }));
  const pins = frames.map(f => f.querySelector(".map-pin"));
  const passage = document.createElement("div");
  passage.className = "city-passage";
  if (streetExit) passage.classList.add("to-comparison");
  const portraitArrival = opening.querySelector(".portrait-arrival");
  opening.before(passage);
  passage.append(opening, map);
  // Keep the portrait link in document flow while the two scenes overlap.
  if (portraitArrival) {
    passage.style.setProperty("--rise-distance", opening.style.getPropertyValue("--rise-distance"));
    passage.prepend(portraitArrival);
  }
  const stage = document.createElement("div");
  stage.className = "journey-stage";
  const picture = document.createElement("div");
  picture.className = "journey-picture";
  const world = document.createElement("div");
  world.className = "journey-landscape";
  world.setAttribute("aria-hidden", "true");
  const arrivals = [
    [map, "desk-arrival"], [frames[0], "junction-arrival"], [frames.at(-1), "street-arrival"],
  ].filter(([section]) => section.id).map(([section, className]) => {
    const anchor = document.createElement("span");
    anchor.id = section.id;
    anchor.className = className;
    section.removeAttribute("id");
    return { section, anchor };
  });
  map.prepend(...arrivals.map(({ anchor }) => anchor), desk, stage);
  stage.append(picture);
  picture.append(world, ...frames);
  world.append(...photos);
  const subscriptions = new AbortController();
  let previous = "", primed = false, buffering = false, active = true;
  const takeUrl = map.dataset.mapPreview;
  const take = takeUrl ? document.createElement("video") : null;
  const surround = take ? document.createElement("canvas") : null;
  const surroundContext = surround?.getContext("2d", { alpha: false });
  let surroundFrame = -1;
  function refresh() { previous = ""; schedule(); }
  const film = take ? createScrollVideo(take, refresh, subscriptions.signal) : null;
  if (take) {
    surround.className = "journey-surround";
    surround.hidden = true;
    surround.width = 12;
    surround.height = 4;
    take.className = "journey-take";
    take.muted = true;
    take.playsInline = true;
    take.preload = "none";
    world.append(surround, take);
    const options = { signal: subscriptions.signal };
    take.addEventListener("error", () => { destroy(); schedule(); }, options);
  }
  for (const photo of photos) {
    photo.addEventListener("load", () => { previous = ""; schedule(); }, { signal: subscriptions.signal });
    photo.addEventListener("error", () => { destroy(); schedule(); }, { signal: subscriptions.signal });
  }
  for (const pin of pins) {
    const label = document.createElement("span");
    label.className = "pin-label";
    label.textContent = "הידעת?";
    const plus = document.createElement("span");
    plus.className = "plus";
    plus.textContent = "+";
    pin.replaceChildren(plus, label);
    pin.setAttribute("aria-haspopup", "dialog");
  }
  map.classList.add("map-journey");
  map.style.setProperty("--handoff-screens", handoffScreens);
  function draw() {
    if (!active) return false;
    const bounds = map.getBoundingClientRect();
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return false;
    const lead = h * handoffScreens;
    const travel = Math.max(1, bounds.height - h - lead);
    const offset = -bounds.top;
    const filmProgress = Math.min(Math.max(1, stops.at(-1)[0]), Math.max(0, (offset - lead) / travel));
    const p = unit(filmProgress);
    const introScroll = photos[0].naturalWidth ? Math.min(offset, lead) : 0;
    // Prepare the next scene as the visitor approaches the portrait.
    if (!primed && bounds.top < h && bounds.bottom > 0) {
      primed = true;
      photos[0].loading = "eager";
      if (take) {
        take.preload = "metadata";
        take.src = takeUrl;
      }
    }
    if (primed && !buffering && bounds.top < h * .25 && bounds.bottom > 0) {
      buffering = true;
      for (const photo of photos.slice(1)) photo.loading = "eager";
      if (take) take.preload = "auto";
    }
    const key = [w, h, introScroll, filmProgress].join("/");
    const coversPortrait = introScroll >= h * 1.43;
    if (key === previous) return coversPortrait;
    previous = key;

    const mobile = w <= 700;
    const fold = ease(introScroll / h, 0, .55);
    // Ease into the page's scroll speed as the portrait releases from its hold.
    const release = Math.max(0, introScroll / h - .21);
    const departure = release < .38 ? release * release / .76 : release - .19;
    const gridWidth = Math.min(w, 1728) * cardWidth / 1728;
    const portraitCardWidth = mobile ? w * .68 : Math.min(gridWidth, h * .88 * cardWidth / portraitHeight);
    const portraitCardHeight = mobile ? h * .68 : portraitCardWidth * portraitHeight / cardWidth;
    const portraitScale = Math.max(portraitCardWidth / w, portraitCardHeight / h);
    opening.classList.toggle("portrait-leaving", fold > 0);
    opening.style.setProperty("--portrait-fold", fold);
    opening.style.setProperty("--portrait-scale", mix(1, portraitScale, fold));
    opening.style.setProperty("--portrait-crop-x", (w - portraitCardWidth / portraitScale) * fold / 2 + "px");
    opening.style.setProperty("--portrait-crop-y", (h - portraitCardHeight / portraitScale) * fold / 2 + "px");
    opening.style.setProperty("--portrait-departure", -Math.min(1.08, departure) * h + "px");

    // The copy occupies its own place in the page. Only its reveal follows the viewport.
    const reading = introScroll / h;
    desk.style.setProperty("--desk-heading-reveal", ease(reading, .77, 1.07));
    desk.style.setProperty("--desk-body-reveal", ease(reading, .83, 1.14));
    desk.style.setProperty("--desk-link-reveal", ease(reading, .90, 1.20));

    const narrow = unit((1.6 - w / h) / .95);
    const startDesk = lead - h * deskEntry;
    // Grow while the stage is still in flow. Its sticky position is already full bleed.
    const expand = ease(introScroll, startDesk, lead);
    const [firstProgress, firstFrame] = stops[0];
    const targetFrame = p < firstProgress
      ? Math.round(firstFrame * unit((offset - startDesk) / (lead + firstProgress * travel - startDesk)))
      : takeFrame(filmProgress, stops);
    if (film && buffering && bounds.bottom > 0) {
      // Aim inside the requested frame, including during rapid reverse scroll.
      film.seek((targetFrame + .25) / 24, .016);
    }
    const presentedFrame = film ? Math.floor(film.time * 24) : 0;
    const initial = camera(w, h, 1, [mix(.5, .75, narrow), .5], [.5, .5]);
    const villageZoom = ease(p, .49, .82);
    const approachGate = ease(p, .657, .813);
    const town = camera(w, h, mix(1.025, 1.29, villageZoom),
      [mix(villageFork[0], .427, approachGate), mix(villageFork[1], .41, approachGate)], [.50, .515]);
    const junction = point(town, villageFork);
    const plan = camera(w, h, mix(1.08, 1.92, ease(p, .465, .65)), fork, [junction.x / w, junction.y / h]);
    const paper = between(initial.multiply(mapOnDesk), plan, ease(p, .218, .455));
    const deskView = paper.multiply(deskFromMap);
    const street = camera(w, h, mix(1.015, 1.11, ease(p, .715, .97)),
      [mix(.50, .315, narrow), .53], [.5, .53]);
    const views = [deskView, paper, town, street];

    // The camera lifts away from the table while both drawings share the same fork.
    // Reveal the orchard from the far edge of the paper towards the viewer.
    photos[1].style.opacity = ease(p, .313, .447);
    const orchard = ease(p, .505, .685);
    photos[2].style.opacity = take ? orchard : (orchard === 0 ? 0 : 1);
    const edge = (orchard * 1.48 - .24) * 100;
    photos[2].style.maskImage = take || orchard === 1 ? "none" :
      `linear-gradient(to bottom, black ${edge - 24}%, transparent ${edge + 24}%)`;
    photos[3].style.opacity = ease(p, .72, .81);
    world.style.setProperty("--street-shade", streetExit ? 0 : (take ? .18 : .29) * ease(p, .95, 1));

    const waitingForDesk = expand < 1 && presentedFrame > firstFrame;
    picture.classList.toggle("desk-awaiting-film", waitingForDesk);
    const playingTake = take?.classList.contains("ready") && !waitingForDesk;
    if (surround && !playingTake) surround.hidden = true;
    // Keep the journey immersive on a phone. Follow the gate on the approach,
    // then open the crop as we leave the street so both groups come into view.
    const retreat = playingTake && streetExit ? ease(presentedFrame, 189, 231) : 0;
    const deskCardWidth = mobile ? w - 32 : portraitCardWidth;
    const deskCardHeight = deskCardWidth * deskHeight / cardWidth;
    const endWidth = Math.min(mobile ? w - 32 : gridWidth, h * cardWidth / 1033);
    const endHeight = endWidth * 843 / cardWidth;
    if (streetExit) {
      // Bring the following section up to the print's margin, especially in
      // portrait where the landscape photograph occupies less vertical space.
      const overlap = Math.max(0, (h - endHeight) / 2 - Math.min(h * .075, 78));
      comparison.style.setProperty("--street-overlap", overlap + "px");
    }
    const viewWidth = mix(mix(deskCardWidth, w, expand), endWidth, retreat);
    const viewHeight = mix(mix(deskCardHeight, h, expand), endHeight, retreat);
    const coverWidth = Math.max(viewWidth, viewHeight * 16 / 9);
    const streetReveal = ease(presentedFrame, 179, 231);
    const gateFocus = mix(.75, .505, ease(presentedFrame, 4, 62)) -
      .16 * ease(presentedFrame, 108, 174) * narrow;
    const focusX = mix(mix(.5, gateFocus, narrow * expand), .54, streetReveal);
    if (expand < 1) views[0] = camera(viewWidth, viewHeight, 1, [focusX, .5], [.5, .5]);
    photos.forEach((photo, index) => { photo.style.transform = views[index].toString(); });
    const pictureTop = (h - viewHeight) * retreat / 2;
    const side = (w - viewWidth) / 2;
    picture.style.inset = `${pictureTop}px ${side}px ${h - viewHeight - pictureTop}px`;
    picture.style.setProperty("--street-retreat", retreat);
    picture.style.setProperty("--desk-card", 1 - expand);
    const filmWidth = streetExit ? coverWidth :
      w / mix(w / coverWidth, Math.max(w / coverWidth, .76), streetReveal);
    const filmHeight = filmWidth * 9 / 16;
    const filmX = Math.min(0, Math.max(viewWidth - filmWidth, viewWidth / 2 - filmWidth * focusX));
    const filmY = (viewHeight - filmHeight) / 2;
    if (playingTake) {
      take.style.width = filmWidth + "px";
      take.style.height = filmHeight + "px";
      take.style.transform = `translate(${filmX}px, ${filmY}px)`;
      surround.hidden = filmY < 1;
      if (!surround.hidden && surroundContext && surroundFrame !== presentedFrame) {
        const band = Math.round(take.videoHeight * .08);
        surroundContext.drawImage(take, 0, 0, take.videoWidth, band, 0, 0, 12, 2);
        surroundContext.drawImage(take, 0, take.videoHeight - band, take.videoWidth, band, 0, 2, 12, 2);
        surroundFrame = presentedFrame;
      }
    }

    // Facts follow the decoded frame. Keep the appropriate overlay when a seek is
    // delayed; desk and final holds can still advance beyond the film's endpoints.
    const shownProgress = playingTake && presentedFrame !== targetFrame
      ? progressForFrame(presentedFrame, stops) : filmProgress;
    (playingTake ? takeStations : stations).forEach((station, index) => {
      const strength = exposure(shownProgress, station.window);
      const frame = frames[index];
      frame.style.opacity = strength;
      frame.inert = strength < .6 || !photos[index + 1].naturalWidth;
      let anchor;
      if (playingTake) {
        const [x, y] = trackedPoint(presentedFrame, station.track);
        anchor = { x: filmX + x * filmWidth, y: filmY + y * filmHeight };
      } else {
        anchor = point(views[index + 1], station.at);
      }
      pins[index].style.left = Math.min(viewWidth - 66, Math.max(66, anchor.x)) + "px";
      pins[index].style.top = Math.min(viewHeight - 40, Math.max(94, anchor.y)) + "px";
    });
    return coversPortrait;
  }
  function destroy() {
    if (!active) return;
    active = false;
    subscriptions.abort();
    if (take) {
      take.removeAttribute("src");
      take.load();
    }
    map.classList.remove("map-journey");
    map.style.removeProperty("--handoff-screens");
    opening.classList.remove("portrait-leaving");
    for (const name of ["fold", "scale", "crop-x", "crop-y", "departure"]) {
      opening.style.removeProperty(`--portrait-${name}`);
    }
    for (const part of ["heading", "body", "link"]) desk.style.removeProperty(`--desk-${part}-reveal`);
    if (streetExit) comparison.style.removeProperty("--street-overlap");
    for (const { section, anchor } of arrivals) {
      section.id = anchor.id;
      anchor.remove();
    }
    for (const [index, section] of sections.entries()) {
      const photo = photos[index];
      photo.removeAttribute("style");
      photo.loading = original[index].loading;
      original[index].parent.prepend(photo);
      section.style.removeProperty("opacity");
      section.inert = false;
      map.append(section);
    }
    for (const pin of pins) {
      pin.textContent = "+";
      pin.removeAttribute("style");
      pin.removeAttribute("aria-haspopup");
    }
    stage.remove();
    if (portraitArrival) opening.append(portraitArrival);
    passage.before(opening, map);
    passage.remove();
  }
  return {
    draw, destroy,
    suspend() { film?.suspend(); },
    resume() {
      film?.resume();
      surroundFrame = -1;
      refresh();
    },
  };
}
