import test from "node:test";
import assert from "node:assert/strict";
import { runTool, ToolError } from "../src/sarvam/server/service.ts";
import { languages } from "../src/sarvam/catalog.mjs";

const form = (tool, fields = {}) => {
  const value = new FormData();
  value.set("tool", tool);
  for (const [k, v] of Object.entries(fields)) value.set(k, v);
  return value;
};
const key = crypto.randomUUID();
function stub(path, check, response) {
  return async (url, options) => {
    assert.equal(url, "https://api.sarvam.ai" + path);
    assert.equal(options.method, "POST");
    assert.equal(options.headers.get("api-subscription-key"), key);
    assert.equal(options.redirect, "error");
    assert.equal(options.cache, "no-store");
    check(typeof options.body === "string" ? JSON.parse(options.body) : options.body);
    return Response.json(response);
  };
}

test("Dictate and Saaras process voice notes through separate audio endpoints", async () => {
  const file = new File(["clip"], "sensitive-name.webm", { type: "audio/webm;codecs=opus" });
  const note = await runTool(
    form("dictate", { file }),
    key,
    stub(
      "/v2/dictate",
      (data) => {
        assert.equal(data.get("model"), "dictate-v1");
        assert.equal(JSON.parse(data.get("style")).preset, "clean");
        assert.equal(data.get("file").name, "note.webm");
      },
      { text: "मेरा ऐप", transcript: "raw", degraded: null },
    ),
  );
  assert.equal(note.text, "मेरा ऐप");
  const english = await runTool(
    form("english", { file }),
    key,
    stub(
      "/speech-to-text",
      (data) => {
        assert.equal(data.get("model"), "saaras:v4");
        assert.equal(data.get("mode"), "translate");
        assert.equal(data.get("file").type, "audio/webm");
      },
      { transcript: "My app" },
    ),
  );
  assert.equal(english.text, "My app");
});

test("105B receives only the first answer and prompt, not metadata or other inputs", async () => {
  const out = await runTool(
    form("polish", {
      text: "3 seats",
      prompt: "What did you build?",
      handle: "private-handle",
      model: "override",
    }),
    key,
    stub(
      "/v2/chat/completions",
      (data) => {
        assert.equal(data.model, "sarvam-105b-conversations");
        assert.equal(data.max_tokens, 350);
        assert.deepEqual(JSON.parse(data.messages[1].content), {
          prompt: "What did you build?",
          answer: "3 seats",
        });
        assert.ok(!JSON.stringify(data).includes("private-handle"));
      },
      { choices: [{ message: { content: "  We found 3 seats.", reasoning_content: "hidden" } }] },
    ),
  );
  assert.deepEqual(out, { kind: "text", text: "We found 3 seats." });
});

test("Token Factory Gemma receives only an inline screenshot and question", async () => {
  const file = new File([new Uint8Array([255, 216, 255, 217])], "photo.jpg", { type: "image/jpeg" });
  await runTool(
    form("describe", { file, prompt: "What is this?", text: "secret answer" }),
    key,
    stub(
      "/v2/chat/completions",
      (data) => {
        assert.equal(data.model, "gemma4");
        assert.ok(!JSON.stringify(data).includes("secret answer"));
        assert.equal(data.messages[1].content[1].image_url.url, "data:image/jpeg;base64,/9j/2Q==");
      },
      { choices: [{ message: { content: "A map." } }] },
    ),
  );
});

test("Prism returns bounded probabilities and rejects incomplete responses", async () => {
  const draft = form("review", { text: "What do you think?" });
  const out = await runTool(
    draft,
    key,
    stub(
      "/v2/systemone",
      (data) => {
        assert.equal(data.model, "sarvam-prism");
        assert.equal(data.questions.privacy.type, "noul");
        assert.equal(data.state.draft, "What do you think?");
      },
      { answers: { clarity: { noul: 0.673 }, invitation: { noul: 1 }, privacy: { noul: 0 } } },
    ),
  );
  assert.deepEqual(out, { kind: "review", clarity: 67, invitation: 100, privacy: 0 });
  await assert.rejects(
    runTool(
      draft,
      key,
      stub("/v2/systemone", () => {}, { answers: {} }),
    ),
    ToolError,
  );
});

test("Mayura and Bulbul use matching REST language codes and different inputs", async () => {
  assert.equal(Object.keys(languages).length, 11);
  const language = "hi-IN";
  const translated = await runTool(
    form("translate", { text: "Hello", language }),
    key,
    stub(
      "/translate",
      (data) => {
        assert.deepEqual(data, {
          input: "Hello",
          model: "mayura:v1",
          source_language_code: "auto",
          target_language_code: language,
        });
      },
      { translated_text: "नमस्ते" },
    ),
  );
  const mp3 = await runTool(
    form("speak", { text: translated.text, language }),
    key,
    stub(
      "/text-to-speech",
      (data) => {
        assert.deepEqual(data, {
          text: "नमस्ते",
          language_code: language,
          model: "bulbul:v4-flash",
          output_audio_codec: "mp3",
        });
      },
      { audios: ["SUQz"] },
    ),
  );
  assert.deepEqual(mp3, { kind: "audio", mp3: "SUQz" });
});

test("Invalid inputs and absent credentials never reach Sarvam", async () => {
  const fail = () => assert.fail("unexpected request");
  for (const input of [
    form("unlisted"),
    form("translate", { language: "xx-IN", text: "hi" }),
    form("polish", { text: "x".repeat(241), prompt: "What?" }),
    form("english", { file: new File(["bad"], "not-audio.txt", { type: "text/plain" }) }),
    form("describe", { prompt: "Describe", file: new File(["bad"], "photo.jpg", { type: "image/jpeg" }) }),
    form("dictate", { file: new File([new Uint8Array(1800001)], "big.wav", { type: "audio/wav" }) }),
  ])
    await assert.rejects(runTool(input, key, fail), ToolError);
  await assert.rejects(runTool(form("review", { text: "draft" }), "", fail), { status: 503 });
});

test("Provider errors do not leak raw data", async () => {
  for (const status of [401, 402, 403, 422, 429, 500]) {
    await assert.rejects(
      runTool(form("review", { text: "draft" }), key, async () => new Response(key, { status })),
      (e) => e instanceof ToolError && !e.message.includes(key),
    );
  }
});

test("Coach asks 105B about the weakest dimension and skips it when Prism flags privacy", async () => {
  const draft = form("coach", { text: "I built a map of libraries." });
  for (const privacy of [0.01, 0.3]) {
    let calls = 0;
    const assessment = {
      Clarity: 0.91,
      Specificity: 0.8,
      Evidence: 0.05,
      Experience: 0.7,
      Curiosity: 0.36,
      Privacy: privacy,
    };
    const answers = Object.fromEntries(Object.entries(assessment).map(([key, noul]) => [key, { noul }]));
    const result = await runTool(draft, key, async (url, options) => {
      calls++;
      if (calls === 1)
        return stub(
          "/v2/systemone",
          (data) => {
            assert.equal(data.model, "sarvam-prism");
            assert.deepEqual(Object.keys(data.questions), Object.keys(assessment));
          },
          { answers },
        )(url, options);
      return stub(
        "/v2/chat/completions",
        (data) => {
          assert.equal(data.model, "sarvam-105b-conversations");
          assert.match(data.messages[0].content, /Focus on Evidence/);
        },
        { choices: [{ message: { content: "How did you test the map?" } }] },
      )(url, options);
    });
    assert.equal(result.kind, "coach");
    assert.equal(result.scores.Evidence, 5);
    assert.equal(result.focus, privacy === 0.3 ? "Privacy" : "Evidence");
    assert.equal(calls, privacy === 0.3 ? 1 : 2);
    assert.match(result.question, /\?$/);
  }
});

test("Coach fails closed when Prism omits a score", async () => {
  await assert.rejects(
    runTool(
      form("coach", { text: "Our prototype" }),
      key,
      stub("/v2/systemone", () => {}, { answers: {} }),
    ),
    /incomplete/,
  );
});

test("Gemma comparison identifies the frame order and excludes inferred metrics", async () => {
  const file = new File([new Uint8Array([255, 216, 255, 217])], "pair.jpg", { type: "image/jpeg" });
  const output = await runTool(
    form("describe", { file, prompt: "What changed?", comparison: "yes" }),
    key,
    stub(
      "/v2/chat/completions",
      (data) => {
        assert.equal(data.model, "gemma4");
        assert.match(data.messages[0].content, /left half shows BEFORE.*right half shows AFTER/);
        assert.match(data.messages[0].content, /Do not infer performance/);
      },
      { choices: [{ message: { content: "The map now includes two pins." } }] },
    ),
  );
  assert.match(output.text, /two pins/);
});

test("Mayura uses Roman output only on request for non-English targets", async () => {
  for (const [language, script] of [
    ["hi-IN", "native"],
    ["hi-IN", "roman"],
    ["en-IN", "roman"],
  ]) {
    await runTool(
      form("translate", { text: "Hello", language, script }),
      key,
      stub(
        "/translate",
        (data) => {
          assert.equal(data.output_script, language === "hi-IN" && script === "roman" ? "roman" : undefined);
        },
        { translated_text: "Namaste" },
      ),
    );
  }
});
