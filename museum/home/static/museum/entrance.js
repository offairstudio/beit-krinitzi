import { filmSource } from "./film-source.js";

export function createEntrance(hero, visit) {
  const intro = hero.querySelector(".entrance-settling");
  const leaves = hero.querySelector(".entrance-leaves");
  const events = new AbortController();
  const options = { signal: events.signal };
  let currentProgress = 0, inView = false, pending;

  function play(video, src) {
    if (!video.hasAttribute("src")) video.src = filmSource(src);
    if (!video.paused || pending === video) return;
    pending = video;
    video.play().catch(() => {}).finally(() => {
      if (pending === video) pending = null;
    });
  }

  intro.addEventListener("playing", () => {
    if (!visit.entered) intro.classList.add("playing");
  }, options);
  function finishIntro() {
    visit.entered = true;
    intro.pause();
    intro.classList.remove("playing");
  }
  for (const event of ["ended", "error"]) {
    intro.addEventListener(event, () => {
      finishIntro();
      update(currentProgress, inView);
    }, options);
  }
  leaves.addEventListener("playing", () => leaves.classList.add("playing"), options);
  leaves.addEventListener("error", () => leaves.classList.remove("playing"), options);

  function update(progress, visible) {
    currentProgress = progress;
    inView = visible;
    if (progress > 0 && !visit.entered) finishIntro();
    const active = visible && !document.hidden;
    const showIntro = !visit.entered && Boolean(hero.dataset.settling);
    if (active && showIntro) play(intro, hero.dataset.settling);
    else intro.pause();
    if (active && !showIntro && progress < .08) play(leaves, hero.dataset.leaves);
    else leaves.pause();
  }

  function refresh() {
    update(currentProgress, inView);
  }
  document.addEventListener("visibilitychange", refresh, options);
  window.addEventListener("pointerdown", refresh, { passive: true, ...options });
  return {
    update,
    destroy() {
      events.abort();
      finishIntro();
      leaves.pause();
      for (const film of [intro, leaves]) {
        film.removeAttribute("src");
        film.load();
        film.classList.remove("playing");
      }
    },
  };
}
