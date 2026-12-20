import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const demo = process.env.MUSEUM_SEQUENCE_URL || "http://127.0.0.1:8775/";
const url = new URL(demo);
url.hash = "portrait";

async function position(page, progress, duringHandoff = false) {
  await page.locator(".map-journey").evaluate((map, { progress, duringHandoff }) => {
    const h = map.querySelector(".journey-stage").offsetHeight;
    const lead = h * Number(map.style.getPropertyValue("--handoff-screens"));
    const travel = map.offsetHeight - h - lead;
    const offset = duringHandoff ? progress * h : lead + progress * travel;
    scrollTo({ top: Math.round(scrollY + map.getBoundingClientRect().top + offset), behavior: "instant" });
  }, { progress, duringHandoff });
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function handoff(page) {
  return page.locator(".journey-stage").evaluate(stage => {
    const portrait = document.querySelector(".portrait");
    const desk = stage.parentElement.querySelector(".desk");
    const copy = desk.querySelector(".desk-copy");
    const picture = stage.querySelector(".journey-picture");
    const portraitStyle = getComputedStyle(portrait.parentElement);
    const scale = Number(portraitStyle.getPropertyValue("--portrait-scale"));
    const crop = parseFloat(portraitStyle.getPropertyValue("--portrait-crop-x"));
    const textBox = copy.getBoundingClientRect();
    const heading = copy.querySelector("h2");
    const headingRange = document.createRange();
    headingRange.selectNodeContents(heading);
    const headingText = headingRange.getBoundingClientRect();
    const link = copy.querySelector("a");
    const svg = portrait.querySelector(".archive-lines");
    const line = svg.querySelector("path");
    const end = line.getPointAtLength(line.getTotalLength()).matrixTransform(svg.getScreenCTM());
    const photo = portrait.querySelector(".archive-link-point").getBoundingClientRect();
    return {
      portraitWidth: (portrait.offsetWidth - crop * 2) * scale,
      portraitBottom: portrait.getBoundingClientRect().bottom,
      deskWidth: picture.clientWidth,
      deskTop: picture.getBoundingClientRect().top,
      stageTop: stage.getBoundingClientRect().top,
      textTop: textBox.top,
      textBottom: textBox.bottom,
      textX: textBox.x + textBox.width / 2,
      headingX: headingText.x + headingText.width / 2,
      copyOpacity: +getComputedStyle(heading).opacity,
      bodyOpacity: +getComputedStyle(copy.querySelector("p")).opacity,
      linkOpacity: +getComputedStyle(link).opacity,
      linkGap: link.getBoundingClientRect().top - copy.querySelector("p").getBoundingClientRect().bottom,
      linkReachable: !desk.inert && Boolean(link.href),
      lineGap: Math.hypot(end.x - photo.left - photo.width / 2, end.y - photo.top - photo.height / 2),
    };
  });
}

async function filmTime(page, expected) {
  await page.waitForFunction(t => {
    const film = document.querySelector(".journey-take.ready");
    return film?.paused && !film.seeking && Math.abs(film.currentTime - t) < .06;
  }, expected);
  return page.locator(".journey-take").evaluate(el => el.currentTime);
}

async function waitForRetreat(page, frame) {
  const position = (frame - 200) / 31;
  const retreat = position * position * (3 - 2 * position);
  await page.waitForFunction(expected => {
    const picture = document.querySelector(".journey-picture");
    return Math.abs(Number(picture.style.getPropertyValue("--street-retreat")) - expected) < .01;
  }, retreat);
}

for (const engine of [chromium, webkit]) {
  test(engine.name() + " — portrait to ink, moving street, comparison gallery and back", { timeout: 60000 }, async () => {
    const browser = await engine.launch(engine === chromium && process.env.CHROME_CHANNEL
      ? { channel: process.env.CHROME_CHANNEL } : {});
    try {
      for (const viewport of [{ width: 1292, height: 955 }, { width: 390, height: 844 }]) {
        const page = await browser.newPage({ viewport });
        const errors = [];
        page.on("pageerror", err => errors.push(err.message));
        await page.goto(url.href);
        const stage = page.locator(".journey-stage");
        await stage.waitFor({ state: "attached" });
        await page.waitForFunction(() => scrollY > innerHeight && +getComputedStyle(document.querySelector(".archives")).opacity > .98);
        await page.waitForFunction(() => [...document.querySelectorAll(".journey-landscape img")].every(img => img.naturalWidth));
        await page.waitForFunction(() => document.querySelector(".archive-lines path")?.getAttribute("d"));
        const start = await handoff(page);
        assert.equal(start.copyOpacity, 0);
        assert(start.deskTop >= viewport.height);

        await position(page, .58, true);
        const departing = await handoff(page);
        assert(departing.portraitWidth < viewport.width * .85);
        if (viewport.width > 700) assert(Math.abs(departing.portraitWidth - departing.deskWidth) < 2);
        assert(departing.lineGap < 3);

        await position(page, 1, true);
        const reveal = await handoff(page);
        assert(reveal.copyOpacity > reveal.bodyOpacity && reveal.bodyOpacity > reveal.linkOpacity);

        await position(page, 1.23, true);
        const reading = await handoff(page);
        await position(page, 1.38, true);
        const held = await handoff(page);
        assert.equal(reading.copyOpacity, 1);
        assert.equal(held.copyOpacity, 1);
        assert(reading.linkReachable && reading.linkGap >= 15);
        assert.equal(reading.linkOpacity, 1);
        assert(Math.abs(reading.textX - viewport.width / 2) < 1);
        assert(Math.abs(reading.headingX - viewport.width / 2) < 1);
        assert(reading.portraitBottom + viewport.height * .08 < reading.textTop);
        assert(reading.textBottom + viewport.height * .08 < reading.deskTop && reading.deskTop < viewport.height);
        const scrollDistance = reading.textTop - held.textTop;
        assert(Math.abs(scrollDistance - viewport.height * .15) < 2);
        assert(Math.abs(reading.stageTop - held.stageTop - scrollDistance) < 1);
        assert(held.deskTop < reading.deskTop && held.deskWidth > reading.deskWidth);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);

        const landing = await stage.evaluate(el => Number(el.parentElement.style.getPropertyValue("--handoff-screens")));
        await position(page, landing - .22, true);
        await filmTime(page, 5 / 24);
        const expanding = await handoff(page);
        assert(expanding.deskWidth > held.deskWidth && expanding.deskWidth < viewport.width);
        assert(expanding.stageTop > 0 && expanding.deskTop > 0);
        // One pixel beyond the sticky edge, the card must already fill the viewport.
        await position(page, landing + 1 / viewport.height, true);
        await filmTime(page, 7 / 24);
        const landed = await handoff(page);
        assert.equal(landed.stageTop, 0);
        assert.equal(landed.deskTop, 0);
        assert.equal(landed.deskWidth, viewport.width);
        await position(page, .20);
        await filmTime(page, 19 / 24);
        const settled = await handoff(page);
        assert.equal(settled.deskWidth, viewport.width);
        assert.equal(settled.deskTop, 0);
        assert(settled.textBottom < 0);
        const stops = [.458, .664, .77];
        const expected = [95, 140, 164].map(frame => frame / 24);
        const times = [];
        for (const [index, stop] of stops.entries()) {
          await position(page, stop);
          times.push(await filmTime(page, expected[index]));
          assert.equal(await stage.locator(".map-frame:not([inert]) .map-pin").count(), 0);
        }
        await position(page, .844);
        await filmTime(page, 183 / 24);
        await stage.locator(".map-end:not([inert])").waitFor();
        const finalPins = stage.locator(".map-end .map-pin");
        assert.equal(await finalPins.count(), 3);
        const film = stage.locator("video");
        const picture = stage.locator(".journey-picture");
        assert.equal(await picture.evaluate(el => el.clientWidth), viewport.width);
        const citrus = finalPins.nth(1);
        await citrus.click();
        await page.locator("#information[open] .fact-illustration img").waitFor();
        await page.keyboard.press("Escape");
        await page.locator("#information[open]").waitFor({ state: "hidden" });
        await position(page, 1.041);
        const finalTime = await filmTime(page, 231 / 24);
        await waitForRetreat(page, 231);
        const hitAreas = await finalPins.evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON()));
        for (const [index, a] of hitAreas.entries()) {
          assert(hitAreas.slice(0, index).every(b =>
            a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
        }
        const titles = ["הגינה קדמה לבית", "קלמנטינות תמורת ירקות", "כשהכרכרה שקעה בחול"];
        for (const [index, pin] of (await finalPins.all()).entries()) {
          const offset = await page.evaluate(() => scrollY);
          if (index === 1) { await pin.focus(); await page.keyboard.press("Enter"); }
          else await pin.click();
          const dialog = page.locator("#information[open]");
          await dialog.waitFor();
          assert.equal(await dialog.locator("h2").textContent(), titles[index]);
          assert.equal(await dialog.locator("figcaption").textContent(), "איור בהשראת העדות · AI");
          await dialog.locator("img").evaluate(img => img.decode());
          if (index === 1) await dialog.locator(".close").click();
          else await page.keyboard.press("Escape");
          await dialog.waitFor({ state: "hidden" });
          await pin.and(page.locator(":focus")).waitFor({ state: "attached" });
          assert.equal(await page.evaluate(() => scrollY), offset);
          assert.equal(await stage.locator("video").evaluate(el => el.currentTime), finalTime);
        }
        await position(page, .925);
        await filmTime(page, 206 / 24);
        await waitForRetreat(page, 206);
        assert.equal(await stage.locator(".map-end:not([inert]) .map-pin").count(), 3);
        const widthDuringExit = await picture.evaluate(el => el.clientWidth);
        await position(page, .96);
        await filmTime(page, 213 / 24);
        await waitForRetreat(page, 213);
        assert(await picture.evaluate((el, earlier) => el.clientWidth < earlier, widthDuringExit));
        await position(page, 1.041);
        await filmTime(page, 231 / 24);
        await waitForRetreat(page, 231);
        const gallery = page.locator("#then-now");
        const galleryBox = await gallery.boundingBox();
        const streetBox = await picture.boundingBox();
        assert(galleryBox.y < viewport.height && galleryBox.y > streetBox.y + streetBox.height);
        assert(galleryBox.y - streetBox.y - streetBox.height < viewport.height * .12);
        assert(await picture.evaluate(el => parseFloat(getComputedStyle(el).borderTopLeftRadius) >= 13));
        const streetPath = await film.evaluate(el => new URL(el.currentSrc).pathname);
        const compact = streetPath.includes("/films/compact/");
        if (viewport.width <= 960 && streetPath.startsWith("/static/")) assert(compact);
        assert.equal(await film.evaluate(el => el.videoWidth), compact ? 1024 : 1600);
        assert.match(streetPath, /^\/(?:static\/)?(?:map-street|museum\/films\/compact)\/street-journey\.mp4$/);
        assert.equal(await film.evaluate(el => Math.round(el.duration * 24)), 232);
        // Check the carrier and the distant walkers in actual screen coordinates.
        assert(await film.evaluate(el => {
          const box = el.getBoundingClientRect();
          return box.left + .22 * box.width > 0 && box.left + .90 * box.width < innerWidth &&
            Math.abs(el.clientWidth / el.clientHeight - 16 / 9) < .008;
        }));
        await gallery.scrollIntoViewIfNeeded();
        for (let index = 0; index < 3; index++) {
          if (index) await gallery.getByRole("button", { name: "למקום הבא" }).click();
          const front = gallery.locator('.pair[data-slot="front"]');
          const range = front.getByRole("slider");
          assert.equal(await front.evaluate(el => [...el.parentElement.children].indexOf(el)), index);
          await page.mouse.move(1, 1);
          await range.press("Home");
          await range.press("ArrowRight");
          assert.equal(await range.inputValue(), "1");
        }
        await position(page, .925);
        await filmTime(page, 206 / 24);
        await waitForRetreat(page, 206);
        assert.equal(await picture.evaluate(el => el.clientWidth), widthDuringExit);
        for (const index of [1, 0]) {
          await position(page, stops[index]);
          assert.equal(await filmTime(page, expected[index]), times[index]);
        }
        await position(page, 1.23, true);
        const returning = await handoff(page);
        assert.equal(returning.copyOpacity, reading.copyOpacity);
        assert.equal(returning.textTop, reading.textTop);
        assert(Math.abs(returning.deskTop - reading.deskTop) < 1);
        await page.evaluate(() => document.getElementById("portrait").scrollIntoView({ behavior: "instant" }));
        await page.waitForFunction(() => getComputedStyle(document.querySelector(".desk h2")).opacity === "0"
          && !document.querySelector(".portrait").inert);
        assert.equal(await page.locator(".portrait").evaluate(el => el.inert), false);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);

        await page.goto(new URL("#city", url).href);
        await page.waitForFunction(() => {
          const link = document.querySelector(".desk-copy .btn");
          const bounds = link.getBoundingClientRect();
          return +getComputedStyle(link).opacity > .98 && bounds.top > 0 && bounds.bottom < innerHeight;
        });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await stage.waitFor({ state: "detached" });
        assert.equal(await page.locator(".journey-take").count(), 0);
        assert.equal(await page.locator("#city .map-frame").count(), 3);
        await page.locator(".map-end .map-pin").nth(1).click();
        await page.locator("#information[open]").waitFor();
        await page.keyboard.press("Escape");
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await stage.waitFor({ state: "attached" });
        assert.equal(await stage.locator(".pin-label").count(), 3);
        assert.deepEqual(errors, []);
        await page.close();
      }
      for (const [hash, arrivalFrame] of [["#junction", 83], ["#street", 183]]) {
        const direct = await browser.newPage();
        await direct.goto(new URL(hash, url).href);
        await filmTime(direct, arrivalFrame / 24);
        await direct.close();
      }
      const fallback = await browser.newPage();
      await fallback.route("**/street-journey.mp4", route => route.abort());
      await fallback.goto(new URL("#city", url).href);
      await fallback.locator("#city.map-story .map-end .map-pin").first().click();
      await fallback.locator("#information[open]").waitFor();
      assert.equal(await fallback.locator(".journey-take").count(), 0);
      await fallback.close();
    } finally { await browser.close(); }
  });
}
