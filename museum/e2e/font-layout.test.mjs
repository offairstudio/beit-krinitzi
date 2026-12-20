import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const origin = process.env.MUSEUM_SEQUENCE_URL || "http://127.0.0.1:8775/";
const portrait = new URL("?still=1#portrait", origin);

for (const engine of [chromium, webkit]) {
  test(engine.name() + " — portrait heading with and without webfonts", async () => {
    const browser = await engine.launch();
    try {
      for (const width of [1545, 320]) {
        for (const blocked of [false, true]) {
          const page = await browser.newPage({
            viewport: { width, height: 905 },
            reducedMotion: "reduce",
          });
          // Exercise the public font stack even when the local licensed CSS is configured.
          await page.route(/\/fonts\/(display|barlev-share)\.css$/, route => route.abort());
          if (blocked) await page.route("**/fonts/*.{woff2,ttf}", route => route.abort());
          await page.goto(portrait.href);
          await page.evaluate(() => document.fonts.ready);
          const layout = await page.locator(".portrait-lockup").evaluate(heading => {
            const bounds = heading.getBoundingClientRect();
            const words = [...heading.querySelectorAll(".portrait-line > span")]
              .map(word => word.getBoundingClientRect());
            const overlap = words.some((a, index) => words.slice(index + 1).some(b =>
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
              && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
            ));
            const outside = words.some(word =>
              word.left < bounds.left - 1 || word.right > bounds.right + 1
            );
            const fonts = [...document.fonts].filter(font =>
              font.family.includes("Shomrey Mishkal Display") && font.status === "loaded"
            );
            return { wordCount: words.length, overlap, outside, fontCount: fonts.length };
          });
          assert.deepEqual(layout, {
            wordCount: 6, overlap: false, outside: false, fontCount: blocked ? 0 : 2,
          });
          await page.close();
        }
      }
    } finally {
      await browser.close();
    }
  });
}
