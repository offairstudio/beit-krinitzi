const photos = document.querySelectorAll("[data-enlarge]");

if (photos.length && typeof HTMLDialogElement !== "undefined" && HTMLDialogElement.prototype.showModal) {
  const dialog = document.createElement("dialog");
  dialog.className = "interior-lightbox";
  dialog.setAttribute("aria-labelledby", "photo-caption");
  const close = document.createElement("button");
  close.className = "interior-submit";
  close.type = "button";
  close.textContent = "סגירת התצלום";
  const picture = document.createElement("img");
  const caption = document.createElement("p");
  caption.id = "photo-caption";
  dialog.append(close, picture, caption);
  document.body.append(dialog);
  let opener;

  for (const link of photos) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      const label = link.nextElementSibling?.textContent || link.getAttribute("aria-label");
      caption.textContent = label;
      picture.alt = label;
      picture.src = link.href;
      dialog.showModal();
      close.focus();
    });
  }
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => opener.focus({ preventScroll: true }));
}

const dial = document.querySelector(".time-dial");
if (dial) {
  const track = dial.querySelector("nav");
  const links = [...track.querySelectorAll("a")];
  const stories = links.map(link => document.getElementById(link.hash.slice(1)));
  dial.querySelector("form").addEventListener("submit", event => {
    const year = dial.querySelector("select").value;
    const story = stories.find(item => item.querySelector(".year-date").textContent === year);
    if (story) {
      event.preventDefault();
      location.hash = story.id;
      story.focus({ preventScroll: true });
    }
  });
  let active = -1;
  let pending = false;
  function updateYear() {
    pending = false;
    const index = Math.max(0, stories.findLastIndex(story => story.getBoundingClientRect().top <= innerHeight * .48));
    if (active === index) return;
    if (active >= 0) links[active].removeAttribute("aria-current");
    active = index;
    const link = links[index];
    link.setAttribute("aria-current", "step");
    const box = link.getBoundingClientRect();
    const rail = track.getBoundingClientRect();
    if (box.left < rail.left || box.right > rail.right) {
      track.scrollBy({ left: box.left + box.width / 2 - rail.left - rail.width / 2 });
    }
  }
  function scheduleYear() {
    if (!pending) requestAnimationFrame(updateYear);
    pending = true;
  }
  addEventListener("scroll", scheduleYear, { passive: true });
  addEventListener("resize", scheduleYear);
  updateYear();
  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("year-revealed");
        reveal.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -8%" });
    stories.forEach(story => reveal.observe(story));
  }
}
