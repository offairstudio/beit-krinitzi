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
  test(engine.name() + " — house cutaway and six discoverable items", { timeout: 90000 }, async () => {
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
        await page.locator("#then-now .pair-controls [data-step='1']").click();
        assert.equal(await enter(house, .45), 0);
        const mid = await enter(house, .72);
        assert(mid > .25 && mid < .75);
        assert.equal(await enter(house, 1), 1);
        await orbit.waitFor();
        await house.locator(".house-layers").waitFor();
        assert.equal(await orbit.getAttribute("data-render-mode"), "textured");
        const pins = house.locator(".room-pin:visible");
        assert.deepEqual(await pins.evaluateAll(p => p.map(b => b.dataset.anchor)),
          ["archive", "interior", "entry", "dining", "salon", "sewing"]);
        const centres = await pins.evaluateAll(buttons => buttons.map(button => {
          const box = button.getBoundingClientRect();
          return [box.x + box.width / 2, box.y + box.height / 2];
        }));
        for (const [i, [x, y]] of centres.entries()) {
          assert(centres.slice(0, i).every(([ox, oy]) => Math.hypot(x - ox, y - oy) >= 42));
        }
        const frontPin = house.locator('[data-anchor="archive"]');
        await orbit.hover({position:{x:12, y:12}});
        const hoveredX = parseFloat(await frontPin.evaluate(el => el.style.left));
        await page.waitForFunction((x) => {
          const pin = document.querySelector("#house [data-anchor='archive']");
          return Math.abs(parseFloat(pin.style.left) - x) > .3;
        }, hoveredX, {timeout:4000});

        const box = await orbit.boundingBox();
        const x = box.x + box.width * .67, y = box.y + box.height * .24;
        const beforeDrag = await frontPin.evaluate(el => el.style.left);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x - 110, y, { steps: 7 });
        await page.mouse.up();
        assert.notEqual(await frontPin.evaluate(el => el.style.left), beforeDrag);
        await orbit.press("Home");
        for (const pin of await pins.all()) {
          const target = await pin.boundingBox();
          await page.mouse.click(target.x + target.width / 2, target.y + target.height / 2);
          const dialog = page.getByRole("dialog");
          assert.equal(await dialog.locator("h2").innerText(), await pin.getAttribute("aria-label"));
          assert((await dialog.locator("p").innerText()).length > 10);
          await dialog.locator("img").evaluate(img => img.decode());
          await page.keyboard.press("Escape");
          await pin.and(page.locator(":focus")).waitFor({ state: "attached" });
        }
        assert(Math.abs(await enter(house, .72) - mid) < .02);
        assert.equal(await enter(house, .45), 0);
        assert.equal(await page.locator(".pair[data-slot='front'] h3").innerText(), "אצטדיון רמת גן");
        assert.deepEqual(errors, []);
        await page.close();
      }

      const reduced = await browser.newPage({ reducedMotion: "reduce" });
      await reduced.route("**/house-model/house-rear-roof.packed.bin", route => route.abort());
      await reduced.route("**/house-model/house-rear-roof.gltf", route => route.abort());
      await reduced.goto(new URL("#house", demo).href);
      await reduced.locator(".house-orbit[data-render-mode='outline']").waitFor();
      assert.equal(await reduced.locator(".house-entering").count(), 0);
      await reduced.locator(".room-pin[data-anchor='entry']").click();
      await reduced.getByRole("dialog").waitFor();
      await reduced.close();
    } finally {
      await browser.close();
    }
  });
}
