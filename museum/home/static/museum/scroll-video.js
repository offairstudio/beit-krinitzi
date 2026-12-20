// A paused video follows the requested scroll position. Keep one seek in flight
// and recover if the browser never completes it after suspending the page.
export function createScrollVideo(video, schedule, signal) {
  let timer = 0, expired = false, retried = false, failed = false;
  let reloadOnSeek = false, shownTime = 0, lastAttempt = -Infinity;
  const options = { signal };

  function clearWatchdog() {
    clearTimeout(timer);
    timer = 0;
    expired = false;
  }

  function watch(target) {
    if (timer) return;
    const ranges = video.buffered;
    let buffered = false;
    for (let index = 0; index < ranges.length; index += 1) {
      if (target >= ranges.start(index) && target <= ranges.end(index)) {
        buffered = true;
        break;
      }
    }
    // A seek within downloaded media should settle quickly. Allow time to fetch
    // the first frame or a new byte range on a slow connection.
    const delay = buffered && video.readyState >= video.HAVE_CURRENT_DATA ? 1200 : 12000;
    timer = setTimeout(() => {
      timer = 0;
      expired = true;
      schedule();
    }, delay);
  }

  function reload() {
    clearWatchdog();
    lastAttempt = -Infinity;
    video.classList.remove("ready");
    shownTime = 0;
    video.load();
    watch();
  }

  function present() {
    if (!video.seeking && video.readyState >= video.HAVE_CURRENT_DATA) {
      shownTime = video.currentTime;
      clearWatchdog();
    }
    schedule();
  }
  for (const event of ["loadeddata", "canplay", "seeked"]) video.addEventListener(event, present, options);
  video.addEventListener("loadedmetadata", schedule, options);
  video.addEventListener("progress", () => {
    if (timer && !video.seeking) schedule();
  }, options);
  video.addEventListener("error", () => {
    clearWatchdog();
    video.classList.remove("ready");
    schedule();
  }, options);
  signal.addEventListener("abort", clearWatchdog, { once: true });

  return {
    get time() { return shownTime; },
    seek(target, tolerance = .035) {
      if (document.hidden || signal.aborted || !video.hasAttribute("src")) return;
      if (reloadOnSeek) {
        reloadOnSeek = false;
        reload();
        return;
      }
      if (failed || video.error) return;
      const seekable = Number.isFinite(target) && video.readyState >= video.HAVE_METADATA && !video.seeking;
      const atTarget = seekable && Math.abs(video.currentTime - target) <= tolerance;
      if (target === 0 && (!atTarget || shownTime > tolerance)) video.classList.remove("ready");
      // Check completion first in case a media event and the timer ran in the same turn.
      if (atTarget && video.readyState >= video.HAVE_CURRENT_DATA) {
        clearWatchdog();
        retried = false;
        shownTime = video.currentTime;
        video.classList.add("ready");
        return;
      }
      if (expired) {
        clearWatchdog();
        video.classList.remove("ready");
        if (retried) {
          failed = true;
          return;
        }
        retried = true;
        reload();
        return;
      }
      // Some servers initially report an empty seekable range. Browsers
      // can acknowledge an out-of-range seek at zero, causing a busy loop.
      // Retry as the range grows, keeping only the latest scroll position.
      if (seekable && !atTarget) {
        const ranges = video.seekable;
        let available = false;
        for (let i = 0; i < ranges.length; i++) {
          if (target >= ranges.start(i) && target <= ranges.end(i)) {
            available = true;
            break;
          }
        }
        if (available || performance.now() - lastAttempt >= 350) {
          lastAttempt = performance.now();
          video.currentTime = target;
        }
      }
      watch(target);
    },
    suspend: clearWatchdog,
    resume() {
      clearWatchdog();
      if (!video.hasAttribute("src")) return;
      video.classList.remove("ready");
      failed = false;
      retried = false;
      // Safari can report a successful seek while presenting the pre-suspension frame.
      // Recreate the decoder when the scene next needs to display the video.
      reloadOnSeek = true;
    },
  };
}
