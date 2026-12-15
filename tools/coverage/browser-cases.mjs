import assert from "node:assert/strict";
import fs from "node:fs/promises";

const solutions = JSON.parse(await fs.readFile(new URL("../../src/solutions.json", import.meta.url)));
const key = { L: "ArrowLeft", R: "ArrowRight", U: "ArrowUp", D: "ArrowDown" };
const saveKey = "lantern-vault-v1";

export async function browserCases(browser, origin, collect) {
  const create = async () => {
    const context = await browser.newContext({ viewport: { width: 1230, height: 900 } });
    await context.route("**/*", (route) =>
      route.request().url().startsWith(origin + "/") ? route.continue() : route.abort(),
    );
    const page = await context.newPage();
    const start = new Date("2025-01-01T00:00:00Z");
    await page.clock.install({ time: start });
    await page.clock.pauseAt(new Date(start.getTime() + 1000));
    await page.goto(origin);
    return { context, page };
  };
  const board = (page) => page.getByRole("group", { name: /Puzzle board/ });
  const position = (page) => board(page).getAttribute("aria-label");
  const status = (page) => page.getByRole("status").innerText();
  const action = (page, name) => page.locator(`[data-action="${name}"]`);
  const title = (page) => page.getByRole("heading", { level: 1 }).innerText();
  const run = async (page, route, ms = 300) => {
    for (const direction of route) {
      if (direction !== "W") await page.keyboard.press(key[direction]);
      await page.clock.runFor(ms);
    }
  };

  {
    const { context, page } = await create();
    try {
      assert.equal(await title(page), "The patient pursuit");
      assert.match(await status(page), /Ready when you are/);
      assert.equal(await action(page, "undo").isDisabled(), true);

      await action(page, "guide").click();
      assert.equal(await page.getByRole("dialog").isVisible(), true);
      assert.match(await page.getByRole("dialog").innerText(), /steady tile cadence/);
      await page.clock.runFor(300);
      await page.keyboard.press("Escape");
      assert.equal(await page.getByRole("dialog").isVisible(), false);
      assert.equal(await action(page, "guide").evaluate((el) => el === document.activeElement), true);

      await page.locator(".brand").click();
      assert.equal(await page.getByRole("button", { name: /02.*Locked/ }).isDisabled(), true);
      await page.locator("[data-level='0']").click();
      const first = await title(page);
      assert.notEqual(first, "The patient pursuit");
      await action(page, "hint").click();
      assert.equal(await page.locator(".hint").isVisible(), true);
      await action(page, "hint").click();
      assert.equal(await page.locator(".hint").count(), 0);

      const before = await position(page);
      await page.locator("[data-dir='left']").focus();
      await page.keyboard.press("Enter");
      assert.notEqual(await position(page), before);
      await page.keyboard.press("u");
      assert.equal(await position(page), before);
      await page.keyboard.press("p");
      assert.match(await status(page), /Paused/);
      await page.keyboard.press(" ");
      await action(page, "restart").click();

      await action(page, "sound").click();
      assert.equal(await action(page, "sound").getAttribute("aria-pressed"), "true");
      await action(page, "sound").click();
      assert.equal(await action(page, "sound").getAttribute("aria-pressed"), "false");

      for (const [stage, solution] of solutions.entries()) {
        await run(page, solution);
        assert.match(await page.locator(".board-top").innerText(), /CHAMBER RESTORED/);
        const saved = await page.evaluate((name) => JSON.parse(localStorage.getItem(name)), saveKey);
        assert.equal(saved.completed.length, stage + 1);
        assert.ok(Number.isInteger(saved.best[stage]));
        if (stage === 0) {
          await action(page, "restart").click();
          await run(page, solution);
          const replay = await page.evaluate((name) => JSON.parse(localStorage.getItem(name)), saveKey);
          assert.deepEqual(replay, saved);
        }
        await action(page, "next").click();
      }
      assert.equal(await page.getByRole("dialog").isVisible(), true);
      assert.match(await page.getByRole("dialog").innerText(), /turns/);
      await page.locator("[data-reset-progress]").click();
      assert.equal(await title(page), first);
      const reset = await page.evaluate((name) => JSON.parse(localStorage.getItem(name)), saveKey);
      assert.deepEqual(reset.completed, []);
      assert.deepEqual(reset.best, {});
      await action(page, "trial").click();
      await action(page, "trial").click();
      await action(page, "campaign").click();
      assert.equal(await title(page), first);
      assert.match(await status(page), /Practice board preserved/);
      await collect(page);
    } finally {
      await context.close();
    }
  }

  {
    const { context, page } = await create();
    try {
      assert.equal(await action(page, "pause").innerText(), "Start trial");
      await action(page, "pause").click();
      await page.locator(".intro h1").click();
      const unchanged = await position(page);
      await page.keyboard.down("ArrowLeft");
      await page.keyboard.down("ArrowLeft");
      await page.keyboard.up("ArrowLeft");
      await page.clock.runFor(280);
      assert.notEqual(await position(page), unchanged);
      await page.keyboard.down("p");
      await page.keyboard.down("p");
      await page.keyboard.up("p");
      assert.match(await status(page), /Paused/);
      await page.keyboard.press(" ");
      await page.clock.runFor(1500);
      assert.match(await page.locator(".board-top").innerText(), /89s/);
      const before = await position(page);
      const down = page.locator("[data-dir='down']");
      await down.scrollIntoViewIfNeeded();
      const south = await down.boundingBox();
      assert.ok(south);
      await page.mouse.move(south.x + south.width / 2, south.y + south.height / 2);
      await page.mouse.down();
      await page.clock.runFor(450);
      await page.mouse.up();
      assert.notEqual(await position(page), before);
      const after = await position(page);
      await page.clock.runFor(400);
      assert.equal(await position(page), after);

      // Use an enabled neighbor rather than tapping the map through internal state.
      const neighbor = board(page).locator("button.floor:enabled").first();
      const adjacent = await position(page);
      await neighbor.click();
      assert.notEqual(await position(page), adjacent);
      await page.evaluate(() => dispatchEvent(new Event("blur")));
      assert.match(await status(page), /Paused after focus loss/);
      await page.keyboard.press(" ");
      await page.clock.fastForward(600);
      assert.match(await status(page), /interrupted frame/);
      await page.keyboard.press("r");
      await action(page, "pause").click();
      for (let i = 0; i < 91; i += 1) await page.clock.runFor(1000);
      assert.match(await status(page), /Time ran out/);
      assert.equal(await action(page, "pause").isDisabled(), true);
      await collect(page);
    } finally {
      await context.close();
    }
  }

  // A test-owned frame clock exercises the timed route at its documented
  // 200 ms input cadence without depending on host frame scheduling.
  {
    const context = await browser.newContext({ viewport: { width: 1230, height: 900 } });
    await context.route("**/*", (route) =>
      route.request().url().startsWith(origin + "/") ? route.continue() : route.abort(),
    );
    const page = await context.newPage();
    await page.addInitScript(() => {
      let now = 0, frame;
      window.requestAnimationFrame = (callback) => { frame = callback; return 1; };
      window.advanceTestFrame = (ms) => {
        now += ms;
        const scheduled = frame;
        frame = undefined;
        scheduled?.(now);
      };
    });
    const advance = (ms) => page.evaluate((amount) => window.advanceTestFrame(amount), ms);
    const step = async (route) => {
      for (const direction of route) {
        if (direction !== "W") await page.keyboard.press(key[direction]);
        await advance(200);
      }
    };
    try {
      await page.goto(origin);
      await advance(0);
      await action(page, "pause").click();
      await step("URRRRDDDDD" + "R".repeat(13));
      assert.equal(await position(page), "Puzzle board. Pip is at column 20, row 9.");
      await step("W".repeat(20));
      assert.equal(await position(page), "Puzzle board. Pip is at column 21, row 9.");
      assert.ok(await board(page).locator(".tile.released").count() > 0);
      await step("RRRRUUURR");
      await step("D".repeat(12) + "RRRLLL");
      await step("W" + "D".repeat(10) + "L".repeat(9) + "D" + "R".repeat(11));
      assert.match(await page.locator(".board-top").innerText(), /CHAMBER RESTORED/);
      assert.equal(await action(page, "next").innerText(), "Timing trial complete ✦ · Retry");
      await action(page, "next").click();
      assert.equal(await action(page, "pause").innerText(), "Start trial");
      await collect(page);
    } finally {
      await context.close();
    }
  }


  {
    const context = await browser.newContext();
    await context.route("**/*", (route) =>
      route.request().url().startsWith(origin + "/") ? route.continue() : route.abort(),
    );
    const page = await context.newPage();
    await page.addInitScript((name) => {
      localStorage.setItem(name, JSON.stringify({version: 1, completed: [0], best: {}, mute: false}));
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (entry, value) {
        if (entry === name) throw new DOMException("Quota exceeded", "QuotaExceededError");
        return Reflect.apply(set, this, [entry, value]);
      };
      let hidden = false;
      Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
      window.setTestVisibility = (value) => {
        hidden = value;
        document.dispatchEvent(new Event("visibilitychange"));
      };
    }, saveKey);
    try {
      await page.goto(origin);
      await action(page, "stages").click();
      assert.match(await page.locator("[data-level='0']").innerText(), /✦ — turns/);
      assert.equal(await page.locator("[data-level='1']").isEnabled(), true);
      await page.evaluate(() => window.setTestVisibility(true));
      assert.equal(await page.getByRole("dialog").isVisible(), true);
      await page.locator("[data-close]").click();
      await page.evaluate(() => window.setTestVisibility(false));
      await action(page, "pause").click();
      await page.evaluate(() => window.setTestVisibility(true));
      assert.match(await status(page), /Paused while this tab was hidden/);
      await action(page, "sound").click();
      assert.equal(await action(page, "sound").innerText(), "Sound off");
      const persisted = await page.evaluate((name) => JSON.parse(localStorage.getItem(name)), saveKey);
      assert.equal(persisted.mute, false);
      await page.evaluate(() => window.setTestVisibility(false));
      await action(page, "pause").click();
      const mutedPosition = await position(page);
      await page.keyboard.press("ArrowRight");
      assert.notEqual(await position(page), mutedPosition);
      await collect(page);
    } finally {
      await context.close();
    }
  }

}
