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
