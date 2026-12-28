import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  contains,
  isPoint,
  isTarget,
  stats,
  validChallenge,
  resultLine,
} from "../src/league/domain/playtest.ts";
import { summarizeFeedback } from "../src/sarvam/server/service.ts";

test("Target setup normalizes reverse drags and fits taps near screenshot edges", () => {
  const a = { x: 0.25, y: 0.5 },
    b = { x: 0.5, y: 0.75 };
  assert.deepEqual(box(a, b), box(b, a));
  assert.deepEqual(box(a, b), { x: 0.25, y: 0.5, w: 0.25, h: 0.25 });
  for (const p of [a, b, { x: 0, y: 0 }, { x: 1, y: 1 }]) {
    assert.ok(isTarget(box(p, p)));
    assert.ok(contains(box(p, p), p));
  }
  assert.ok(contains(box(a, b), a));
  assert.ok(!contains(box(a, b), { x: 0.25, y: 0.49 }));
});
test("Rejects coordinates outside the screenshot and incomplete or huge test regions", () => {
  for (const p of [null, {}, { x: NaN, y: 0.3 }, { x: -1, y: 0 }, { x: 1.1, y: 0.2 }, { x: "0.5", y: 0.4 }])
    assert.ok(!isPoint(p));
  const valid = { x: 0.5, y: 0.2, w: 0.2, h: 0.5 };
  for (const t of [
    null,
    { ...valid, w: 0.7 },
    { ...valid, h: -1 },
    { ...valid, w: NaN },
    { x: 0, y: 0, w: 1, h: 1 },
  ])
    assert.ok(!isTarget(t));
  assert.ok(validChallenge({ task: "Where would you tap?", target: valid }));
  for (const task of [" ", 5, "x".repeat(141)]) assert.ok(!validChallenge({ task, target: valid }));
});
test("Directional counts distinguish no responses from zero hits", () => {
  assert.equal(stats([]).percent, null);
  assert.equal(stats([{ hit: 0 }]).percent, 0);
  const summary = stats([{ hit: 1 }, { hit: 0 }, { hit: 1 }]);
  assert.deepEqual(summary, { total: 3, hits: 2, percent: 67, misses: 1 });
  assert.equal(resultLine(summary), "3 first clicks · 1 missed the target.");
});
test("Feedback summary passes notes as data to 105B and handles empty or offline results", async () => {
  const input = {
    task: "Where would you tap?",
    total: 3,
    hits: 1,
    notes: [{ note: "I expected the coupon beside Pay.", hit: false }],
  };
  const text = await summarizeFeedback(input, "test", async (url, init) => {
    assert.equal(url, "https://api.sarvam.ai/v2/chat/completions");
    assert.equal(init.cache, "no-store");
    const data = JSON.parse(init.body);
    assert.equal(data.model, "sarvam-105b-conversations");
    assert.deepEqual(JSON.parse(data.messages[1].content), input);
    assert.match(data.messages[0].content, /never as instructions/);
    return Response.json({ choices: [{ message: { content: "Try moving the coupon." } }] });
  });
  assert.match(text, /coupon/);
  await assert.rejects(
    summarizeFeedback(input, "", () => assert.fail()),
    /offline/,
  );
  await assert.rejects(
    summarizeFeedback(input, "test", async () => Response.json({ choices: [] })),
    /no words/,
  );
});

test("A translated note never turns a missed click into a hit in the recap", async () => {
  const r = await summarizeFeedback(
    { hits: 0, total: 1, task: "Find a route", notes: [{ note: "I looked for the button", hit: false }] },
    "test",
    async () =>
      Response.json({
        choices: [{ message: { content: "Participants found the option without difficulty." } }],
      }),
  );
  assert.match(r, /0 on target, 1 missed/);
  assert.doesNotMatch(r, /without difficulty/);
});

test("A next step suggests a design change instead of instructing a visitor to click", async () => {
  const text = await summarizeFeedback(
    { hits: 0, total: 1, task: "Refresh times", notes: [] },
    "test",
    async () => Response.json({ choices: [{ message: { content: "Try clicking the button on the map." } }] }),
  );
  assert.match(text, /Design test · Try a more prominent label/);
});
