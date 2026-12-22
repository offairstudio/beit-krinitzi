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
      await move(page, 3 / 18.5);
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".mayor-copy")).opacity === "1");
      assert.deepEqual(await page.locator(".pair-name strong").allTextContents(), ["אברהם קריניצי", "כרמל שאמה הכהן"]);
      assert.equal(await page.locator("#leaders, .person").count(), 0);
      assert.equal(await page.locator(".pair-divider").count(), 0);
      assert.match(await page.locator(".rg-shot").getAttribute("src"), /pair-start\.webp/);
      await move(page, 6 / 18.5);
      await page.waitForFunction(() => {
        const film = document.querySelector(".rg-film.ready");
        return film && !film.seeking && Math.abs(film.currentTime - 2) < .05 && film.duration > 13.5;
      });
      await move(page, 12.5 / 18.5);
      await page.waitForFunction(() => {
        const film = document.querySelector(".rg-film.ready");
        return film && !film.seeking && Math.abs(film.currentTime - 8.5) < .05;
      });
      assert.equal(await page.locator(".rg-film").evaluate(f => new URL(f.currentSrc).origin), new URL(base).origin);
      await move(page, 16.4 / 18.5);
      const preparing = page.locator(".office-gallery[inert]:not([hidden])");
      await preparing.waitFor({ state: "attached" });
      assert.equal(await preparing.evaluate(el => getComputedStyle(el).opacity), "0");
      await move(page, .95);
      const pins = page.locator(".office-gallery:not([inert]) .office-tag:visible");
      await pins.first().waitFor();
      assert.equal(await page.locator(".office-gallery").evaluate(el => getComputedStyle(el).opacity), "1");
      assert.equal(await pins.count(), 9);
      await move(page, 10.25 / 18.5);
      await page.waitForFunction(() => {
        const film = document.querySelector(".rg-film.ready");
        return film && !film.seeking && Math.abs(film.currentTime - 6.25) < .06;
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.route("**/office-pair.mp4*", route => route.abort());
      await page.reload({ waitUntil: "domcontentloaded" });
      await move(page, 12.5 / 18.5);
      await page.waitForFunction(() => document.querySelector(".rg-film")?.error);
      await move(page, 16.4 / 18.5);
      await preparing.waitFor({ state: "attached" });
      assert.equal(await preparing.evaluate(el => getComputedStyle(el).opacity), "0");
      await move(page, .95);
      await pins.first().waitFor();
      assert.equal(await page.locator(".office-gallery").evaluate(el => getComputedStyle(el).opacity), "1");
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

for (const engine of [chromium, webkit]) {
  test(engine.name() + " — pin targets and persistent desk navigation", async () => {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
      const problems = [];
      page.on("pageerror", error => problems.push(error.message));
      await page.goto(new URL("?projects=map", base).href, { waitUntil: "domcontentloaded" });
      const pins = page.locator(".office-tag");
      await page.locator(".office-tag.suggest").waitFor();
      assert.equal(await pins.count(), 9);
      for (const width of [390, 320, 1366]) {
        await page.setViewportSize({ width, height: width > 600 ? 768 : 844 });
        // Reposition within the sticky section after the page above it reflows.
        await move(page, .95);
        await page.locator(".office-gallery:not([inert]) .office-tag").first().waitFor();
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        const misses = await pins.evaluateAll(items => {
          const misses = [];
          for (const pin of items) {
            const rect = pin.getBoundingClientRect();
            for (let x = -12; x <= 12; x += 3) {
              for (let y = -12; y <= 12; y += 3) {
                const at = document.elementFromPoint(rect.x + rect.width / 2 + x, rect.y + rect.height / 2 + y);
                if (at?.closest(".office-tag") !== pin) misses.push([pin.dataset.site, x, y]);
              }
            }
          }
          return misses;
        });
        assert.deepEqual(misses, []);
      }
      await pins.nth(1).tap();
      const bar = page.locator(".city-bar");
      const heading = bar.locator("h3");
      const next = bar.locator(".map-next");
      await page.waitForFunction(() => document.querySelector(".city-bar.has-holder")?.style.getPropertyValue("--shadow") === "1");
      await page.locator(".map-model.spatial canvas").waitFor();
      const start = await next.boundingBox();
      const previous = await bar.locator(".map-prev").boundingBox();
      const close = await bar.locator(".return-map").boundingBox();
      const title = await heading.boundingBox();
      assert(close.x < title.x && title.x < start.x && start.x < previous.x);
      await bar.evaluate(node => {
        window.retracted = false;
        new MutationObserver(() => { window.retracted = true; })
          .observe(node, { attributeFilter: ["hidden", "inert"] });
      });
      // Tap at the same viewport coordinates without allowing a locator to
      // scroll the target back into view between successive presses.
      const scroll = await page.evaluate(() => scrollY);
      for (let index = 0; index < 3; index++) {
        await page.touchscreen.tap(start.x + start.width / 2, start.y + start.height / 2);
      }
      assert.equal(await heading.innerText(), "בית העירייה");
      await page.waitForFunction(() => document.querySelector(".desk-plane")
        .parentElement.style.getPropertyValue("--ground").includes("cityhall"));
      assert.equal(await page.evaluate(() => scrollY), scroll);
      assert.deepEqual(await next.boundingBox(), start);
      await next.focus();
      await page.keyboard.press("ArrowRight");
      assert.equal(await heading.innerText(), "גן המלך דוד");
      assert.equal(await page.evaluate(() => window.retracted), false);
      await page.keyboard.press("Escape");
      await bar.waitFor({ state: "hidden" });
      await pins.nth(3).waitFor();
      await page.waitForFunction(() => document.activeElement.dataset.site === "3");
      assert.deepEqual(problems, []);
    } finally {
      await browser.close();
    }
  });
}
