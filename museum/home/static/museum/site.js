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
  const controls = section.querySelector(".pair-controls");
  const previous = controls?.querySelector('[data-step="-1"]');
  const next = controls?.querySelector('[data-step="1"]');
  const announcement = controls?.querySelector("output");
  let active = 0;
  const ranges = pairs.map((pair) => pair.querySelector("input"));
  for (const range of ranges.filter(Boolean)) {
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
  if (controls) {
    const previews = pairs.map((pair) => pair.querySelector(".pair-preview"));
    const archivePhotos = pairs.map((pair) => pair.querySelector(".before"));

    function show(index, announce = true) {
      if (index < 0 || index >= pairs.length || (announce && index === active)) return;
      active = index;
      const behindRight = active === 0 && pairs.length > 2 ? 2 : active - 1;
      const behindLeft = active === pairs.length - 1 ? active - 2 : active + 1;
      pairs.forEach((pair, position) => {
        let slot = "hidden";
        if (position === active) slot = "front";
        else if (position === behindRight) slot = "previous";
        else if (position === behindLeft) slot = "next";
        pair.dataset.slot = slot;
        pair.setAttribute("aria-hidden", String(slot === "hidden"));
        archivePhotos[position]?.setAttribute("aria-hidden", String(slot !== "front"));
        if (ranges[position]) ranges[position].disabled = position !== active;
      });
      previous.setAttribute("aria-disabled", String(active === 0));
      next.setAttribute("aria-disabled", String(active === pairs.length - 1));
      if (announce) announcement.textContent = pairs[active].querySelector("h3").textContent;
    }
    show(0, false);
    controls.hidden = false;
    requestAnimationFrame(() => { section.dataset.ready = ""; });
    previous.addEventListener("click", () => show(active - 1));
    next.addEventListener("click", () => show(active + 1));
    previews.forEach((preview, index) => {
      preview.addEventListener("click", (event) => {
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
