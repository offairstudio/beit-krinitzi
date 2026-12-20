import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const base = process.env.MUSEUM_URL || "http://127.0.0.1:8766/";

async function move(page, progress) {
  await page.locator("#mayors").evaluate((section, value) => {
    const travel = section.offsetHeight - section.querySelector(".mayors").offsetHeight;
    scrollTo({ top: scrollY + section.getBoundingClientRect().top + value * travel, behavior: "instant" });
  }, progress);
}

for (const engine of [chromium, webkit]) {
  test(engine.name() + " — scroll video, desk fallback and city chapter styles", async () => {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      const problems = [];
      page.on("pageerror", error => problems.push(error.message));
      await page.goto(base, { waitUntil: "domcontentloaded" });
      await move(page, .6);
      await page.waitForFunction(() => {
        const film = document.querySelector(".rg-film.ready");
        return film && !film.seeking && Math.abs(film.currentTime - 5) < .05;
      });
      assert.equal(await page.locator(".rg-film").evaluate(f => new URL(f.currentSrc).origin), new URL(base).origin);
      await move(page, .95);
      const pins = page.locator(".office-gallery:not([inert]) .office-tag:visible");
      await pins.first().waitFor();
      assert.equal(await pins.count(), 9);
      await move(page, .45);
      await page.waitForFunction(() => {
        const film = document.querySelector(".rg-film.ready");
        return film && !film.seeking && Math.abs(film.currentTime - 2.75) < .06;
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.route("**/take01.mp4*", route => route.abort());
      await page.reload({ waitUntil: "domcontentloaded" });
      await move(page, .6);
      await page.waitForFunction(() => document.querySelector(".rg-film")?.error);
      await move(page, .95);
      await pins.first().waitFor();
      assert.equal(await pins.count(), 9);
      assert(await page.locator(".desk-still").isVisible());
      await page.goto(new URL("/city/", base).href);
      assert.equal(await page.locator(".folio-plates a").count(), 3);
      assert.equal(await page.locator(".folio-plates").evaluate(el => getComputedStyle(el).display), "grid");
      assert.deepEqual(problems, []);
    } finally {
      await browser.close();
    }
  });
}
