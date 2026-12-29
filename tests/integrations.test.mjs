import test from "node:test";
import assert from "node:assert/strict";
import { ticket, readTicket, startDocument, startDub, extractRules } from "../src/sarvam/server/workshop.ts";
import { GET } from "../src/app/(frontend)/voice/[...path]/route.ts";
import { appendTranscript } from "../src/league/domain/transcript.ts";

test("a longer transcript update replaces the partial answer and keeps distinct turns", () => {
  const partial = "We replayed 3 recorded routes and verified each bus appeared only once.";
  const full = partial + " We still need to test with real riders.";
  const question = "Packmaster: What are the limitations?";
  const first = appendTranscript(question, "user", partial);
  const result = appendTranscript(first, "user", full);
  assert.equal(result, question + "\nBuilder: " + full);
  assert.equal(appendTranscript(result, "user", full), result);
  assert.equal(appendTranscript(result, "user", "Next week."), result + "\nBuilder: Next week.");
  assert.equal(appendTranscript(result, "bot", full), result + "\nPackmaster: " + full);
  assert.equal(appendTranscript("", "user", "a".repeat(3000)).length, 2900);
});

test("job tickets bind product, job, expiry and deployment", (t) => {
  const token = ticket("dub", "sample-123", "test");
  assert.deepEqual(readTicket(token, "test"), { kind: "dub", id: "sample-123" });
  for (const changed of [
    token.replace("dub", "rules"),
    token.replace("123", "456"),
    token + ".tail",
    token + "!",
  ])
    assert.throws(() => readTicket(changed, "test"));
  assert.throws(() => readTicket(token, "other"));
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 86400001);
  assert.throws(() => readTicket(token, "test"));
});

test("invalid files and unbillable language combinations are rejected before upload", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => {
    throw Error("Unexpected upstream request");
  });
  const file = new File(["invalid"], "bad.mp4");
  await assert.rejects(startDocument(file, "en-IN"), /scan/);
  for (const targets of [[], ["en-IN"], ["hi-IN", "hi-IN"], ["xx"], ["ta-IN", "gu-IN", "hi-IN", "bn-IN"]])
    await assert.rejects(
      startDub(file, "en-IN", targets, false, () => {}),
      /target/,
    );
  await assert.rejects(
    startDub(file, "en-IN", ["hi-IN"], false, () => {}),
    /MP4/,
  );
  assert.equal(fetch.mock.callCount(), 0);
});

test("checklist quotes come only from actual page blocks", async (t) => {
  process.env.SARVAM_API_KEY = "test";
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              rules: [
                { label: "Show a demo", category: "Deliverable", source: 1, quote: "false", page: 5 },
                { label: "Unverifiable", category: "Deadline", source: 9 },
              ],
            }),
          },
        },
      ],
    }),
  );
  const result = await extractRules([
    { blocks: [{ text: "Welcome" }] },
    { blocks: [{ text: "Demo required." }] },
  ]);
  assert.deepEqual(result, [
    { label: "Show a demo", category: "Deliverable", quote: "Demo required.", page: 2 },
  ]);
});

test("voice proxy pins the configured agent, keeps credentials server-side and refuses cross-site signing", async (t) => {
  const request = (path, site = "same-origin") =>
    GET(
      new Request("https://example.invalid/voice/" + path, {
        headers: { "Sec-Fetch-Site": site, "X-PostQuest": "studio" },
      }),
    );
  delete process.env.SARVAM_VOICE_API_KEY;
  assert.deepEqual(await (await request("config")).json(), { enabled: false });
  Object.assign(process.env, {
    SARVAM_VOICE_APP_ID: "a",
    SARVAM_VOICE_WORKSPACE_ID: "w",
    SARVAM_VOICE_ORG_ID: "o",
    SARVAM_VOICE_API_KEY: "private",
  });
  const path = "orgs/o/workspaces/w/apps/a/url?interaction_type=call";
  assert.deepEqual(await (await request("config")).json(), {
    enabled: true,
    org_id: "o",
    workspace_id: "w",
    app_id: "a",
  });
  const fetch = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://apps.sarvam.ai/api/app-runtime/" + path);
    assert.equal(options.headers["X-API-Key"], "private");
    return Response.json({ url: "wss://test.invalid", reference_id: "ref", secret: "private" });
  });
  assert.equal((await request(path, "cross-site")).status, 403);
  assert.equal((await request(path.replace("/a/", "/b/"))).status, 404);
  assert.deepEqual(await (await request(path)).json(), { url: "wss://test.invalid", reference_id: "ref" });
  assert.equal(fetch.mock.callCount(), 1);
});
