// Scale samples measured from the original 25 fps pull-back against its final frame.
const cameraKeys = [[0, 1.316], [20, 1.222], [50, 1.105], [85, 1.013], [110, 1.003], [129, 1]];
const cameraFrames = cameraKeys.map(([index, scale]) => ({
  offset: index / 129,
  transform: `scale(${scale})`,
}));

export function createEntrance(hero, visit) {
  const camera = hero.querySelector(".entrance-camera");
  const leaves = camera.querySelector(".entrance-leaves");
  const events = new AbortController();
  const options = { signal: events.signal };
  let move, releasing = false, wantsLeaves = false, playPending = false;
  let currentProgress = 0, inView = false;
  leaves.muted = true;

  function playLeaves() {
    if (!wantsLeaves || !leaves.paused || playPending) return;
    playPending = true;
    leaves.play().catch(() => {}).finally(() => { playPending = false; });
  }
  leaves.addEventListener("playing", () => leaves.classList.add("playing"), options);
  leaves.addEventListener("error", () => leaves.classList.remove("playing"), options);
  // Some devices allow muted video only after interaction.
  window.addEventListener("pointerdown", playLeaves, { passive: true, ...options });
  function settle() {
    visit.entered = true;
    camera.style.transform = "none";
    move?.cancel();
    move = null;
    releasing = false;
  }
  function animate(frames, timing) {
    move = camera.animate(frames, timing);
    move.onfinish = settle;
  }
  function update(progress, visible) {
    currentProgress = progress;
    inView = visible;
    const active = visible && !document.hidden;
    if ((!visible && progress > 0) || (!move && (visit.entered || progress > 0))) {
      if (move || !visit.entered || !camera.style.transform) settle();
    } else if (progress > 0 && move && !releasing) {
      // A visitor can scroll mid-intro. Both the foliage and the walking actor inherit
      // this same transform as the camera eases from its actual onscreen position.
      const from = getComputedStyle(camera).transform;
      move.cancel();
      releasing = true;
      animate([{ transform: from }, { transform: "none" }],
        { duration: 520, easing: "cubic-bezier(.24,.65,.36,1)", fill: "both" });
    } else if (!visit.entered && !move && active) {
      animate(cameraFrames, { duration: 5200, fill: "both" });
    }
    if (move && !active && move.playState === "running") move.pause();
    if (move && active && move.playState === "paused") move.play();

    const shouldPlay = active && progress < .08;
    if (shouldPlay !== wantsLeaves) {
      wantsLeaves = shouldPlay;
      if (shouldPlay) {
        if (!leaves.hasAttribute("src")) leaves.src = hero.dataset.leaves;
      } else {
        leaves.pause();
      }
    }
    if (shouldPlay) playLeaves();
  }
  document.addEventListener("visibilitychange", () => update(currentProgress, inView), options);
  return {
    update,
    destroy() {
      events.abort();
      settle();
      camera.style.removeProperty("transform");
      leaves.pause();
      leaves.removeAttribute("src");
      leaves.load();
      leaves.classList.remove("playing");
    },
  };
}
