import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

const origin = process.env.MUSEUM_TEST_URL || "http://127.0.0.1:8766";

for (const engine of [chromium, webkit]) {
  test(engine.name() + " — city gallery rotation and direct links", {timeout:45000}, async () => {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage({viewport:{width:1753, height:955}});
      const gallery = page.locator("#then-now");
      const activeTitle = gallery.locator('.pair[data-slot="front"] h3');
      const pause = gallery.getByRole("button", {name:"השהיית מעבר אוטומטי"});
      const play = gallery.getByRole("button", {name:"הפעלת מעבר אוטומטי"});
      await page.goto(new URL("/#then-now", origin).href);
      await pause.waitFor();
      await gallery.locator('.pair[data-slot="front"] .compare-stage').waitFor();
      await activeTitle.waitFor();
      assert.equal(await activeTitle.textContent(), "מפעל עלית");
      await page.waitForFunction(() => {
        const { top, bottom } = document.querySelector("#then-now .pair[data-slot='front'] .compare-stage").getBoundingClientRect();
        return top >= 80 && bottom <= innerHeight + 1;
      });
      await page.clock.install();
      await page.clock.fastForward(5100);
      await activeTitle.filter({hasText:"אצטדיון רמת גן"}).waitFor({timeout:7000});
      await gallery.locator('[data-step="1"]').click();
      assert.equal(await activeTitle.textContent(), "גימנסיה אהל שם");
      await play.waitFor();
      await page.clock.fastForward(6000);
      assert.equal(await activeTitle.textContent(), "גימנסיה אהל שם");
      await play.click();
      await page.clock.fastForward(5100);
      await activeTitle.filter({hasText:"קולנוע אורדע"}).waitFor({timeout:7000});

      const bookmark = new URL("/#then-now", origin);
      bookmark.searchParams.set("place", "בית הכנסת הגדול");
      await page.goto(bookmark.href);
      await play.waitFor();
      await page.clock.fastForward(6000);
      assert.equal(await activeTitle.textContent(), "בית הכנסת הגדול");
      await page.locator("#house").scrollIntoViewIfNeeded();
      await page.locator(".house-orbit").waitFor();
      assert.equal(await page.locator(".house-hint").count(), 0);
      await page.emulateMedia({reducedMotion:"reduce"});
      await page.goto(new URL("/#then-now", origin).href);
      await page.locator('[data-step="1"]').waitFor();
      await page.clock.fastForward(6000);
      assert.equal(await activeTitle.textContent(), "מפעל עלית");
      assert.equal(await pause.isVisible(), false);
    } finally {
      await browser.close();
    }
  });

  test(engine.name() + " — homepage interactions and film handoff", {timeout:90000}, async () => {
    const browser = await engine.launch(engine === chromium && process.env.CHROME_CHANNEL
      ? {channel:process.env.CHROME_CHANNEL} : {});
    try {
      const errors = [];
      const page = await browser.newPage({viewport:{width:390, height:844}, reducedMotion:"reduce"});
      page.on("pageerror", error => errors.push(error.message));
      page.on("response", response => {
        if (response.status() >= 400 && response.url().startsWith(origin)) errors.push(response.url());
      });
      await page.goto(origin);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      assert.equal(await page.locator(".hero video").getAttribute("src"), null);
      const mainNav = page.getByRole("navigation", {name:"ניווט ראשי"});
      assert.deepEqual(await mainNav.locator(".nav-links a, .primary").evaluateAll(
        links => links.map(link => link.getAttribute("href"))
      ), ["/the-house/", "/city/", "/events/", "/visit/"]);
      await page.locator(".menu-toggle").click();
      await mainNav.getByRole("link", {name:"סיפורה של רמת גן"}).click();
      await page.waitForURL(new URL("/city/", origin).href);
      await page.goto(new URL("/#city", origin).href);
      assert.equal(await page.locator(".desk button").count(), 0);
      const gardenPin = page.locator(".map-1 .map-pin");
      await gardenPin.click();
      assert(await page.locator("#information").isVisible());
      await page.keyboard.press("Escape");
      await gardenPin.and(page.locator(":focus")).waitFor({ state: "attached" });
      await page.mouse.move(1, 1);
      const active = page.locator('.pair[data-slot="front"]');
      const range = active.locator("input");
      await range.focus();
      await page.keyboard.press("End");
      assert.equal(await range.inputValue(), "100");
      assert.equal(await page.locator('[data-step="-1"]').getAttribute("aria-disabled"), "true");
      const upcoming = await page.locator('.pair[data-slot="next"] .before').getAttribute("src");
      await page.locator("[data-step='1']").click();
      assert.equal(await active.locator(".before").getAttribute("src"), upcoming);
      assert.equal(await active.locator("h3").innerText(), "אצטדיון רמת גן");
      assert.equal(await active.locator("input").count(), 1);
      assert.match(await active.locator(".compare-years").innerText(), /שחזור עכשווי · AI/);
      assert.match(await active.locator(".pair-credit").innerText(), /Ynhockey/);
      await page.locator("[data-step='1']").click();
      assert.equal(await active.locator("h3").innerText(), "גימנסיה אהל שם");
      assert.match(await active.locator(".compare-years").innerText(), /שחזור עכשווי · AI/);
      assert.match(await active.locator(".pair-credit").innerText(), /Chenspec/);
      const citySites = ["קולנוע אורדע", "אוניברסיטת בר־אילן", "בית הכנסת הגדול", "בית עיריית רמת גן", "גן אברהם"];
      const reconstructed = new Set(["קולנוע אורדע", "בית הכנסת הגדול", "בית עיריית רמת גן"]);
      for (const title of citySites) {
        await page.locator("[data-step='1']").click();
        assert.equal(await active.locator("h3").innerText(), title);
        assert.equal(await active.locator("input, .handle").count(), reconstructed.has(title) ? 2 : 0);
        assert.equal(await active.locator(".compare-years span").count(), reconstructed.has(title) ? 2 : 1);
        assert.match(await active.locator(".before").getAttribute("srcset"), /fill-840x586-c100/);
      }
      assert.equal(await page.locator("[data-step='1']").getAttribute("aria-disabled"), "true");
      for (let i = 0; i < citySites.length + 2; i++) await page.locator("[data-step='-1']").click();
      assert.equal(await range.inputValue(), "100");
      await page.locator(".house").scrollIntoViewIfNeeded();
      const canvas = page.locator(".house-orbit");
      await canvas.waitFor();
      assert.equal(await page.locator("[data-rotate]").count(), 0);
      assert.equal(await page.locator(".house-inset:visible").count(), 0);
      const archivePin = page.locator(".room-pin[data-anchor='archive']");
      const archiveCard = page.locator("#house-archive-photo");
      await archivePin.click();
      assert(await archiveCard.locator("img").isVisible());
      assert.equal(await archivePin.getAttribute("aria-expanded"), "true");
      await archiveCard.locator(".house-photo-close").click();
      assert.equal(await page.locator(".house-inset:visible").count(), 0);
      assert(await archivePin.evaluate(el => document.activeElement === el));
      const startingX = await archivePin.evaluate(el => el.style.left);
      await canvas.press("ArrowRight");
      await page.waitForFunction(x => document.querySelector(".room-pin[data-anchor='archive']").style.left !== x, startingX);
      await canvas.press("Home");
      await page.waitForFunction(x => document.querySelector(".room-pin[data-anchor='archive']").style.left === x, startingX);
      await page.locator(".room-pin[data-anchor='interior']").click();
      assert(await page.locator("#house-room-photo [data-house-photo='interior'] img").isVisible());
      await page.keyboard.press("Escape");
      assert.equal(await page.locator(".house-inset:visible").count(), 0);
      await page.locator("[data-open='room-list']").click();
      await page.locator("#information button.room-item").first().click();
      assert(await page.locator("#information[open] img").isVisible());
      await page.keyboard.press("Escape");

      const mayor = page.locator(".person").last();
      await mayor.click();
      assert.equal(await mayor.getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator(".person-label b").textContent(), await mayor.getAttribute("data-name"));
      await page.keyboard.press("Escape");
      assert.equal(await mayor.getAttribute("aria-pressed"), "false");
      await page.locator("[data-open='leaders']").click();
      assert.equal(await page.locator("#information[open] li").count(), 7);
      await page.keyboard.press("Escape");
      await page.locator(".next-chapter").click();
      await page.waitForURL("**/the-house/");
      await page.setViewportSize({width:1728,height:1053});
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.goto(origin);
      await page.locator(".opening-sequence").waitFor();
      assert.equal(await page.locator(".hero video").getAttribute("preload"), "metadata");
      assert.equal(await page.locator(".hero video").evaluate(video => getComputedStyle(video).opacity), "0");
      assert.equal(await page.getByRole("button", {name:"השהיית תנועה"}).count(), 0);
      const banner = page.locator(".feature");
      const bannerSize = await banner.boundingBox();
      assert.equal(bannerSize.width, 257);
      assert.equal(bannerSize.height, 321);
      await banner.locator("strong").evaluate(element => element.textContent = "כותרת ארוכה לבדיקת כרטיס הקידום ".repeat(14));
      assert.equal((await banner.boundingBox()).height, bannerSize.height);

      const layoutSizes = () => page.evaluate(() => {
        const width = (selector) => document.querySelector(selector).offsetWidth;
        return {
          heroTitle: width(".hero-right"),
          crest: width(".city-crest"),
          portraitCopy: width(".portrait-copy"),
          gallery: width(".comparison"),
          comparison: width(".pair[data-slot='front'] .compare-stage"),
          prints: [...document.querySelectorAll(".archive")].map(img => [img.offsetWidth, img.offsetHeight]),
        };
      });
      const desktop = await layoutSizes();
      await page.setViewportSize({width:2560, height:1053});
      assert.deepEqual(await layoutSizes(), desktop);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 2560);
      const wideImage = await page.locator(".hero-image").boundingBox();
      assert(wideImage.width > desktop.gallery);
      const [wideMast, wideFoot, wideBanner, wideTitle, wideCaption] = await Promise.all([
        page.locator(".mast").boundingBox(),
        page.locator(".hero-foot").boundingBox(),
        banner.boundingBox(),
        page.locator(".hero-right").boundingBox(),
        page.locator(".hero-caption strong").boundingBox(),
      ]);
      assert(Math.abs(wideMast.x + wideMast.width - 2520) < 1);
      assert(Math.abs(wideFoot.x + wideFoot.width - 2520) < 1);
      assert(Math.abs(wideFoot.x - wideBanner.x - wideBanner.width - 20) < 1);
      assert(Math.abs(wideBanner.x - 40) < 1);
      assert(wideTitle.x + wideTitle.width < wideFoot.x + wideFoot.width);
      assert(wideCaption.width <= 512);
      const footerAlignment = await page.locator(".hero-foot").evaluate(el => {
        const box = selector => el.querySelector(selector).getBoundingClientRect();
        return [
          box(".scroll-btn").left - box(".credits > :last-child").left,
          box(".hero-caption strong").right - box(".credits > :first-child").right,
        ];
      });
      assert(footerAlignment.every(difference => Math.abs(difference) < 1));
      await page.setViewportSize({width:1920, height:760});
      assert((await layoutSizes()).heroTitle < desktop.heroTitle);

      for (const viewport of [{width:1185,height:955}, {width:390,height:844}]) {
        await page.setViewportSize(viewport);
        await page.evaluate(() => scrollTo({top:0, behavior:"instant"}));
        await page.waitForFunction(() => document.querySelector(".portrait").inert);
        const frame = await page.locator(".hero-image").boundingBox();
        assert(frame.x >= 8);
        assert.equal(frame.y, frame.x);
        assert.equal(Math.round(frame.width + frame.x * 2), viewport.width);
        assert.equal(Math.round(frame.height + frame.y * 2), viewport.height);
        const mast = page.locator(".mast");
        const mastStart = await mast.boundingBox();
        const foot = page.locator(".hero-foot");
        const footStart = await foot.boundingBox();
        const bannerStart = await banner.boundingBox();
        const year = await page.locator(".year.first").boundingBox();
        const rightTitle = await page.locator(".hero-right").boundingBox();
        const yearGap = rightTitle.y - year.y - year.height;
        assert(yearGap >= 4 && yearGap <= 11);
        await page.evaluate(() => {
          const opening = document.querySelector(".opening-sequence");
          scrollTo({top:(opening.offsetHeight - innerHeight) * .065, behavior:"instant"});
        });
        await page.waitForFunction(() => {
          const frame = document.querySelector(".hero-image").getBoundingClientRect();
          const film = document.querySelector(".hero video");
          return frame.x > 0 && frame.x < 6 && film.currentTime > 0.7
            && getComputedStyle(film).opacity > 0.8 && !film.seeking;
        });
        assert((await banner.boundingBox()).x < bannerStart.x - 28);
        assert((await foot.boundingBox()).y > footStart.y + 24);
        assert.equal((await mast.boundingBox()).y, mastStart.y);
        await page.evaluate(() => {
          const opening = document.querySelector(".opening-sequence");
          scrollTo({top:(opening.offsetHeight - innerHeight) * .13, behavior:"instant"});
        });
        await page.waitForFunction(() => {
          const title = getComputedStyle(document.querySelector(".hero-lockup"));
          return parseFloat(title.filter.slice(5)) > 3 && Number(title.opacity) < 0.5;
        });
        await page.evaluate(() => {
          const opening = document.querySelector(".opening-sequence");
          scrollTo({top:(opening.offsetHeight - innerHeight) * .607, behavior:"instant"});
        });
        await page.waitForFunction(() => {
          const hero = document.querySelector(".hero");
          if (!hero.dataset.rise) return getComputedStyle(document.querySelector(".portrait")).opacity === "1";
          const film = hero.querySelector("video");
          return film.currentSrc === new URL(hero.dataset.rise, location.href).href &&
            !film.seeking && film.duration - film.currentTime < .15;
        });
        assert.equal((await page.locator(".hero-image").boundingBox()).x, 0);
        await page.waitForFunction(() => +getComputedStyle(document.querySelector(".portrait-copy")).opacity === 1);
        assert(await page.locator(".hero video").evaluate(video => video.paused));
        await page.evaluate(() => document.querySelector("#portrait").scrollIntoView({behavior:"instant"}));
        await page.waitForFunction(() => getComputedStyle(document.querySelector(".archives")).opacity === "1");
        await page.evaluate(() => scrollTo({top:0, behavior:"instant"}));
        await page.waitForFunction(() => {
          const title = getComputedStyle(document.querySelector(".hero-lockup"));
          return !document.querySelector(".hero").inert && document.querySelector(".portrait").inert
            && title.opacity === "1" && title.filter === "blur(0px)";
        });
        assert.equal((await banner.boundingBox()).x, bannerStart.x);
        assert.equal((await foot.boundingBox()).y, footStart.y);
      }
      await page.emulateMedia({reducedMotion:"reduce"});
      await page.waitForFunction(() => !document.querySelector(".opening-sequence"));
      assert.equal(await page.locator(".hero video").getAttribute("src"), null);
      // Editors can leave the film slot empty. Use the loop as a fixture in that edition.
      await page.locator(".hero").evaluate(hero => {
        hero.dataset.rise ||= hero.querySelector("video").dataset.loop;
      });
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.locator(".opening-sequence").waitFor();
      for (const [progress, filmFraction] of [[.21, .5], [.102, .25]]) {
        await page.evaluate(p => {
          const section = document.querySelector(".opening-sequence");
          scrollTo({top:(section.offsetHeight - innerHeight) * p, behavior:"instant"});
        }, progress);
        await page.waitForFunction(fraction => {
          const hero = document.querySelector(".hero");
          const film = hero.querySelector("video");
          const expected = fraction * (film.duration - .035);
          return film.currentSrc === new URL(hero.dataset.rise, location.href).href &&
            film.paused && !film.seeking && Math.abs(film.currentTime - expected) < .15;
        }, filmFraction, {timeout:7000});
      }
      const compare = active.locator(".compare-stage");
      await compare.scrollIntoViewIfNeeded();
      const compareBox = await compare.boundingBox();
      const dividerY = compareBox.y + compareBox.height / 2;
      await page.mouse.move(compareBox.x + compareBox.width * 0.18, dividerY);
      await page.waitForFunction(() => {
        const stage = document.querySelector('.pair[data-slot="front"] .compare-stage');
        return Math.abs(parseFloat(stage.style.getPropertyValue("--split")) - 18) < 2;
      });
      await compare.evaluate(el => {
        el.addEventListener("pointermove", () => {
          el.dataset.splitOnMove = el.style.getPropertyValue("--split");
        }, { once: true });
      });
      await page.mouse.move(compareBox.x + compareBox.width * 0.83, dividerY);
      assert(parseFloat(await compare.getAttribute("data-split-on-move")) < 80);
      await page.waitForFunction(() => {
        const stage = document.querySelector('.pair[data-slot="front"] .compare-stage');
        return Math.abs(parseFloat(stage.style.getPropertyValue("--split")) - 83) < 2;
      });
      assert(await range.evaluate(input => input !== document.activeElement));

      await page.setViewportSize({width:1185,height:955});
      const section = page.locator("#then-now");
      await section.evaluate(el => scrollTo({top:scrollY + el.getBoundingClientRect().top, behavior:"instant"}));
      const rear = section.locator('.pair[data-slot="next"]');
      const preview = rear.getByRole("button");
      const previewStage = rear.locator(".compare-stage");
      const depth = await previewStage.evaluate(el => getComputedStyle(el).translate);
      const frontDepth = await compare.evaluate(el => getComputedStyle(el).translate);
      await page.evaluate(() => scrollBy({top:110,behavior:"instant"}));
      await page.waitForFunction(before => {
        const el = document.querySelector('.pair[data-slot="next"] .compare-stage');
        return getComputedStyle(el).translate !== before;
      }, depth);
      assert.equal(await compare.evaluate(el => getComputedStyle(el).translate), frontDepth);

      await section.evaluate(el => scrollTo({top:scrollY + el.getBoundingClientRect().top - 70, behavior:"instant"}));
      const exposed = {x:65, y:25};
      await preview.hover({position:exposed});
      await page.waitForFunction(() => {
        const rear = document.querySelector('.pair[data-slot="next"]');
        return Number(getComputedStyle(rear.querySelector(".before")).opacity) > 0.5
          && Math.abs(parseFloat(getComputedStyle(rear.querySelector(".before")).translate)) > 12;
      });
      await preview.click({position:exposed});
      assert.equal(await active.locator("h3").innerText(), "אצטדיון רמת גן");
      await section.locator('.pair[data-slot="next"] .pair-preview').press("Enter");
      assert.equal(await active.locator("h3").innerText(), "גימנסיה אהל שם");
      assert(await range.evaluate(el => document.activeElement === el));

      await page.evaluate(() => {
        const mayor = document.querySelector(".mayors");
        scrollTo({top:mayor.getBoundingClientRect().top + scrollY - 280, behavior:"instant"});
      });
      const mast = page.locator(".mast");
      const mastPosition = await mast.boundingBox();
      assert(mastPosition.y >= 0 && mastPosition.y < 25);
      const mayors = page.locator(".mayors");
      assert.equal((await mayors.boundingBox()).height, await page.evaluate(() => innerHeight));
      await page.waitForFunction(() => {
        const shade = +getComputedStyle(document.querySelector(".mayors"), "::after").opacity;
        return shade > .02 && shade < .25;
      });
      const initialMotion = await mayors.evaluate(el => ({
        title: getComputedStyle(el.querySelector(".mayors-title")).translate,
        copy: getComputedStyle(el.querySelector(".mayor-copy")).translate,
        shade: +getComputedStyle(el, "::after").opacity,
      }));
      await page.evaluate(() => scrollBy({top:200, behavior:"instant"}));
      await page.waitForFunction(initial => {
        const el = document.querySelector(".mayors");
        return getComputedStyle(el.querySelector(".mayors-title")).translate !== initial.title
          && getComputedStyle(el.querySelector(".mayor-copy")).translate !== initial.copy
          && +getComputedStyle(el, "::after").opacity < initial.shade;
      }, initialMotion);
      await mayors.evaluate(el => scrollTo({top:el.getBoundingClientRect().top + scrollY, behavior:"instant"}));
      await page.waitForFunction(() => +getComputedStyle(document.querySelector(".mayors"), "::after").opacity < .01);
      const label = page.locator(".person-label");
      const lastLeader = mayors.locator(".person").last();
      await mayors.locator(".person").first().hover();
      await page.waitForFunction(() => +getComputedStyle(document.querySelector(".person-label")).opacity > .98);
      const firstLabel = await label.boundingBox();
      await lastLeader.hover();
      assert.equal(await label.locator("b").textContent(), await lastLeader.getAttribute("data-name"));
      await page.waitForFunction(() => {
        const label = document.querySelector(".person-label");
        const focus = document.querySelector(".mayors-focus");
        return label.hasAttribute("data-travel")
          && parseFloat(getComputedStyle(focus).getPropertyValue("--mayor-focus-x")) > 80;
      });
      assert((await label.boundingBox()).x > firstLabel.x + 100);
      await page.mouse.move(1, 1);
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".person-label")).visibility === "hidden");
      await page.evaluate(() => scrollTo({top:document.documentElement.scrollHeight-innerHeight-150, behavior:"instant"}));
      await page.waitForFunction(() => {
        const chapter = document.querySelector(".next-chapter");
        return chapter.getBoundingClientRect().top < chapter.previousElementSibling.getBoundingClientRect().bottom
          && Number(chapter.style.getPropertyValue("--chapter-travel")) > 0;
      });
      const chapterImage = page.locator(".next-chapter > .cover");
      assert.notEqual(await chapterImage.evaluate(el => getComputedStyle(el).filter), "brightness(1)");
      await page.evaluate(() => scrollTo({top:document.documentElement.scrollHeight, behavior:"instant"}));
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".next-chapter > .cover")).filter === "brightness(1)");
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}
