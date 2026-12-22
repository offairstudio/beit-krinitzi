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


const index = document.querySelector(".time-dial");
index.addEventListener("toggle", () => {
  if (!index.open) return;
  const selected = index.querySelector("[aria-current]");
  if (selected) selected.parentNode.scrollTop = selected.offsetTop - selected.parentNode.clientHeight / 3;
});
index.querySelector("nav").addEventListener("click", event => {
  if (event.target.closest("a")) index.open = false;
});
document.addEventListener("pointerdown", event => {
  if (!index.contains(event.target)) index.open = false;
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && index.open) {
    index.open = false;
    index.querySelector("summary").focus({preventScroll:true});
  }
});
