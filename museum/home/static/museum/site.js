import { demoFontsRequested, enableDemoFonts } from "./demo-fonts.js";
import { setupMayors } from "./mayors.js";
import { enableFilms } from "./motion.js";

const root = document.documentElement;
root.classList.add("enhanced");
if (demoFontsRequested()) enableDemoFonts();
const menu = document.querySelector(".menu-toggle");
const links = document.querySelector(".nav-links");
function closeMenu() {
  menu.setAttribute("aria-expanded", "false");
  links.classList.remove("open");
}
menu.addEventListener("click", () => {
  const open = menu.getAttribute("aria-expanded") !== "true";
  menu.setAttribute("aria-expanded", String(open));
  links.classList.toggle("open", open);
});
links.addEventListener("click", closeMenu);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && links.classList.contains("open")) {
    closeMenu();
    menu.focus();
  }
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".mast") && links.classList.contains("open"))
    closeMenu();
});

const dialog = document.querySelector("#information");
if (dialog) {
  const content = dialog.querySelector(".dialog-content");
  const close = dialog.querySelector(".close");
  let opener;
  document.addEventListener("click", (event) => {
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
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (
        event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom
      )
        dialog.close();
    }
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    content.replaceChildren();
    // A keyboard user may have already moved on before the close event runs.
    if (document.activeElement === document.body || dialog.contains(document.activeElement)) {
      opener?.focus({ preventScroll: true });
    }
  });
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
  for (const range of ranges.filter(Boolean)) {
    const stage = range.parentElement;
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
  if (controls) {
    const rotation = controls.querySelector(".pair-rotation");
    const previews = pairs.map((pair) => pair.querySelector(".pair-preview"));
    const archivePhotos = pairs.map((pair) => pair.querySelector(".before"));
    let playing = !section.hasAttribute("data-place-selected");
    let visible = false;
    let inspecting = false;
    let timer = 0;

    function show(index, announce = true) {
      if (index < 0 || index >= pairs.length || (announce && index === active)) return;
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
      });
      previous.setAttribute("aria-disabled", String(active === 0));
      next.setAttribute("aria-disabled", String(active === pairs.length - 1));
      if (announce) announcement.textContent = pairs[active].querySelector("h3").textContent;
    }
    const initial = pairs.findIndex(pair => pair.dataset.slot === "front");
    show(Math.max(0, initial), false);
    controls.hidden = false;
    requestAnimationFrame(() => { section.dataset.ready = ""; });

    function scheduleRotation() {
      clearTimeout(timer);
      const focus = document.activeElement;
      if (!playing || !visible || document.hidden || reducedMotion.matches || inspecting ||
          (focus !== rotation && section.contains(focus))) return;
      timer = setTimeout(() => {
        show((active + 1) % pairs.length, false);
        scheduleRotation();
      }, 5000);
    }

    function updateRotation() {
      rotation.hidden = reducedMotion.matches;
      rotation.toggleAttribute("data-playing", playing);
      rotation.setAttribute("aria-label", playing ? "השהיית מעבר אוטומטי" : "הפעלת מעבר אוטומטי");
      scheduleRotation();
    }

    function stopRotation() {
      if (!playing) return;
      playing = false;
      updateRotation();
    }

    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.5;
      if (!visible) inspecting = false;
      scheduleRotation();
    }, { threshold: 0.5 });
    visibility.observe(deck);
    document.addEventListener("visibilitychange", scheduleRotation);
    reducedMotion.addEventListener("change", updateRotation);
    section.addEventListener("focusin", scheduleRotation);
    section.addEventListener("focusout", () => queueMicrotask(scheduleRotation));
    deck.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || !event.target.closest('[data-slot="front"] .compare-stage') || inspecting) return;
      inspecting = true;
      scheduleRotation();
    });
    for (const stage of deck.querySelectorAll(".compare-stage")) {
      stage.addEventListener("pointerleave", () => {
        if (!inspecting) return;
        inspecting = false;
        scheduleRotation();
      });
    }
    deck.addEventListener("pointerdown", (event) => {
      if (event.target.matches('input[type="range"]')) stopRotation();
    });
    deck.addEventListener("input", stopRotation);
    rotation.addEventListener("click", () => {
      playing = !playing;
      updateRotation();
    });
    updateRotation();

    previous.addEventListener("click", () => {
      if (active === 0) return;
      stopRotation();
      show(active - 1);
    });
    next.addEventListener("click", () => {
      if (active === pairs.length - 1) return;
      stopRotation();
      show(active + 1);
    });
    previews.forEach((preview, index) => {
      preview.addEventListener("click", (event) => {
        stopRotation();
        show(index);
        if (event.detail === 0) {
          const target = ranges[index] || pairs[index].querySelector("h3");
          target.focus({ preventScroll: true });
        }
      });
    });
  }
}
setupMayors(document.querySelector(".mayors"));

const house = document.querySelector(".house");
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
  }, { rootMargin: "500px 0px" });
  observer.observe(house);
}
enableFilms();

if (location.hash === "#then-now" && performance.getEntriesByType("navigation")[0]?.type === "navigate") {
  // The opening sequence can shift the gallery after the browser resolves its fragment.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) requestAnimationFrame(() => {
      document.getElementById("then-now")?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }, { once: true });
}
