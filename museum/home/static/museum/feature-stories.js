const storyDuration = 6500;

export function setupFeatureStories(card) {
  const controls = card?.querySelector(".feature-controls");
  if (!controls) return;

  const link = card.querySelector(".feature-link");
  const steps = [...controls.querySelectorAll(".feature-steps button")];
  const playback = controls.querySelector(".feature-playback");
  const templates = [...card.querySelectorAll("template[data-feature-story]")];
  const first = document.createDocumentFragment();
  for (const node of link.childNodes) first.append(node.cloneNode(true));
  const stories = [
    { href: link.getAttribute("href"), content: first },
    ...templates.map(template => ({ href: template.dataset.featureStory, content: template.content })),
  ];

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const canHover = matchMedia("(hover: hover)");
  const hero = card.closest(".hero");
  let active = 0;
  let visible = false;
  let paused = false;
  let progress;
  let selection;
  let entrance;

  function sync() {
    if (selection) return;
    const focus = document.activeElement;
    const keyboardReading = focus !== playback && card.contains(focus) && focus.matches(":focus-visible");
    const shouldPause = reducedMotion.matches || paused || !visible || document.hidden || card.inert ||
      hero.inert || keyboardReading || (canHover.matches && card.matches(":hover"));
    if (shouldPause) {
      if (progress.playState === "running") progress.pause();
    } else if (progress.playState === "finished") {
      select((active + 1) % stories.length);
    } else if (progress.playState === "paused") {
      progress.play();
    }
  }

  function startProgress() {
    progress?.cancel();
    progress = steps[active].firstElementChild.animate(
      [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
      { duration: storyDuration, fill: "both" },
    );
    progress.pause();
    progress.onfinish = sync;
    sync();
  }

  async function select(index) {
    if (active === index) {
      selection = null;
      startProgress();
      return;
    }
    const content = document.importNode(stories[index].content, true);
    selection = content;
    progress.pause();
    // Keep the current photo visible while the next one loads.
    await content.querySelector("img")?.decode().catch(() => {});
    if (selection !== content) return;
    selection = null;

    active = index;
    link.href = stories[active].href;
    link.replaceChildren(content);
    for (const [index, step] of steps.entries()) {
      if (index === active) step.setAttribute("aria-current", "true");
      else step.removeAttribute("aria-current");
      step.toggleAttribute("data-complete", index < active);
    }
    entrance?.cancel();
    if (!reducedMotion.matches) {
      entrance = link.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 350, easing: "ease-out" });
    }
    startProgress();
  }

  function updatePlayback() {
    playback.hidden = reducedMotion.matches;
    playback.toggleAttribute("data-paused", paused);
    playback.setAttribute("aria-label", paused ? "חידוש המעבר בין הכרטיסים" : "השהיית המעבר בין הכרטיסים");
    controls.toggleAttribute("data-manual", reducedMotion.matches);
    if (reducedMotion.matches) entrance?.cancel();
    sync();
  }

  controls.hidden = false;
  card.dataset.carousel = "";
  steps.forEach((step, index) => step.addEventListener("click", () => select(index)));
  playback.addEventListener("click", () => {
    paused = !paused;
    updatePlayback();
  });
  startProgress();
  updatePlayback();
  reducedMotion.addEventListener("change", updatePlayback);
  card.addEventListener("pointerenter", sync);
  card.addEventListener("pointerleave", sync);
  card.addEventListener("focusin", sync);
  card.addEventListener("focusout", () => queueMicrotask(sync));
  document.addEventListener("visibilitychange", sync);

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .7;
    sync();
  }, { threshold: .7 });
  intersection.observe(card);
  const inert = new MutationObserver(sync);
  for (const element of [card, hero]) inert.observe(element, { attributeFilter: ["inert"] });
}
