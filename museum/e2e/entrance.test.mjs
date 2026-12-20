import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const demo = process.env.MUSEUM_SEQUENCE_URL || "http://127.0.0.1:8775/?compare=1";

async function scrollScene(page, progress) {
  await page.locator(".opening-sequence").evaluate((scene, p) => {
    const distance = scene.offsetHeight - scene.querySelector(".hero-stage").offsetHeight;
    scrollTo({ top: scrollY + scene.getBoundingClientRect().top + p * distance, behavior: "instant" });
  }, progress);
}

for (const engine of [chromium, webkit]) {
  test(engine.name() + " — entrance, continuous seated frame, scroll and held portrait", { timeout: 80000 }, async () => {
    const browser = await engine.launch(engine === chromium && process.env.CHROME_CHANNEL
      ? { channel: process.env.CHROME_CHANNEL } : {});
    try {
      const page = await browser.newPage({ viewport: { width: 1292, height: 955 } });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const { promise: coverPending, resolve: releaseCover } = Promise.withResolvers();
      await page.route("**/frames/rise-first.webp", async route => {
        await coverPending;
        await route.continue();
      });
      try {
        await page.goto(demo, { waitUntil: "domcontentloaded" });
        await page.locator(".opening-sequence").waitFor({ state: "attached" });
        const cover = page.locator(".hero-image .cover");
        const preload = page.locator('head link[rel="preload"][as="image"]');
        assert.equal(await cover.getAttribute("fetchpriority"), "high");
        assert.equal(await preload.getAttribute("href"), await cover.getAttribute("src"));
        assert.equal(await page.locator(".entrance-camera video[src], .journey-take[src]").count(), 0);
      } finally {
        releaseCover();
      }
      await page.waitForLoadState("load");
      const camera = page.locator(".entrance-camera");
      const leaves = camera.locator(".entrance-leaves");
      const rise = camera.locator("video:not(.entrance-leaves, .entrance-settling)");
      const settling = camera.locator(".entrance-settling");
      await page.waitForFunction(() => {
        const intro = document.querySelector(".entrance-settling");
        return intro.currentTime > .15 && intro.classList.contains("playing");
      });
      assert(await leaves.evaluate(el => el.paused));
      assert.equal(await camera.evaluate(el => getComputedStyle(el).transform), "none");
      await camera.locator("video.ready").waitFor({ state: "attached" });
      await page.waitForFunction(() => document.querySelector(".entrance-leaves").currentTime > .04);
      assert.equal(await page.locator(".journey-take").getAttribute("src"), null);
      assert(await settling.evaluate(el => el.ended && !el.classList.contains("playing")));
      // Observe two native foliage wraps after the family has settled.
      await leaves.evaluate(video => new Promise(resolve => {
        let last = video.currentTime, wraps = 0;
        function sample() {
          if (video.currentTime < last - 1) wraps += 1;
          last = video.currentTime;
          if (wraps === 2) resolve();
          else requestAnimationFrame(sample);
        }
        sample();
      }));
      assert.equal(await camera.evaluate(el => getComputedStyle(el).transform), "none");
      assert.equal(await rise.evaluate(el => el.currentTime), 0);
      assert.equal(await rise.evaluate(el => getComputedStyle(el).visibility), "hidden");
      for (const loopTime of [.65, 2.60, 4.25]) {
        await leaves.evaluate((el, t) => new Promise(resolve => {
          el.addEventListener("seeked", resolve, { once: true });
          el.currentTime = t;
        }), loopTime);
        await scrollScene(page, .17);
        await page.waitForFunction(() => {
          const v = document.querySelector(".entrance-camera video");
          return !v.seeking && v.currentTime > 2 && v.currentTime < 3.4;
        });
        assert(await leaves.evaluate(el => el.paused && +getComputedStyle(el).opacity === 0));
        await scrollScene(page, 0);
        await page.waitForFunction(() => {
          const [r, l] = document.querySelectorAll(".entrance-camera video");
          return !r.seeking && r.currentTime === 0 && !l.paused && +getComputedStyle(l).opacity === 1;
        });
        assert.equal(await camera.evaluate(el => el.getAnimations().length), 0);
      }
      await scrollScene(page, .34);
      await page.waitForFunction(() => {
        const video = document.querySelector(".entrance-camera video:not(.entrance-leaves, .entrance-settling)");
        const topCard = document.querySelector(".archive-card.a1");
        const lastCard = document.querySelector(".archive-card.a3");
        return !video.seeking && video.currentTime > 4 && video.duration - video.currentTime > .6
          && +getComputedStyle(topCard).opacity > .7 && +getComputedStyle(lastCard).opacity === 0
          && +getComputedStyle(document.querySelector(".portrait-copy")).opacity > .15;
      });
      const lineOrigin = () => page.locator(".archive-lines path").first()
        .evaluate(path => path.getPointAtLength(0).x);
      const walkingOrigin = await lineOrigin();
      await scrollScene(page, .43);
      await page.waitForFunction(() => {
        const map = document.querySelector(".journey-take");
        return map?.hasAttribute("src") && map.preload === "metadata";
      });
      await page.waitForFunction(origin =>
        Math.abs(document.querySelector(".archive-lines path").getPointAtLength(0).x - origin) > 8,
      walkingOrigin);

      await scrollScene(page, .94);
      await page.waitForFunction(() => {
        const video = document.querySelector(".entrance-camera video:not(.entrance-leaves, .entrance-settling)");
        return !video.seeking && video.paused && video.duration - video.currentTime < .08
          && [...document.querySelectorAll(".archive-card")].every(card => +getComputedStyle(card).opacity === 1);
      });
      assert.equal(await page.locator(".portrait-copy").evaluate(el => +getComputedStyle(el).opacity), 1);
      await page.waitForFunction(() => {
        const images = [...document.querySelectorAll(".archives .archive")];
        return images.length === 6 && images.every(img => img.complete && img.naturalWidth > 0);
      });
      assert.equal(await page.locator(".portrait > .cover").evaluate(el => getComputedStyle(el).visibility), "hidden");
      const bridge = page.getByRole("button", { name: /ראובן ואסתר רובין עם קריניצי/ });
      const edgeX = () => page.locator(".archive-lines path").first().evaluate(path =>
        path.getPointAtLength(path.getTotalLength()).x);
      // With no pointer over it, the print drifts but the silhouette anchor stays fixed.
      const archiveSample = () => page.evaluate(() => {
        const card = document.querySelector(".archive-card.a0");
        const print = card.querySelector(".archive-print");
        const surface = card.closest(".archives").getBoundingClientRect();
        const point = card.querySelector(".archive-link-point").getBoundingClientRect();
        const path = document.querySelector(".archive-lines path");
        const origin = path.getPointAtLength(0);
        const end = path.getPointAtLength(path.getTotalLength());
        return {
          opening: [origin.x, origin.y],
          position: [end.x, end.y],
          gap: Math.hypot(end.x - point.left + surface.left, end.y - point.top + surface.top),
          framing: [print.offsetWidth, print.offsetHeight, getComputedStyle(card).rotate, getComputedStyle(print).rotate],
        };
      });
      const first = await archiveSample();
      await page.waitForFunction(([x, y]) => {
        const path = document.querySelector(".archive-lines path");
        const point = path.getPointAtLength(path.getTotalLength());
        return Math.hypot(point.x - x, point.y - y) > 1;
      }, first.position);
      const second = await archiveSample();
      assert.deepEqual(second.opening, first.opening);
      assert.deepEqual(second.framing, first.framing);
      assert(first.gap < 1 && second.gap < 1);
      const restingEdge = await edgeX();
      await bridge.hover({ position: { x: 25, y: 25 } });
      await page.waitForFunction(edge => {
        const path = document.querySelector(".archive-lines path");
        const caption = document.querySelector(".a0 .archive-caption");
        return Math.abs(path.getPointAtLength(path.getTotalLength()).x - edge) > 4
          && +getComputedStyle(caption).opacity > .9;
      }, restingEdge);
      const shiftedEdge = await edgeX();
      await bridge.hover({ position: { x: 150, y: 48 } });
      await page.waitForFunction(edge => {
        const path = document.querySelector(".archive-lines path");
        return path.getPointAtLength(path.getTotalLength()).x - edge > 6;
      }, shiftedEdge);
      await bridge.press("Enter");
      assert.equal(await bridge.getAttribute("aria-expanded"), "true");
      const viewer = page.locator("#archive-viewer");
      await viewer.waitFor();
      await viewer.locator("video[data-playing]").waitFor();
      assert.equal(await viewer.locator("#archive-viewer-title").textContent(), await bridge.getAttribute("aria-label"));
      await page.keyboard.press("Escape");
      await viewer.waitFor({ state: "hidden" });
      assert.equal(await bridge.getAttribute("aria-expanded"), "false");
      assert(await bridge.evaluate(el => document.activeElement === el));

      assert.equal(await page.locator("#source-comparison").count(), 0);

      // A restored player can still stall after its initial reload. Keep the still visible until recovery.
      await rise.evaluate(video => {
        const nativeSeeking = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "seeking").get;
        let stalled = true;
        Object.defineProperty(video, "seeking", { get: () => stalled || nativeSeeking.call(video) });
        const load = video.load.bind(video);
        let loads = 0;
        video.load = () => {
          loads += 1;
          if (loads > 1) stalled = false;
          video.dataset.reloads = String(loads);
          load();
        };
        Object.defineProperty(document, "hidden", { value: true, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await scrollScene(page, .25);
      await page.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event("visibilitychange"));
        window.dispatchEvent(new Event("focus"));
      });
      await page.waitForFunction(() => {
        const video = document.querySelector(".entrance-camera video:not(.entrance-leaves, .entrance-settling)");
        return video.dataset.reloads === "1" && +getComputedStyle(video).opacity === 0;
      });
      await page.waitForFunction(() => {
        const video = document.querySelector(".entrance-camera video:not(.entrance-leaves, .entrance-settling)");
        return video.dataset.reloads === "2" && video.currentTime > 3 && video.currentTime < 4.3
          && !video.seeking && video.classList.contains("ready");
      });

      await page.evaluate(() => {
        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      });
      await page.waitForFunction(() => {
        const video = document.querySelector(".entrance-camera video:not(.entrance-leaves, .entrance-settling)");
        return video.dataset.reloads === "3" && !video.seeking && video.classList.contains("ready")
          && video.currentTime > 3 && video.currentTime < 4.3;
      });
      await scrollScene(page, 0);
      await page.waitForFunction(() => {
        const [rise, leaves] = document.querySelectorAll(".entrance-camera video");
        return getComputedStyle(rise).visibility === "hidden" && !leaves.paused;
      });

      // Safari can jump to the fragment on Back and lose the visitor's position.
      const anchored = new URL("#portrait", demo);
      await page.goto(anchored.href);
      await scrollScene(page, .17);
      await page.waitForFunction(() => {
        const video = document.querySelector(".entrance-camera video:not(.entrance-leaves, .entrance-settling)");
        return history.state?.museumScrollY === scrollY && !video.seeking
          && video.classList.contains("ready") && video.currentTime > 2 && video.currentTime < 3.4;
      });
      const beforeBack = await rise.evaluate(video => ({ top: scrollY, time: video.currentTime }));
      await page.goto(new URL("/the-house/", demo).href);
      await page.goBack();
      await page.waitForFunction(({ top, time }) => {
        const video = document.querySelector(".entrance-camera video:not(.entrance-leaves, .entrance-settling)");
        return Math.abs(scrollY - top) <= 1 && !video.seeking
          && video.classList.contains("ready") && Math.abs(video.currentTime - time) < .045;
      }, beforeBack);

      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForFunction(() => !document.querySelector(".opening-sequence"));
      assert(await camera.locator("video").evaluateAll(videos => videos.every(v => !v.hasAttribute("src") && v.paused)));

      await page.locator(".portrait").scrollIntoViewIfNeeded();
      await page.waitForFunction(() => {
        const style = getComputedStyle(document.querySelector(".a0 .archive-print"));
        return style.translate.split(" ").every(value => parseFloat(value) === 0);
      });

      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(demo);
      assert.equal(await page.locator(".opening-sequence").count(), 0);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(demo);
      await settling.locator("xpath=self::*[@src]").waitFor({ state: "attached" });
      await scrollScene(page, .13);
      await page.waitForFunction(() => {
        const intro = document.querySelector(".entrance-settling");
        const rise = intro.parentElement.querySelector("video:not(.entrance-leaves, .entrance-settling)");
        return intro.paused && !intro.classList.contains("playing") && rise.currentTime > 0;
      });
      await scrollScene(page, .94);
      await page.waitForFunction(() => +getComputedStyle(document.querySelector(".portrait-copy")).opacity === 1);
      await page.waitForFunction(() => [...document.querySelectorAll(".archive-lines path")].slice(0, 2)
        .every(line => +line.style.opacity > .15));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}
