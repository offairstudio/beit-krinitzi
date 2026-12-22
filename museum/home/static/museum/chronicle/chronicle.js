const lead = document.querySelector(".city-opening video");
const control = document.querySelector("[data-film-control]");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const clips = document.querySelectorAll(".film-insert video");
let automatic = !motion.matches && !navigator.connection?.saveData;

function start() {
  if (!lead.src) lead.src = matchMedia("(max-width: 640px)").matches ? lead.dataset.mobile : lead.dataset.film;
  lead.play().catch(() => { control.textContent = "הפעלה"; });
}
control.hidden = false;
control.onclick = () => {
  automatic = false;
  if (lead.paused) start();
  else lead.pause();
};
lead.onplay = () => { control.textContent = "השהיה"; };
lead.onpause = () => { control.textContent = lead.ended ? "שוב" : "הפעלה"; };
motion.onchange = () => {
  automatic = false;
  lead.pause();
  clips.forEach(clip => clip.pause());
};
const observer = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) target.pause();
    else if (target === lead && automatic && !lead.ended) start();
    else if (target !== lead && target.preload === "none" && !navigator.connection?.saveData) {
      target.preload = "metadata";
    }
  }
});
observer.observe(lead);
clips.forEach(clip => observer.observe(clip));

// Show the story behind a year before committing to a jump.
const rail = document.querySelector(".time-dial");
const preview = document.createElement("span");
preview.className = "station-preview";
preview.hidden = true;
preview.setAttribute("aria-hidden", "true");
rail.append(preview);
function hidePreview() { preview.hidden = true; }
for (const link of rail.querySelectorAll("nav a")) {
  function showPreview() {
    const heading = document.getElementById(link.hash.slice(1))?.querySelector("h2");
    if (!heading) return;
    preview.textContent = heading.textContent;
    preview.hidden = false;
    const rect = link.getBoundingClientRect();
    const middle = rect.left + rect.width / 2 - rail.getBoundingClientRect().left;
    const inset = preview.offsetWidth / 2 + 8;
    preview.style.left = Math.max(inset, Math.min(rail.clientWidth - inset, middle)) + "px";
  }
  link.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") showPreview();
  });
  link.addEventListener("focus", () => { if (link.matches(":focus-visible")) showPreview(); });
  for (const event of ["blur", "pointerleave", "click"]) link.addEventListener(event, hidePreview);
}
rail.querySelector("nav").addEventListener("scroll", hidePreview);
document.addEventListener("keydown", event => { if (event.key === "Escape") hidePreview(); });
