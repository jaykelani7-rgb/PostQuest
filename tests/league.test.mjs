import assert from "node:assert/strict";
import test from "node:test";
import { ideas } from "../src/league/domain/ideas.ts";
import { evaluate } from "../src/league/domain/rarity.ts";
import { createFunnel } from "../src/league/domain/funnel.ts";
import { isSealed, canSubmit, submission } from "../src/league/server/submissions.ts";
import { reminderFile, shareImage } from "../src/league/client/device.ts";

const idea = ideas[0];
const draft = {
  story: "We built 3 ways to find an empty library seat on campus.",
  detail: "My teammates kept queuing every afternoon.",
  question: "What would you build?",
};
const score = (changes) => evaluate(idea, { ...draft, ...changes });

test("A legendary card earns all four traits", () => {
  assert.equal(score({}).tier, "Legendary");
  assert.equal(score({ detail: idea.detail }).tier, "Holo");
  assert.equal(score({ story: "a".repeat(230) }).earned.includes("tight"), false);
});

test("Specific ignores hashtags, handles and digits embedded in words", () => {
  for (const story of ["#2026", "v2", "#build23", "@42", "20th", "app3", "１２３abc"]) {
    assert.equal(score({ story }).earned.includes("specific"), false, story);
  }
  for (const story of ["3 seats", "2 a.m.", "59:59", "12.5%"]) {
    assert.ok(score({ story }).earned.includes("specific"), story);
  }
});

test("Invite checks for actual words and a final question mark", () => {
  for (const question of ["What would you build", "? ? ?", "#tag #tag #tag?", "Ready? #tag"]) {
    assert.equal(score({ question }).earned.includes("invite"), false, question);
  }
  assert.ok(score({ question: "What would you build?   " }).earned.includes("invite"));
});

test("The funnel counts unique browsers following the same pack in order", () => {
  const funnel = createFunnel();
  function send(visitor, step, quest = "demo") {
    funnel.record({ visitor, step, quest });
  }
  send("one", "pack_opened");
  send("one", "pack_ripped");
  send("one", "post_copied");
  send("one", "post_copied");
  send("one", "card_shared");
  send("two", "pack_opened");
  send("two", "pack_ripped", "bug");
  send("two", "card_downloaded", "bug");
  send("three", "pack_opened");
  send("three", "card_shared");
  send("three", "pack_ripped");
  send("three", "x_opened");
  send("four", "pack_opened");
  send("four", "pack_ripped");
  send("four", "link_created");
  const { stages, steps } = funnel.summary();
  assert.deepEqual(stages, [4, 3, 2]);
  const copies = steps.find((row) => row.value === "post_copied");
  assert.equal(copies.events, 2);
  assert.equal(copies.browsers, 1);
});

test("Only scheduled future packs are sealed", () => {
  const packs = [
    { quest: "demo", opensAt: "2099-01-01T12:00:00Z" },
    { quest: "bug", opensAt: "2000-01-01T00:00:00Z" },
  ];
  assert.ok(isSealed(packs, "demo"));
  assert.equal(isSealed(packs, "kickoff"), false);
  assert.equal(isSealed(packs, "bug"), false);
  assert.equal(isSealed(null, "demo"), false);
});

test("Direct anonymous API requests cannot create league records", () => {
  assert.equal(canSubmit({ req: { context: {} } }), false);
  assert.equal(canSubmit({ req: { context: submission.context } }), true);
  assert.equal(submission.overrideAccess, false);
});

test("Calendar reminders use UTC and escape user-facing content", async () => {
  const url = reminderFile({
    title: "Demo, day",
    description: "Go live",
    start: new Date("2030-03-01T17:30:00+05:30"),
    url: "https://example.org",
  });
  try {
    const calendar = await (await fetch(url)).text();
    assert.ok(calendar.includes("SUMMARY:Demo\\, day"));
    assert.ok(calendar.includes("DTSTART:20300301T120000Z"));
    assert.ok(calendar.includes("BEGIN:VALARM"));
  } finally {
    URL.revokeObjectURL(url);
  }
});

test("A cancelled share is distinct from a successful handoff", async (t) => {
  const file = new File(["png"], "card.png", { type: "image/png" });
  t.after(() => {
    delete navigator.share;
  });
  navigator.share = async ({ files }) => {
    assert.deepEqual(files, [file]);
  };
  assert.equal(await shareImage(file, "caption", "title"), "shared");
  navigator.share = async () => {
    throw new DOMException("Cancelled", "AbortError");
  };
  assert.equal(await shareImage(file, "caption", "title"), "cancelled");
});
