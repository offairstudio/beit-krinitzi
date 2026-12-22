// Choose once per player. Changing sources on resize discards decoded frames.
let slowCover = false;
function compactFilms() {
  const network = navigator.connection;
  // Safari may not report connection speed. If even the opening still
  // took a second to arrive, avoid competing for another 45 MB of video.
  const cover = performance.getEntriesByType("resource").find(
    entry => entry.name.endsWith("/frames/rise-first.webp")
  );
  const poster = document.querySelector(".hero-image .cover");
  if (cover?.duration > 1000 || (poster && !poster.complete && performance.now() > 1100)) {
    slowCover = true;
  }
  return slowCover || matchMedia("(max-width: 960px)").matches || network?.saveData ||
    ["slow-2g", "2g", "3g"].includes(network?.effectiveType) ||
    (network?.downlink > 0 && network.downlink < 6);
}

export function filmSource(url) {
  if (!url || !compactFilms()) return url;
  const source = new URL(url, document.baseURI);
  if (source.origin !== location.origin ||
      !/^\/static\/(frames\/(rise|settling)|map-street\/street-journey|museum\/rg\/office-pair)\.mp4$/.test(source.pathname)) return url;
  const filename = source.pathname.split("/").pop();
  return new URL("./films/compact/" + filename + source.search, import.meta.url).href;
}
