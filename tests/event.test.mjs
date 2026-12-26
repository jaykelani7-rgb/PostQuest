import assert from "node:assert/strict";
import test from "node:test";
import { eventCaption, missingTags, validLink, xCount } from "../src/league/domain/event.ts";
import { eventTags, tags } from "../src/league/domain/tags.mjs";

test("Event mode swaps the standard tags once, then restores the exact caption", () => {
  const original = "Built a map!\n\n" + tags;
  const post = eventCaption(original, true);
  assert.equal(post, "Built a map!\n\n" + eventTags);
  assert.equal(eventCaption(post, true), post);
  assert.equal(eventCaption(post, false, original), original);
  assert.equal(eventCaption(eventTags, false, ""), "");
});

test("Editing in event mode keeps manual mentions and detects partial handles", () => {
  const original = "Thanks (@sarvamai) for helping";
  const post = eventCaption(original, true);
  assert.deepEqual(missingTags(post), []);
  assert.ok(!post.includes("@SarvamAI"));
  assert.equal(
    eventCaption(post.replace("helping", "the API"), false, original),
    "Thanks (@sarvamai) for the API",
  );
  assert.deepEqual(missingTags("@SarvamAIx @SarvamForDevs #SarvamYearEndHackathon"), ["@SarvamAI"]);
});

test("X weights compound emoji, CJK text and shortened public links", () => {
  assert.equal(xCount("👩🏽‍💻你", ""), 4);
  assert.equal(xCount("a".repeat(256), "https://example.org/card/12345678901234"), 280);
  assert.equal(xCount("https://example.org/a", ""), 23);
});

test("Checklist validates HTTPS addresses and GitHub owner/repository URLs", () => {
  assert.ok(validLink("https://example.org/post/1"));
  assert.ok(validLink("https://github.com/example/project/", true));
  for (const url of ["http://example.org", "javascript:alert(1)", "https://user:pass@example.org"])
    assert.ok(!validLink(url));
  for (const url of [
    "https://github.com/example",
    "https://github.com.example.org/a/b",
    "https://github.com/a/b/issues",
  ])
    assert.ok(!validLink(url, true));
});
