import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const demo = new URL("#then-now", process.env.MUSEUM_SEQUENCE_URL || "http://127.0.0.1:8775/");

async function enter(house, fraction) {
  return house.evaluate(async (el, p) => {
    const bounds = el.getBoundingClientRect();
    scrollBy({ top: bounds.top - innerHeight + p * Math.min(innerHeight, bounds.height), behavior: "instant" });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return Number(getComputedStyle(el).getPropertyValue("--house-surface"));
  }, fraction);
}

for (const engine of [chromium, webkit]) {
  test(engine.name() + " — gallery, architectural drawing and three discoverable items", { timeout: 90000 }, async () => {
    const browser = await engine.launch(engine === chromium && process.env.CHROME_CHANNEL
      ? { channel: process.env.CHROME_CHANNEL } : {});
    try {
      for (const viewport of [{ width: 1185, height: 955 }, { width: 390, height: 844 }]) {
        const page = await browser.newPage({ viewport });
        const errors = [];
        page.on("pageerror", err => errors.push(err.message));
        await page.goto(demo.href);
        const house = page.locator("#house");
        const orbit = house.locator(".house-orbit");
        await page.locator(".house-entering").waitFor({ state: "attached" });
        await page.locator(".pair-controls [data-step='1']").click();
        assert.equal(await enter(house, .45), 0);
        const mid = await enter(house, .72);
        assert(mid > .25 && mid < .75);
        assert.equal(await enter(house, 1), 1);
        await orbit.waitFor();
        await house.locator(".house-layers").waitFor();
        assert.equal(await orbit.getAttribute("data-render-mode"), "textured");
        assert.deepEqual(await house.locator(".room-pin:visible").evaluateAll(p => p.map(b => b.dataset.anchor)), ["archive", "interior"]);

        // Drag to the left wing; walk around to both other rooms with the keyboard.
        const box = await orbit.boundingBox();
        const x = box.x + box.width * .67, y = box.y + box.height * .24;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x - 110, y, { steps: 7 });
        await page.mouse.up();
        for (const [anchor, steps] of [["entry", 0], ["dining", 10], ["salon", 6]]) {
          for (let i = 0; i < steps; i++) await orbit.press("ArrowRight");
          const pin = house.locator('[data-anchor="' + anchor + '"]');
          await pin.click();
          const dialog = page.getByRole("dialog");
          assert.equal(await dialog.locator("h2").innerText(), await pin.getAttribute("aria-label"));
          assert((await dialog.locator("p").innerText()).length > 10);
          await dialog.locator("img").evaluate(img => img.decode());
          await page.keyboard.press("Escape");
          assert(await pin.evaluate(el => document.activeElement === el));
        }
        await orbit.press("Home");
        await house.locator("[data-anchor='archive']").click();
        await house.locator("#house-archive-photo").waitFor();
        for (let i = 0; i < 5; i++) await orbit.press("ArrowRight");
        await house.locator("#house-archive-photo").waitFor({ state: "hidden" });
        assert(Math.abs(await enter(house, .72) - mid) < .02);
        assert.equal(await enter(house, .45), 0);
        assert.equal(await page.locator(".pair[data-slot='front'] h3").innerText(), "אצטדיון רמת גן");
        assert.deepEqual(errors, []);
        await page.close();
      }

      const reduced = await browser.newPage({ reducedMotion: "reduce" });
      await reduced.route("**/house-model/house.gltf", route => route.abort());
      await reduced.goto(new URL("#house", demo).href);
      await reduced.locator(".house-orbit[data-render-mode='outline']").waitFor();
      assert.equal(await reduced.locator(".house-entering").count(), 0);
      await reduced.locator(".house-orbit").press("ArrowLeft");
      for (let i = 0; i < 4; i++) await reduced.keyboard.press("ArrowLeft");
      await reduced.locator(".room-pin[data-anchor='entry']").click();
      await reduced.getByRole("dialog").waitFor();
      await reduced.close();
    } finally {
      await browser.close();
    }
  });
}
