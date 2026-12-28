import test from "node:test";
import assert from "node:assert/strict";
import { repository, validSource, parseActivity, suggest } from "../src/league/domain/github.ts";
import { manualKit, documents } from "../src/league/domain/kit.ts";
import { runTool } from "../src/sarvam/server/service.ts";

test("GitHub input accepts public repository names and rejects unrelated URLs", () => {
  assert.equal(repository("https://github.com/team-one/App.git/"), "team-one/App");
  assert.equal(repository("team/app"), "team/app");
  for (const bad of [
    "https://example.com/team/app",
    "team/..",
    "a/x?z",
    "team/app/pulls",
    5,
    "https://github.com@localhost/a/b",
  ])
    assert.equal(repository(bad), null);
  const url = "https://github.com/team/app/";
  for (const path of ["commit/" + "a".repeat(40), "pull/123", "releases/tag/v2.0"])
    assert.ok(validSource(url + path));
  for (const path of ["commit/123", "pull/-1", "releases/tag/../x", "issues/1", "pull/1?z=2"])
    assert.ok(!validSource(url + path));
});

test("Public activity is limited to this repository and maps to a pack", () => {
  const entry = {
    html_url: "https://github.com/team/app/pull/1",
    title: "Fix duplicated route\nextra",
    updated_at: "2026-01-01T10:00:00Z",
  };
  const list = parseActivity(
    "pull",
    [entry, { ...entry, html_url: "https://github.com/team/else/pull/2" }, { ...entry, updated_at: null }],
    "team/app",
  );
  assert.equal(list.length, 1);
  assert.equal(list[0].title, "Fix duplicated route");
  assert.equal(list[0].pack, "bug");
  assert.equal(suggest("release", "New version").pack, "demo");
  assert.equal(suggest("pull", "Add colours").pack, "team");
  assert.equal(suggest("commit", "Add test").pack, "win");
});

test("Offline submission preserves facts, source links, credit and editable sections", () => {
  const profile = {
    project: "Daybreak",
    credit: "Mira",
    stack: "SVG",
    repo: "",
    demo: "https://example.org/demo",
  };
  const items = [
    {
      title: "Liftoff",
      story: "Choose a bus",
      detail: "It left early",
      source: "https://github.com/team/app/pull/1",
    },
  ];
  const draft = manualKit(profile, items);
  assert.equal(draft.match(/^## /gm).length, 12);
  const files = documents(profile, items, draft);
  assert.equal(Object.keys(files).length, 8);
  assert.match(files["README.md"], /Daybreak/);
  assert.match(files["links.txt"], /pull\/1/);
  assert.match(files["pitch.md"], /Choose a bus/);
  assert.match(files["submission.md"], /Mira/);
  assert.equal(documents(profile, items, "## README\nUpdated")["README.md"], "Updated");
});

function simulate(fields, content) {
  const form = new FormData();
  for (const [k, v] of Object.entries({ text: "Daybreak", ...fields })) form.set(k, v);
  return runTool(form, "test", async (_, init) => {
    const data = JSON.parse(init.body);
    assert.equal(data.model, "sarvam-105b-conversations");
    assert.equal(data.messages[1].content, "Daybreak");
    return Response.json({ choices: [{ message: { content } }] });
  });
}
test("Packmaster asks twice then returns a reviewable draft, same as GitHub", async () => {
  for (const turn of [1, 2])
    assert.equal((await simulate({ tool: "interview", turn }, "What changed?")).kind, "text");
  const draft = { story: "Built a map", detail: "For students", question: "What next?" };
  for (const tool of ["github", "interview"])
    assert.deepEqual(await simulate({ tool, turn: 3 }, JSON.stringify(draft)), { kind: "draft", ...draft });
  await assert.rejects(simulate({ tool: "interview", turn: 4 }, "no"), /step/);
  await assert.rejects(simulate({ tool: "github" }, "empty"), /incomplete/);
});
test("Recap needs a supported language and one caption per card", async () => {
  const tool = "recap",
    response = JSON.stringify({ lines: ["पहली बस मिली"] });
  assert.deepEqual((await simulate({ tool, count: 1, language: "hi-IN" }, response)).lines, ["पहली बस मिली"]);
  await assert.rejects(simulate({ tool, count: 2 }, response), /missing/);
  await assert.rejects(simulate({ tool, count: 9 }, response), /1 to 8/);
  await assert.rejects(simulate({ tool, count: 1, language: "??" }, response), /language/);
});
