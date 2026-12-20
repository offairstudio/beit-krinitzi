function addFilm(frame) {
  const video = document.createElement("video");
  video.className = "archive-film";
  video.preload = "none";
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.loop = false;
  video.setAttribute("aria-hidden", "true");
  video.addEventListener("playing", () => { video.dataset.playing = ""; });
  for (const event of ["pause", "error", "emptied", "ended"]) {
    video.addEventListener(event, () => { delete video.dataset.playing; });
  }
  frame.append(video);
  return video;
}

export function createArchiveViewer(surface, reducedMotion) {
  const dialog = document.querySelector("#archive-viewer");
  if (!dialog?.showModal) return;
  document.body.append(dialog);
  const panel = dialog.querySelector(".archive-viewer-panel");
  const closeButton = dialog.querySelector(".archive-viewer-close");
  const print = dialog.querySelector(".archive-viewer-print");
  const image = print.querySelector("img");
  const title = dialog.querySelector("#archive-viewer-title");
  const credit = dialog.querySelector(".archive-viewer-credit");
  const detailFilm = addFilm(print);
  const hoverInput = matchMedia("(any-hover: hover)");
  const thumbnails = [...surface.querySelectorAll(".archive-trigger")].map((button) => {
    const frame = button.querySelector("[data-motion-src]");
    return { button, frame, picture: frame.querySelector("img"), film: addFilm(frame) };
  });
  let selected, hovered, animation;

  function syncPlayback() {
    const allowed = !reducedMotion.matches && !document.hidden;
    for (const item of thumbnails) {
      if (allowed && !dialog.open && item === hovered && !item.button.disabled && item.film.src) {
        item.film.play().catch(() => {});
      } else {
        item.film.pause();
      }
    }
    if (allowed && dialog.open && !dialog.hasAttribute("data-closing") && detailFilm.src) {
      detailFilm.play().catch(() => {});
    } else {
      detailFilm.pause();
    }
  }

  function fly(item, returnFrom) {
    const source = item.frame.getBoundingClientRect();
    const target = print.getBoundingClientRect();
    const card = item.button.closest(".archive-card");
    const angle = parseFloat(getComputedStyle(card).rotate) || 0;
    const width = item.frame.offsetWidth;
    const height = item.frame.offsetHeight;
    if (reducedMotion.matches || !width || !height) return null;
    const distanceX = source.left + source.width / 2 - (target.left + target.width / 2);
    const distanceY = source.top + source.height / 2 - (target.top + target.height / 2);
    const start = {
      transform: `translate(${distanceX}px, ${distanceY}px) rotate(${angle}deg) scale(${width / target.width}, ${height / target.height})`,
    };
    return print.animate(returnFrom ? [{ transform: returnFrom }, start] : [start, { transform: "none" }], {
      duration: returnFrom ? 310 : 510,
      easing: "cubic-bezier(.22,.75,.25,1)",
      fill: "both",
    });
  }

  function open(item) {
    if (dialog.open) return;
    selected = item;
    title.textContent = item.button.getAttribute("aria-label");
    dialog.querySelector(".archive-story").textContent = item.frame.dataset.story;
    const source = dialog.querySelector(".archive-source");
    source.textContent = item.frame.dataset.source || "";
    source.hidden = !source.textContent;
    image.src = item.picture.currentSrc || item.picture.src;
    const { naturalWidth, naturalHeight } = item.picture;
    print.style.setProperty("--print-ratio", naturalHeight
      ? String(naturalWidth / naturalHeight)
      : getComputedStyle(item.button.closest(".archive-card")).getPropertyValue("--archive-ratio"));
    const startTime = item.film.ended ? 0 : item.film.currentTime;
    if (item.frame.dataset.motionSrc && !reducedMotion.matches) {
      detailFilm.src = item.frame.dataset.motionSrc;
      detailFilm.currentTime = startTime;
    }
    credit.hidden = true;
    dialog.showModal();
    item.button.setAttribute("aria-expanded", "true");
    animation = fly(item);
    const reveal = () => { dialog.dataset.ready = ""; };
    if (animation) animation.finished.then(reveal, () => {});
    else reveal();
    syncPlayback();
  }

  function close() {
    if (!dialog.open || dialog.hasAttribute("data-closing")) return;
    dialog.dataset.closing = "";
    delete dialog.dataset.ready;
    hovered = null;
    syncPlayback();
    const returnFrom = getComputedStyle(print).transform;
    animation?.cancel();
    animation = fly(selected, returnFrom);
    const finish = () => {
      dialog.close();
      animation?.cancel();
      delete dialog.dataset.closing;
      detailFilm.removeAttribute("src");
      detailFilm.load();
      selected.button.setAttribute("aria-expanded", "false");
      if (!selected.button.disabled) selected.button.focus({ preventScroll: true });
      selected = null;
    };
    if (animation) animation.finished.then(finish, () => {});
    else finish();
  }

  detailFilm.addEventListener("playing", () => { credit.hidden = false; });
  closeButton.addEventListener("click", close);
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    event.preventDefault();
    closeButton.focus({ preventScroll: true });
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  function prepare(item, preload) {
    if (item.film.src || !item.frame.dataset.motionSrc || reducedMotion.matches) return;
    item.film.preload = preload;
    item.film.src = item.frame.dataset.motionSrc;
  }
  for (const item of thumbnails) {
    item.button.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") return;
      hovered = item;
      prepare(item, "auto");
      syncPlayback();
    });
    item.button.addEventListener("pointerleave", () => {
      if (hovered === item) hovered = null;
      syncPlayback();
    });
    item.button.addEventListener("click", () => open(item));
  }
  reducedMotion.addEventListener("change", syncPlayback);
  document.addEventListener("visibilitychange", syncPlayback);
  return {
    prepare() {
      if (!hoverInput.matches || navigator.connection?.saveData) return;
      for (const item of thumbnails) prepare(item, "metadata");
    },
  };
}
