import { createScrollVideo } from "./scroll-video.js?rev=115";
import { filmSource } from "./film-source.js";
import { createEntrance } from "./entrance.js?rev=115";
import { createMapJourney } from "./map-journey.js?rev=115";
import { createPortraitArchive } from "./portrait-archive.js";

// Scroll distances are viewport lengths. Phase boundaries use normalized progress.
export const motion = Object.freeze({
  riseDistance: 1.6,
  openingFrame: [0, 0.115],
  filmReveal: [0.008, 0.07],
  rise: [0.008, 0.58],
  // The four exits below follow film progress, including on reverse scroll.
  titleTravel: [0.012, 0.50],
  titleDefocus: [0.10, 0.48],
  featureExit: [0.01, 0.32],
  footExit: [0.025, 0.37],
  endFrame: [0.57, 0.62],
  stillHandoff: [0.35, 0.60],
  portraitCopy: [0.23, 0.52],
  portraitDetail: [0.33, 0.59],
  portraitLink: [0.43, 0.68],
  archives: [0.16, 0.70],
  stillCopy: [0.48, 0.77],
  stillDetail: [0.55, 0.83],
  stillLink: [0.61, 0.89],
  stillArchives: [0.42, 0.92],
  mapLead: 0.12,
});
const clamp = (value) => Math.max(0, Math.min(1, value));
const phase = (p, [start, end]) => clamp((p - start) / (end - start));
const smooth = (p) => p * p * (3 - 2 * p);

function makeOpeningSequence(hero, portrait) {
  const sequence = document.createElement("div");
  sequence.className = "opening-sequence";
  sequence.style.setProperty("--rise-distance", motion.riseDistance * 100 + "svh");
  hero.before(sequence);
  sequence.append(hero);

  // A normal-flow destination keeps the skip link and browser history meaningful
  // while both visible sections share the same sticky viewport.
  let arrival;
  if (portrait) {
    arrival = document.createElement("span");
    arrival.className = "portrait-arrival";
    arrival.tabIndex = -1;
    arrival.id = portrait.id;
    portrait.removeAttribute("id");
    sequence.append(arrival, portrait);
  }
  return {
    element: sequence,
    reset() {
      hero.inert = false;
      sequence.before(hero);
      if (portrait) {
        portrait.id = arrival.id;
        portrait.inert = false;
        sequence.before(portrait);
      }
      sequence.remove();
    },
  };
}

function position(video, progress) {
  return clamp(progress) * Math.max(0, video.duration - .035);
}

function createActivityEntrance(section, schedule) {
  if (!section) return;
  const grid = section.querySelector(".activity-grid");
  const cards = Array.from(grid.children);
  const house = section.previousElementSibling?.matches(".house") ? section.previousElementSibling : null;
  let lastTop, lastViewport;
  let slots = [];

  function measure() {
    // Layout offsets stay fixed while the cards translate. Each new row
    // restarts the stagger, including each card in the mobile column.
    let lastRow, column = 0;
    slots = cards.map(card => {
      const row = card.offsetTop;
      column = row === lastRow ? column + 1 : 0;
      lastRow = row;
      return { card, row, start: .055 + column * .145 };
    });
    lastTop = undefined;
  }
  measure();
  const layout = new ResizeObserver(() => { measure(); schedule(); });
  layout.observe(grid);
  layout.observe(section);
  if (house) layout.observe(house);

  function setPhase(element, name, value) {
    const next = value.toFixed(4);
    if (element.style.getPropertyValue(name) !== next) element.style.setProperty(name, next);
  }

  return {
    draw() {
      const viewport = document.documentElement.clientHeight;
      const bounds = section.getBoundingClientRect();
      const top = Math.max(-bounds.height, Math.min(bounds.top, viewport + (house?.offsetHeight || 0)));
      if (top === lastTop && viewport === lastViewport) return;
      lastTop = top;
      lastViewport = viewport;
      const gridTop = grid.getBoundingClientRect().top;
      if (house) {
        const prior = house.getBoundingClientRect();
        const departure = smooth(phase(-prior.top / prior.height, [.48, .94]));
        setPhase(house, "--house-presence", 1 - .68 * departure);
      }
      const entry = (viewport - bounds.top) / viewport;
      setPhase(section, "--activities-heading", smooth(phase(entry, [.07, .39])));
      setPhase(section, "--activities-intro", smooth(phase(entry, [.18, .49])));
      for (const { card, row, start } of slots) {
        const entered = (viewport - gridTop - row) / viewport;
        const reveal = smooth(phase(entered, [start, start + .30]));
        setPhase(card, "--activity-reveal", reveal);
        card.toggleAttribute("data-awaiting-entry", reveal === 0);
      }
    },
    reset() {
      layout.disconnect();
      section.style.removeProperty("--activities-heading");
      section.style.removeProperty("--activities-intro");
      house?.style.removeProperty("--house-presence");
      for (const card of cards) {
        card.style.removeProperty("--activity-reveal");
        card.removeAttribute("data-awaiting-entry");
      }
    },
  };
}

export function enableFilms() {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const hero = document.querySelector(".hero");
  if (!hero) return;
  const portrait = hero.nextElementSibling?.matches(".portrait")
    ? hero.nextElementSibling : null;
  const archive = createPortraitArchive(portrait);
  const portraitLink = portrait?.querySelector(".portrait-copy .btn");
  const projectsLink = new URLSearchParams(location.search).has("projects");
  const linkedInsidePage = projectsLink || Boolean(location.hash && location.hash !== "#opening");
  const visit = { entered: preference.matches || linkedInsidePage || scrollY > 0 };
  let awaitingJump = projectsLink;
  let cleanup = () => {};
  function configure() {
    cleanup();
    cleanup = () => {};
    if (preference.matches) return;

    const subscriptions = new AbortController();
    const opt = { signal: subscriptions.signal };
    const video = hero.querySelector("video");
    const heroCover = hero.querySelector(".hero-image .cover");
    const feature = hero.querySelector(".feature");
    const foot = hero.querySelector(".hero-foot");
    const film = hero.dataset.rise || video?.dataset.intro || video?.dataset.loop;
    const track = hero.dataset.portraitTrack ||
      (film === "/static/museum/films/hero-rise.mp4" ? "site" : null);
    const opening = portrait || film ? makeOpeningSequence(hero, portrait) : null;
    const entrance = hero.dataset.leaves ? createEntrance(hero, visit) : null;
    const comparison = document.querySelector(".comparison");
    const house = comparison?.nextElementSibling?.matches(".house") ? comparison.nextElementSibling : null;
    const activities = createActivityEntrance(document.querySelector(".activities"), schedule);
    const mayors = document.querySelector(".mayors");
    const chapter = document.querySelector(".next-chapter");
    const footer = chapter?.previousElementSibling;
    const map = document.querySelector(".map-story[data-film]");
    const mapLayer = map?.querySelector(".map-film");
    const mapVideo = mapLayer?.querySelector("video");
    const journey = opening && createMapJourney(opening.element, schedule);
    let frame = 0, restoreFrame = 0, saveTimer = 0, filmRequested = false, mapLoaded = false;
    let lastProgress = -1, lastFilmReady = false;
    const heroFilm = film ? createScrollVideo(video, schedule, opt.signal) : null;
    const mapFilm = mapVideo ? createScrollVideo(mapVideo, schedule, opt.signal) : null;
    let lastHouseEntry = -1;


    function update() {
      frame = 0;
      const scene = opening?.element || hero;
      const rect = scene.getBoundingClientRect();
      const stageHeight = hero.firstElementChild.offsetHeight;
      const p = opening ? clamp(-rect.top / Math.max(1, rect.height - stageHeight)) : 0;
      // Spend less scroll on the seated frames and ease into the held ending.
      const riseProgress = 1 - (1 - phase(p, motion.rise)) ** 1.6;
      if (scrollY > 0) awaitingJump = false;
      const showOpening = !awaitingJump && (!heroCover || heroCover.complete || p > 0);
      entrance?.update(riseProgress, showOpening && rect.bottom > 0 && rect.top < innerHeight);
      if (film && showOpening && !document.hidden && rect.bottom > 0) {
        // Give the first image the connection. A visitor who starts scrolling
        // can request the film immediately even if that image is still loading.
        if (!video.hasAttribute("src")) {
          video.preload = entrance || p > 0 ? "auto" : "metadata";
          video.src = filmSource(film);
        }
        if (!filmRequested && (p > 0 || entrance)) {
          filmRequested = true;
          video.preload = "auto";
        }
        if (filmRequested) heroFilm.seek(position(video, riseProgress));
      }
      const filmReady = Boolean(video?.classList.contains("ready"));
      const plateMix = filmReady && hero.dataset.rise
        ? smooth(phase(p, motion.endFrame)) : smooth(phase(p, motion.stillHandoff));
      if (opening && (p !== lastProgress || filmReady !== lastFilmReady)) {
        lastProgress = p;
        lastFilmReady = filmReady;
        if (entrance) scene.classList.toggle("at-bench", riseProgress === 0);
        const style = scene.style;
        const titleDefocus = smooth(phase(riseProgress, motion.titleDefocus));
        const featureExit = smooth(phase(riseProgress, motion.featureExit));
        const footExit = smooth(phase(riseProgress, motion.footExit));
        style.setProperty("--opening-frame", 1 - smooth(phase(p, motion.openingFrame)));
        style.setProperty("--opening-film", filmReady ? (entrance ? 1 : smooth(phase(p, motion.filmReveal))) : 0);
        style.setProperty("--rise-progress", riseProgress);
        style.setProperty("--title-travel", smooth(phase(riseProgress, motion.titleTravel)));
        style.setProperty("--title-defocus", titleDefocus);
        style.setProperty("--feature-exit", featureExit);
        style.setProperty("--foot-exit", footExit);
        style.setProperty("--end-frame", plateMix);
        feature.inert = featureExit >= 0.95;
        foot.inert = footExit >= 0.95;
        hero.inert = Boolean(portrait) && titleDefocus === 1;
      }
      const pastPortrait = journey?.draw() ?? false;
      if (portrait && opening) {
        const [start, end] = motion.rise;
        const duration = (video?.duration || 0) - .035;
        const presentedTime = heroFilm?.time ?? 0;
        const waitingForPortrait = track === "demo" && p >= .98 && presentedTime < duration - .08;
        scene.classList.toggle("portrait-awaiting-film", waitingForPortrait);
        const walking = filmReady && track && !waitingForPortrait && getComputedStyle(video).visibility === "visible";
        const decoded = duration > 0 ? clamp(presentedTime / duration) : 0;
        // A fast scroll can get ahead of a seek. Introduce the overlays on the
        // decoded part of the walk, then let the scroll complete the reveal.
        const contentProgress = walking && decoded < .986
          ? Math.min(p, start + (end - start) * (1 - (1 - decoded) ** (1 / 1.6))) : p;
        const copy = smooth(phase(contentProgress, walking ? motion.portraitCopy : motion.stillCopy));
        const detail = smooth(phase(contentProgress, walking ? motion.portraitDetail : motion.stillDetail));
        const link = smooth(phase(contentProgress, walking ? motion.portraitLink : motion.stillLink));
        const cards = phase(contentProgress, walking ? motion.archives : motion.stillArchives);
        const style = scene.style;
        style.setProperty("--portrait-copy", copy);
        style.setProperty("--copy-detail", detail);
        style.setProperty("--copy-link", link);
        style.setProperty("--archive-cards", clamp(cards * 4));
        portrait.inert = pastPortrait || (cards < .2 && copy < .03);
        if (portraitLink) portraitLink.inert = link < .8;
        archive?.update({
          progress: cards,
          video: walking ? video : null,
          time: presentedTime,
          plateMix: track === "demo" ? 0 : plateMix,
          track,
          interactive: !portrait.inert,
          visible: !pastPortrait,
        });
      }
      if (comparison) {
        const bounds = comparison.getBoundingClientRect();
        const progress = clamp((innerHeight - bounds.top) / (innerHeight + bounds.height));
        comparison.style.setProperty("--comparison-travel", (progress - 0.5) * 2);
      }
      if (house) {
        const bounds = house.getBoundingClientRect();
        const entry = clamp((innerHeight - bounds.top) / Math.min(innerHeight, bounds.height));
        if (entry !== lastHouseEntry) {
          lastHouseEntry = entry;
          const reveal = smooth(phase(entry, [.12, .73]));
          const surface = smooth(phase(entry, [.51, .94]));
          house.style.setProperty("--house-entry", reveal);
          house.style.setProperty("--house-surface", surface);
          house.style.setProperty("--house-pins", smooth(phase(entry, [.71, .92])));
          house.classList.toggle("house-discoverable", entry > .76);
          house.classList.add("house-entering");
          const wasTracing = house.classList.contains("house-tracing");
          house.classList.toggle("house-tracing", surface < 1);
          if ((surface < 1) !== wasTracing) {
            house.dispatchEvent(new Event("housetrace"));
          }
        }
      }
      activities?.draw();
      if (mayors) {
        const bounds = mayors.getBoundingClientRect();
        const progress = clamp((innerHeight - bounds.top) / (innerHeight + bounds.height));
        const entering = clamp((innerHeight - bounds.top) / bounds.height);
        mayors.style.setProperty("--title-travel", (progress - 0.5) * 2);
        mayors.style.setProperty("--mayors-shade", 1 - smooth(entering));
      }
      if (chapter && footer) {
        const bounds = chapter.getBoundingClientRect();
        const covered = footer.getBoundingClientRect().bottom - bounds.top;
        chapter.style.setProperty("--chapter-travel", clamp((covered - 0.5) / bounds.height));
      }
      if (mapVideo) {
        const start = mapLayer.getBoundingClientRect();
        const bounds = map.getBoundingClientRect();
        const first = map.querySelector(".map-frame").getBoundingClientRect();
        if (
          !mapLoaded &&
          first.top < innerHeight * (1 + motion.mapLead) &&
          bounds.bottom > 0
        ) {
          mapLoaded = true;
          mapVideo.src = map.dataset.film;
          mapVideo.load();
        }
        if (mapLoaded && start.bottom >= 0 && bounds.bottom > 0) {
          mapFilm.seek(position(mapVideo, -first.top / Math.max(1, bounds.bottom - first.top - innerHeight)));
          map.classList.toggle("playable", mapVideo.classList.contains("ready"));
        }
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    if (heroCover) {
      heroCover.addEventListener("load", schedule, opt);
      heroCover.addEventListener("error", schedule, opt);
    }
    if (mapVideo) {
      mapLayer.hidden = false;
      mapVideo.addEventListener("error", () => {
        map.classList.remove("playable");
        mapLayer.hidden = true;
      }, opt);
    }
    portrait?.querySelector(".cover")?.addEventListener("load", schedule, opt);
    function saveScroll() {
      if (opening && history.state?.museumScrollY !== scrollY) {
        history.replaceState({ ...history.state, museumScrollY: scrollY }, "");
      }
    }
    window.addEventListener("scroll", () => {
      schedule();
      if (!opening) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveScroll, 350);
    }, { passive: true, ...opt });
    window.addEventListener("resize", schedule, opt);
    let pageSuspended = document.hidden;
    function suspendPage() {
      pageSuspended = true;
      cancelAnimationFrame(frame);
      frame = 0;
      heroFilm?.suspend();
      mapFilm?.suspend();
      journey?.suspend();
    }
    function resumePage() {
      if (document.hidden) return;
      if (pageSuspended) {
        pageSuspended = false;
        heroFilm?.resume();
        mapFilm?.resume();
        journey?.resume();
      }
      schedule();
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) suspendPage();
      else resumePage();
    }, opt);
    window.addEventListener("blur", suspendPage, opt);
    window.addEventListener("focus", resumePage, opt);
    const entryScroll = performance.getEntriesByType("navigation")[0]?.type === "back_forward"
      ? history.state?.museumScrollY : null;
    window.addEventListener("pagehide", () => {
      // The sticky scenes are built by JavaScript. Safari can restore a fragment
      // before that layout is available, losing the scroll offset for this entry.
      clearTimeout(saveTimer);
      saveScroll();
      cancelAnimationFrame(restoreFrame);
      suspendPage();
    }, opt);
    window.addEventListener("pageshow", event => {
      if (event.persisted) resumePage();
      const savedScroll = event.persisted ? history.state?.museumScrollY : entryScroll;
      if (opening && Number.isFinite(savedScroll)) {
        restoreFrame = requestAnimationFrame(() => {
          scrollTo({ top: savedScroll, behavior: "instant" });
          schedule();
        });
      }
    }, opt);
    update();
    cleanup = () => {
      subscriptions.abort();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(restoreFrame);
      clearTimeout(saveTimer);
      entrance?.destroy();
      journey?.destroy();
      for (const element of [video, mapVideo])
        if (element) {
          element.pause();
          element.removeAttribute("src");
          element.load();
          element.classList.remove("ready");
        }
      opening?.reset();
      archive?.update({ progress: 1 });
      activities?.reset();
      if (portraitLink) portraitLink.inert = false;
      feature.inert = false;
      foot.inert = false;
      comparison?.style.removeProperty("--comparison-travel");
      if (house) {
        house.classList.remove("house-entering", "house-tracing", "house-discoverable");
        for (const name of ["--house-entry", "--house-surface", "--house-pins"]) house.style.removeProperty(name);
      }
      mayors?.style.removeProperty("--title-travel");
      mayors?.style.removeProperty("--mayors-shade");
      chapter?.style.removeProperty("--chapter-travel");
      if (mapLayer) {
        mapLayer.hidden = true;
        map.classList.remove("playable");
      }
    };
  }
  configure();
  preference.addEventListener("change", configure);
}
