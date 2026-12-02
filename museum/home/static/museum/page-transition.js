window.addEventListener("pageswap", event => {
  const transition = event.viewTransition;
  if (!transition) return;
  transition.ready.catch(() => {});
  const activation = event.activation;
  if (activation?.navigationType === "traverse" && activation.entry.url) {
    const destination = new URL(activation.entry.url);
    // The homepage must restore its scroll position before decoding the saved frame.
    if (destination.pathname === "/" && destination.hash) transition.skipTransition();
  }
});
window.addEventListener("pagereveal", event => { event.viewTransition?.ready.catch(() => {}); });
