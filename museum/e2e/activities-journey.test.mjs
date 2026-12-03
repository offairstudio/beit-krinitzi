import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const demo = new URL("#house", process.env.MUSEUM_SEQUENCE_URL || "http://127.0.0.1:8775/");

// Place a row at a given depth inside the viewport, independent of its animation.
async function enterRow(grid, index, depth) {
  return grid.evaluate(async (el, { index, depth }) => {
    const rowTop = el.getBoundingClientRect().top + el.children[index].offsetTop;
    scrollBy({ top: rowTop - innerHeight * (1 - depth), behavior: "instant" });
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    return [...el.children].map(card => Number(getComputedStyle(card).opacity));
  }, { index, depth });
}

for (const engine of [chromium, webkit]) {
  test(engine.name() + " — house to activities and back", { timeout: 60000 }, async () => {
    const browser = await engine.launch(engine === chromium && process.env.CHROME_CHANNEL
      ? { channel: process.env.CHROME_CHANNEL } : {});
    try {
      const page = await browser.newPage({ viewport: { width: 1728, height: 1053 } });
      await page.goto(demo.href);
      const grid = page.locator("#activities .activity-grid");
      const cards = grid.locator("article");
      const orbit = page.locator(".house-orbit");
      await orbit.waitFor();
      await page.locator(".house-layers").waitFor();
      await orbit.press("ArrowLeft");
      await orbit.press("ArrowLeft");
      const startX = await page.locator(".room-pin[data-anchor=archive]").evaluate(async pin => {
        await new Promise(resolve => requestAnimationFrame(resolve));
        return pin.style.left;
      });
      const early = await enterRow(grid, 0, .15);
      assert(early[0] > 0 && early[0] < .5);
      assert.deepEqual(early.slice(1), [0, 0]);
      const mid = await enterRow(grid, 0, .32);
      assert(mid[0] > .9 && mid[1] > 0 && mid[1] < .5 && mid[2] === 0);
      const late = await enterRow(grid, 0, .46);
      assert(late[0] === 1 && late[1] > .9 && late[2] > 0 && late[2] < .5);
      assert.deepEqual(await enterRow(grid, 0, .70), [1, 1, 1]);
      await grid.locator("img").evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
      const boxes = await grid.evaluate(el => {
        const frame = el.closest("section").getBoundingClientRect();
        return [...el.querySelectorAll("img")].map(img => {
          const r = img.getBoundingClientRect();
          return [r.x, r.top - frame.top, r.width, r.height].map(Math.round);
        });
      });
      assert.deepEqual(boxes, [[1149, 394, 539, 429], [596, 467, 533, 356], [44, 344, 532, 479]]);
      assert.deepEqual(await enterRow(grid, 0, .32), mid);
      await page.locator("#house").evaluate(el => el.scrollIntoView({ behavior: "instant" }));
      const archive = page.locator(".room-pin[data-anchor=archive]");
      await archive.click();
      const information = page.locator("#information[open]");
      assert.equal(await information.locator("h2").textContent(), "תצלום הבית ההיסטורי");
      assert.equal(await archive.evaluate(el => el.style.left), startX);
      await page.keyboard.press("Escape");
      await information.waitFor({ state: "hidden" });

      await page.setViewportSize({ width: 390, height: 844 });
      await enterRow(grid, 0, .70);
      for (let i = 0; i < 3; i++) {
        const values = await enterRow(grid, i, .21);
        assert(values[i] > .35 && values[i] < .7);
        assert(values.slice(0, i).every(p => p === 1));
        assert(values.slice(i + 1).every(p => p === 0));
      }
      await enterRow(grid, 0, .15);
      await cards.last().getByRole("link").focus();
      assert.equal(await cards.last().evaluate(el => +getComputedStyle(el).opacity), 1);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await enterRow(grid, 0, .15);
      assert.deepEqual(await cards.evaluateAll(all => all.map(el => +getComputedStyle(el).opacity)), [1, 1, 1]);
      assert.equal(await grid.locator("[data-awaiting-entry]").count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      await page.close();
    } finally {
      await browser.close();
    }
  });
}
