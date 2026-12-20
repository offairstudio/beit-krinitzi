window.addEventListener("pageswap", event => {
  const transition = event.viewTransition;
  if (!transition) return;
  transition.ready.catch(() => {});
  const activation = event.activation;
  if (!activation?.entry.url) return;
  const destination = new URL(activation.entry.url);
  const filteringDirectory = location.pathname === "/city/directory/" && destination.pathname === location.pathname;
  const selectingYear = destination.pathname === "/city/" && destination.hash === "#timeline"
    && (location.pathname === "/city/timeline/" || location.pathname === "/city/");
  if (filteringDirectory || selectingYear) transition.skipTransition();
  if (activation.navigationType === "traverse") {
    // The homepage must restore its scroll position before decoding the saved frame.
    if (destination.pathname === "/" && destination.hash) transition.skipTransition();
  }
});
window.addEventListener("pagereveal", event => {
  if (!event.viewTransition) return;
  const root = document.documentElement;
  root.setAttribute("data-page-arrival", "");
  event.viewTransition.ready.catch(() => root.removeAttribute("data-page-arrival"));
});
