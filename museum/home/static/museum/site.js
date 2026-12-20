import { demoFontsRequested, enableDemoFonts } from "./demo-fonts.js";
import { setupFeatureStories } from "./feature-stories.js";
import { setupMayors } from "./mayors.js";
import { enableFilms } from "./motion.js?rev=115";

const root = document.documentElement;
root.classList.add("enhanced");
// Native focus restoration can transfer the keyboard ring to a mouse-clicked button in Safari.
document.addEventListener("pointerdown", () => root.setAttribute("data-pointer-input", ""), true);
document.addEventListener("keydown", event => {
  if (event.key === "Tab" || event.key.startsWith("Arrow")) root.removeAttribute("data-pointer-input");
}, true);
if (demoFontsRequested()) enableDemoFonts();
if (document.querySelector(".portrait-lockup")) {
  document.fonts.load('700 1em "Shomrey Mishkal Display"', "רמת גן").then(faces => {
    if (faces.length) root.classList.add("has-display-fonts", "has-shomrey");
  }).catch(() => {}); // Retain the compact layout when the display face is unavailable.
}
const navigation = document.querySelector(".mast nav");
const menu = navigation.querySelector(".menu-toggle");
const categoryLinks = navigation.querySelector(".nav-links");
const panels = navigation.querySelector(".nav-panels");
const mobileNav = matchMedia("(max-width: 700px), (max-width: 900px) and (hover: none)");
const hoverNav = matchMedia("(min-width: 701px) and (hover: hover) and (pointer: fine)");
let activeCategory;
let displayedPanel;
let closeMenuTimer;

function positionCategoryHighlight() {
  if (!activeCategory || !hoverNav.matches) return;
  const item = activeCategory.closest(".nav-category").getBoundingClientRect();
  const track = categoryLinks.getBoundingClientRect();
  categoryLinks.style.setProperty("--category-x", `${item.left - track.left}px`);
  categoryLinks.style.setProperty("--category-width", `${item.width}px`);
}

function setCategory(button) {
  if (button === activeCategory) return;
  categoryLinks.toggleAttribute("data-slide", Boolean(activeCategory && button));
  activeCategory?.setAttribute("aria-expanded", "false");
  activeCategory = button;
  navigation.toggleAttribute("data-category-open", Boolean(button));
  panels.inert = !button;
  if (!button) return;

  button.setAttribute("aria-expanded", "true");
  const panel = document.getElementById(button.getAttribute("aria-controls"));
  if (panel !== displayedPanel) {
    if (displayedPanel) displayedPanel.hidden = true;
    panel.hidden = false;
    displayedPanel = panel;
  }
  positionCategoryHighlight();
  return panel;
}

function setMobileMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  navigation.toggleAttribute("data-mobile-menu", open);
  if (!open) setCategory();
}

menu.addEventListener("click", () => setMobileMenu(!navigation.hasAttribute("data-mobile-menu")));
for (const category of navigation.querySelectorAll(".nav-category")) {
  category.addEventListener("pointerenter", event => {
    if (hoverNav.matches && event.pointerType === "mouse") {
      setCategory(category.querySelector(".nav-subtoggle") ?? undefined);
    }
  });
}
navigation.addEventListener("pointerenter", () => clearTimeout(closeMenuTimer));
navigation.addEventListener("pointerleave", event => {
  if (!hoverNav.matches || event.pointerType !== "mouse" || !activeCategory) return;
  closeMenuTimer = setTimeout(() => {
    if (!displayedPanel?.contains(document.activeElement) && document.activeElement !== activeCategory) {
      setCategory();
    }
  }, 120);
});
navigation.addEventListener("click", event => {
  const button = event.target.closest(".nav-subtoggle");
  if (button) {
    const panel = setCategory(activeCategory === button ? undefined : button);
    if (panel && event.detail === 0) panel.querySelector("a")?.focus();
  } else if (event.target.closest("a")) {
    setMobileMenu(false);
  }
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
  if (activeCategory) {
    const button = activeCategory;
    setCategory();
    button.focus({preventScroll: true});
  } else if (navigation.hasAttribute("data-mobile-menu")) {
    setMobileMenu(false);
    menu.focus({preventScroll: true});
  }
});
document.addEventListener("click", event => {
  if (!navigation.contains(event.target)) setMobileMenu(false);
});
mobileNav.addEventListener("change", () => setMobileMenu(false));
new ResizeObserver(positionCategoryHighlight).observe(categoryLinks);

const dialog = document.querySelector("#information");
if (dialog) {
  const content = dialog.querySelector(".dialog-content");
  const close = dialog.querySelector(".close");
  let opener;
  async function closeInformation() {
    if (!dialog.open || dialog.hasAttribute("data-closing")) return;
    dialog.setAttribute("data-closing", "");
    const fade = dialog.getAnimations().find(animation => animation.transitionProperty === "opacity");
    if (fade) await fade.finished.catch(() => {});
    if (dialog.open) dialog.close();
    dialog.removeAttribute("data-closing");
  }
  document.addEventListener("click", (event) => {
    if (dialog.hasAttribute("data-closing")) return;
    const trigger = event.target.closest("[data-open]");
    if (!trigger) return;
    const source = document.getElementById(trigger.dataset.open);
    if (!(source instanceof HTMLTemplateElement)) return;
    if (!dialog.open) {
      opener = trigger;
      // Safari may leave focus on the canvas when a pin is clicked. Record
      // the real trigger as the native dialog's focus-return target.
      trigger.focus({ preventScroll: true });
    }
    content.replaceChildren(source.content.cloneNode(true));
    content.querySelector("h2").id = "dialog-title";
    dialog.setAttribute("aria-labelledby", "dialog-title");
    if (!dialog.open) dialog.showModal();
    close.focus({ preventScroll: true });
  });
  close.addEventListener("click", closeInformation);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeInformation();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (
        event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom
      )
        closeInformation();
    }
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    dialog.removeAttribute("data-closing");
    content.replaceChildren();
    // A keyboard user may have already moved on before the close event runs.
    if (document.activeElement === document.body || dialog.contains(document.activeElement)) {
      opener?.focus({ preventScroll: true });
    }
  });
}

for (const range of document.querySelectorAll(".compare-stage input[type=range]")) {
  const stage = range.parentElement;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let split = range.valueAsNumber;
  let frame = 0;
  let lastTime = 0;

  function draw(value) {
    split = value;
    stage.style.setProperty("--split", value + "%");
  }
  function update() {
    cancelAnimationFrame(frame);
    frame = 0;
    draw(range.valueAsNumber);
  }
  function ease(now) {
    const target = range.valueAsNumber;
    const elapsed = now - lastTime;
    lastTime = now;
    const remaining = target - split;
    if (range.disabled || reducedMotion.matches || Math.abs(remaining) < 0.12) {
      frame = 0;
      draw(target);
      return;
    }
    draw(split + remaining * (1 - Math.exp(-elapsed / 56)));
    frame = requestAnimationFrame(ease);
  }
  function followPointer(event) {
    if (range.disabled || event.pointerType !== "mouse") return;
    const { left, width } = stage.getBoundingClientRect();
    if (!width) return;
    range.valueAsNumber = (event.clientX - left) / width * 100;
    if (reducedMotion.matches) {
      update();
    } else if (!frame) {
      lastTime = performance.now();
      frame = requestAnimationFrame(ease);
    }
  }

  range.addEventListener("input", update);
  stage.addEventListener("pointerenter", followPointer);
  stage.addEventListener("pointermove", followPointer);
  draw(split);
}

for (const section of document.querySelectorAll(".comparison")) {
  const pairs = [...section.querySelectorAll(".pair")];
  const deck = section.querySelector(".pair-deck");
  const controls = section.querySelector(".pair-controls");
  const previous = controls?.querySelector('[data-step="-1"]');
  const next = controls?.querySelector('[data-step="1"]');
  const announcement = controls?.querySelector("output");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let active = 0;
  const ranges = pairs.map((pair) => pair.querySelector("input"));
  if (controls) {
    const autoplayDuration = 5000;
    const reviewDuration = 15000;
    const hoverCapable = matchMedia("(any-hover: hover)");
    const previews = pairs.map((pair) => pair.querySelector(".pair-preview"));
    const stages = pairs.map((pair) => pair.querySelector(".compare-stage"));
    const archivePhotos = pairs.map((pair) => pair.querySelector(".before"));
    const progressFills = pairs.map((pair) => pair.querySelector(".pair-progress-fill"));
    let visible = false;
    let manuallyPaused = false;
    let playbackFocus;
    let press;
    let rotation;

    function show(index, announce = true) {
      active = index;
      const count = pairs.length;
      const nextCount = Math.min(3, Math.ceil((count - 1) / 2));
      const previousCount = Math.min(3, Math.floor((count - 1) / 2));
      pairs.forEach((pair, position) => {
        const ahead = (position - active + count) % count;
        const behind = (active - position + count) % count;
        let slot = "hidden";
        if (position === active) slot = "front";
        else if (ahead <= nextCount) slot = ahead === 1 ? "next" : `next-${ahead}`;
        else if (behind <= previousCount) slot = behind === 1 ? "previous" : `previous-${behind}`;
        pair.dataset.slot = slot;
        pair.inert = slot === "hidden";
        pair.setAttribute("aria-hidden", String(slot === "hidden"));
        archivePhotos[position]?.setAttribute("aria-hidden", String(slot !== "front"));
        if (ranges[position]) ranges[position].disabled = position !== active;
        stages[position].tabIndex = slot === "front" && !ranges[position] ? 0 : -1;
      });
      if (announce) announcement.textContent = pairs[active].querySelector("h3").textContent;
    }
    const initial = pairs.findIndex(pair => pair.dataset.slot === "front");
    show(Math.max(0, initial), false);
    controls.hidden = false;
    requestAnimationFrame(() => { section.dataset.ready = ""; });

    function syncRotation() {
      if (!rotation) return;
      const focus = document.activeElement;
      if (!visible || document.hidden || reducedMotion.matches || manuallyPaused || press ||
          (focus !== playbackFocus && deck.contains(focus) && focus.matches(":focus-visible"))) {
        if (rotation.playState === "running") rotation.pause();
        return;
      }
      if (rotation.playState === "finished") {
        show((active + 1) % pairs.length, false);
        startRotation(autoplayDuration);
      } else {
        const rate = hoverCapable.matches && stages[active].matches(":hover") ? 0.25 : 1;
        rotation.updatePlaybackRate(rate);
        if (rotation.playState === "paused") rotation.play();
      }
    }

    function startRotation(duration) {
      rotation?.cancel();
      rotation = progressFills[active].animate(
        [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
        { duration, fill: "both" },
      );
      rotation.pause();
      rotation.onfinish = syncRotation;
      syncRotation();
    }

    function choose(index) {
      show(index);
      startRotation(reviewDuration);
    }

    function toggleRotation() {
      if (reducedMotion.matches) return;
      if (rotation) manuallyPaused = !manuallyPaused;
      if (!manuallyPaused) playbackFocus = document.activeElement;
      announcement.textContent = manuallyPaused ? "המעבר האוטומטי הושהה" : "המעבר האוטומטי חודש";
      if (rotation) syncRotation();
      else startRotation(autoplayDuration);
    }

    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.5;
      syncRotation();
    }, { threshold: 0.5 });
    visibility.observe(deck);
    if (!section.hasAttribute("data-place-selected")) startRotation(autoplayDuration);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) press = null;
      syncRotation();
    });
    reducedMotion.addEventListener("change", syncRotation);
    deck.addEventListener("focusin", syncRotation);
    deck.addEventListener("focusout", () => {
      playbackFocus = null;
      queueMicrotask(syncRotation);
    });
    for (const [index, stage] of stages.entries()) {
      if (!ranges[index]) {
        stage.setAttribute("role", "group");
        stage.setAttribute("aria-label", "השהיה והמשך של המעבר האוטומטי");
      }
      (ranges[index] || stage).setAttribute("aria-keyshortcuts", "Enter");
      stage.addEventListener("pointerenter", syncRotation);
      stage.addEventListener("pointerleave", syncRotation);
    }
    deck.addEventListener("pointerdown", (event) => {
      const stage = stages[active];
      if (event.button !== 0 || !event.isPrimary || !stage.contains(event.target)) return;
      press = { stage, id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false };
      syncRotation();
    });
    function moved(event) {
      return Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6;
    }
    document.addEventListener("pointermove", (event) => {
      if (event.pointerId === press?.id && moved(event)) press.dragged = true;
    });
    document.addEventListener("pointerup", (event) => {
      if (event.pointerId !== press?.id) return;
      const tap = !press.dragged && !moved(event) && press.stage === stages[active] &&
        press.stage.contains(event.target);
      press = null;
      if (tap) toggleRotation();
      else syncRotation();
    });
    document.addEventListener("pointercancel", (event) => {
      if (event.pointerId !== press?.id) return;
      press = null;
      syncRotation();
    });
    deck.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || !stages[active].contains(event.target) || reducedMotion.matches) return;
      event.preventDefault();
      if (!event.repeat) toggleRotation();
    });

    previous.addEventListener("click", () => choose((active - 1 + pairs.length) % pairs.length));
    next.addEventListener("click", () => choose((active + 1) % pairs.length));
    previews.forEach((preview, index) => {
      preview.addEventListener("click", (event) => {
        choose(index);
        if (event.detail === 0) {
          const target = ranges[index] || pairs[index].querySelector("h3");
          target.focus({ preventScroll: true });
        }
      });
    });
  }
}
setupFeatureStories(document.querySelector(".hero .feature"));
setupMayors(document.querySelector(".mayors"));

const house = document.querySelector(".house, .survey");
if (house) {
  const observer = new IntersectionObserver(async (entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    try {
      const { createHouseViewer } = await import("./house.js");
      await createHouseViewer(house);
    } catch {
      // The opening image and the room list remain available.
    }
  }, { rootMargin: "140% 0px 180% 0px" });
  observer.observe(house);
}
enableFilms();

if ("IntersectionObserver" in window) {
  const reveals = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.dataset.textRevealState = "visible";
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -8% 0px" });
  for (const element of document.querySelectorAll("[data-text-reveal]")) {
    element.dataset.textRevealState = "waiting";
    reveals.observe(element);
  }
}

const sceneAnchors = ["#portrait", "#city", "#junction", "#street", "#then-now"];
const entryAnchor = location.hash;
if (sceneAnchors.includes(entryAnchor) && performance.getEntriesByType("navigation")[0]?.type === "navigate") {
  // The sticky sequence can move its anchors after Safari first resolves the fragment.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted && location.hash === entryAnchor) requestAnimationFrame(() => {
      document.getElementById(entryAnchor.slice(1))?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }, { once: true });
}
