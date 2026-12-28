// Opt-in browser test. Sends the fictional sample and three demo answers to Sarvam.
const { test } = require("node:test");
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
test("workshop on mobile and desktop", { skip: process.env.LIVE_SARVAM !== "1" }, async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(40000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 100)));
  page.on("response", async (r) => {
    if (r.url().endsWith("/workshop") || r.url().endsWith("/sarvam")) {
      const data = await r.json().catch(() => ({}));
      console.log(r.status(), data.message || data.error || data.kind || "OK");
    }
  });
  const base = process.env.BASE || "http://127.0.0.1:3000";
  await page.goto(base + "/#tools", { waitUntil: "networkidle", timeout: 90000 });
  const click = (name) => page.getByRole("button", { name }).first().click();
  const tool = (name) => page.locator("#tools button").filter({ hasText: name }).click();
  const fit = async () =>
    assert.ok(
      await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll("dialog")].every(
          (el) => el.scrollWidth <= el.clientWidth + 2,
        ),
      ),
    );
  await fit();
  await tool("Team standup");
  await click("Test PostQuest connector");
  await page.getByText(/3 tools available/).waitFor();
  await fit();
  await click("Close");
  console.log("MCP discovery and schedule passed");
  if (process.env.JOB_DIR)
    await page.evaluate(
      (t) => {
        localStorage.setItem("postquest:job:dub", t);
      },
      readFileSync(process.env.JOB_DIR + "/dub-ticket", "utf8"),
    );
  await tool("Dub a demo");
  if (process.env.JOB_DIR) {
    await page.getByRole("link", { name: /Open MP4/ }).waitFor();
    await page.getByRole("link", { name: /Download subtitles/ }).waitFor();
    await click("Forget job");
  }
  await page.getByLabel("Narration").selectOption("own");
  assert.equal(await page.locator('input[name="consent"]').getAttribute("required"), "");
  await page.getByRole("checkbox", { name: "Tamil" }).check();
  await page.getByRole("checkbox", { name: "Gujarati" }).check();
  assert.equal(await page.getByRole("checkbox", { name: "Bengali" }).isDisabled(), true);
  await fit();
  await click("Close");
  console.log("Dubbing controls passed");
  await tool("Rulebook check");
  await page.locator("dialog input[type=file]").setInputFiles("public/sample-rules.pdf");
  await click("Extract checklist");
  await page.locator(".work-list li, dialog .sv-error").first().waitFor({ timeout: 140000 });
  if (await page.locator("dialog .sv-error").count())
    throw Error(await page.locator("dialog .sv-error").first().innerText());
  const list = await page.locator(".work-list").innerText();
  assert.match(list, /Page 1/);
  assert.match(list, /Page 2/);
  await page.locator(".work-list input").first().check();
  await fit();
  await page.reload({ waitUntil: "networkidle" });
  await tool("Rulebook check");
  assert.ok(await page.locator(".work-list input").first().isChecked());
  await click("Close");
  console.log("Live document extraction, source pages and persistence passed");
  await page.setViewportSize({ width: 1280, height: 900 });
  await tool("Judge practice");
  const answer = page.getByLabel("Interview answer");
  for (const [i, text] of [
    "Students miss the campus bus. Our app displays two actual vehicle positions.",
    "We merged duplicate GPS fixes by vehicle ID before rendering markers.",
    "We replayed three routes and checked the markers manually.",
  ].entries()) {
    await answer.fill(text);
    await click(i === 2 ? "Create interview draft" : "Next question");
    if (i !== 2) await page.getByText(new RegExp("Judge practice · " + (i + 2) + " of 3")).waitFor();
  }
  await page.getByLabel("Draft story").waitFor();
  assert.ok(await page.getByLabel("Draft story").inputValue());
  await click("Use interview draft");
  await fit();
  assert.deepEqual(errors, []);
  console.log("Live judge practice and draft passed");
});
