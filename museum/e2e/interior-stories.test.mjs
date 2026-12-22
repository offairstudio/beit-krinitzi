import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const base = process.env.MUSEUM_URL || "http://127.0.0.1:8766/";
for (const engine of [chromium, webkit]) {
  test(engine.name() + " — house tour, chronology and year lookup", async () => {
    const browser = await engine.launch();
    try {
      for (const width of [1280, 390]) {
        const page = await browser.newPage({
          viewport: { width, height: 860 }, reducedMotion: width === 390 ? "reduce" : "no-preference",
        });
        page.setDefaultTimeout(10000);
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        page.on("response", response => {
          if (response.status() >= 400) errors.push(response.url());
        });
        await page.goto(new URL("the-house/inside/#tour", base).href);
        await page.locator(".house-orbit[data-render-mode]").waitFor();
        for (const key of ["entry", "dining", "salon", "interior", "sewing", "archive", "all"]) {
          await page.locator(`[data-stop="${key}"]`).click();
          await page.locator(`[data-note="${key}"]`).waitFor();
          assert.equal(await page.locator("[data-stop][aria-pressed=true]").count(), 1);
          if (process.env.TOUR_PREVIEWS && width === 1280 && engine === chromium) {
            await page.locator(".house-view").screenshot({ path: process.env.TOUR_PREVIEWS + "/" + key + ".jpg" });
          }
        }
        await page.locator('label[for="today"]').click();
        await page.locator(".periods .today").waitFor();
        await page.goto(new URL("city/timeline/", base).href);
        // Scroll-linked effects only finish when their subject leaves the viewport.
        await page.evaluate(() => Promise.allSettled(document.getAnimations()
          .filter(a => a.timeline === document.timeline).map(a => a.finished)));
        assert.equal(await page.locator(".margin-note").count(), 12);
        assert.equal(await page.locator(".extra-print").count(), 5);
        assert.equal(await page.locator(".film-insert video[poster]").count(), 2);
        const hero = page.locator(".city-opening video");
        if (width === 390) assert.equal(await hero.getAttribute("src"), null);
        else await page.waitForFunction(() => document.querySelector(".city-opening video").currentTime > 0);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const portraits = page.locator("#year-2013 .print img, #year-2018 .print img");
        assert.equal(await portraits.count(), 2);
        const widths = await portraits.evaluateAll(images => images.map(img => img.offsetWidth));
        assert.equal(widths[0], widths[1]);
        assert(widths[0] > 0);
        const index = page.locator(".time-dial summary");
        await index.click();
        assert.equal(await page.locator(".time-dial nav a").count(), 19);
        await page.locator('a[href="#year-2026"]').click();
        await page.waitForURL("**/city/timeline/#year-2026");
        await page.locator('.time-dial summary b').filter({hasText:'2026'}).waitFor();
        await index.click();
        await page.locator('a[href="#year-1956"]').click();
        await page.locator('a[href="#year-1956"][aria-current=step]').waitFor({state:"attached"});
        await page.locator("#year-1956 [data-enlarge]").click();
        await page.locator(".interior-lightbox[open]").waitFor();
        await page.keyboard.press("Escape");
        await index.click();
        await page.locator(".time-dial select").selectOption("1988");
        await page.locator(".time-dial button").click();
        await page.waitForURL("**/city/timeline/#year-1988");
        await page.locator('a[href="#year-1988"][aria-current=step]').waitFor({state:"attached"});
        await index.click();
        await page.locator(".time-dial select").selectOption("1926");
        await page.locator(".time-dial button").click();
        await page.waitForURL("**/city/?year=1926#timeline");
        await page.locator(".timeline-result h3").waitFor();
        assert.equal(await page.locator(".timeline-result h3").innerText(), "1926");
        assert.deepEqual(errors, []);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  });
}
