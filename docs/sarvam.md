# Sarvam tools

The AI tools run independently of Payload. Configure `SARVAM_API_KEY` in the root `.env.local` file or the server environment, then restart the app. Get a key and check model access and credits in the [Sarvam dashboard](https://dashboard.sarvam.ai/). Never put the key in a public environment variable. The manual flow works without a key.

The studio and public card reader send each action through `POST /sarvam`. No tool runs when a card opens, when you type, or when you attach a screenshot. The server sends only the selected inputs, sets a 30-second timeout and returns uncached results. Model calls can consume credits. The 60-request-per-minute limit is per running server process. For a public event set a budget and enforce quotas across instances at the hosting layer.

| Builder action | Sarvam integration | Data sent |
| --- | --- | --- |
| Voice note → Clean up | [Dictate](https://docs.sarvam.ai/api-reference/dictate/clip) with the clean preset | Selected audio clip |
| Voice note → To English | [Saaras v4](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) in translation mode | Selected audio clip |
| Draft from screenshot or Describe changes | [Gemma 4 on Token Factory](https://docs.sarvam.ai/api/token-factory/models/gemma-4-31b) | One cropped screenshot or both frames joined side by side, plus the pack question |
| Polish | [Sarvam 105B Conversations](https://docs.sarvam.ai/api/token-factory/models/sarvam-105b) | First answer and pack question |
| Review | [Prism Decisions](https://docs.sarvam.ai/api/token-factory/decisions-api) | Three pack answers |
| Coach me | Prism and Sarvam 105B Conversations | Pack answers and the weakest dimension selected by Prism |
| Translate | [Mayura](https://docs.sarvam.ai/api-reference/text/translate-text) | Caption or public story, destination language and optional Roman script |
| Read aloud | [Bulbul](https://docs.sarvam.ai/api-reference/text-to-speech/convert) | Displayed caption or story and selected language |

**Coach me** asks Prism about clarity, specificity, evidence, personal experience, curiosity and privacy. A privacy estimate of 30% or more skips the 105B call and shows a fixed prompt. The first call still sends the draft to Prism. Remove sensitive material before using the tools. The scores have no effect on rarity.

Readers can translate and listen without signing in. Each action can spend API credits. The original answers are unchanged and translations stay in the current page. **Read aloud** uses the selected language to pronounce the displayed text, so translate first to hear a different language.

## Packmaster, GitHub, movies and submissions

[Phase 3](phase3.md) uses 105B for interviews, GitHub story drafts, movie captions and submission kits. Voice answers reuse Dictate and Saaras. Bulbul reads questions and narrates each scene separately. You can render silent films and write a submission without AI.

## Playtest feedback

[First-click tests](playtests.md) use Dictate for the original note, Saaras for voice translation and Mayura for optional text translation. A separate creator action calculates click totals locally on the server and asks 105B for a suggested experiment using the totals and up to 30 recent notes. This action has its own rate limit. PostQuest saves the accepted text and the private summary with the test.

## Demo walkthrough

1. Open a pack and record a short voice note. Choose Dictate to keep your language or Saaras for an English version. Review the suggestion and choose which answer to replace. Microphone access needs HTTPS or localhost. Uploaded clips can be up to 30 seconds and 1.8 MB.
2. Attach a screenshot without secrets. Choose **Draft from screenshot**, check the description against the build, and use it for the follow-up. Use **Polish** to tighten the first answer. Check names, numbers and claims before accepting.
3. Add a question and choose **Review**. Prism estimates the probability of three yes/no judgments. It can miss sensitive information. Check inputs yourself before sending anything to an AI service. Rarity is calculated separately using the same rules for every builder.
4. Seal and tear. Open **Translate or listen**, choose a language, translate, then apply the preview. **Read aloud** speaks the current caption, so apply the translation first to hear it. Save the MP3 or restore your previous caption. The original card and public link keep their original answers.

Studio audio and writing suggestions are transient. Accepted text is saved with the local draft or caption. The studio does not save raw recordings or unaccepted writing suggestions in Payload. Sarvam processes the selected input under its own service terms.

## Run the live browser test

Use a local instance with the kickoff pack open, a configured server key and credits. The test submits sample writing and a screenshot of the local homepage. It then uses the generated Hindi narration as input to both speech tools. A fresh Chromium context keeps existing browser drafts separate. The test records anonymous pack activity, so use a test database when measuring participation.

With the Docker app running at `http://127.0.0.1:3128`, run these commands from the project root.

```sh
npm install --prefix .cache/browser-tests playwright@1.62.1
.cache/browser-tests/node_modules/.bin/playwright install chromium
NODE_PATH="$PWD/.cache/browser-tests/node_modules" LIVE_SARVAM=1 node --test tests/sarvam.live.cjs
```

Set `POSTQUEST_URL` to another loopback address using `127.0.0.1` if the port differs. The browser test reads no provider credential. It checks the visible results, the applied text, MP3 playback and download, and seven successful server responses. It uses a synthetic microphone for the record and discard controls. To check actual microphone quality, record a clip on a device with microphone permission.

## Phase 1 browser test

This test creates a public sample card and records pack activity. Use an isolated Compose project. The default run uses synthetic screenshots and consumes no Sarvam credits. Leave `NEXT_PUBLIC_SITE_URL` unset in your local file so the test instance uses port 3139.

```sh
POSTQUEST_PORT=3139 docker compose -p postquest-phase1 --env-file .env.local up -d --build --wait
npm install --prefix .cache/browser-tests playwright@1.62.1 jsqr@1.4.0
.cache/browser-tests/node_modules/.bin/playwright install chromium
NODE_PATH="$PWD/.cache/browser-tests/node_modules" PUBLISH_TEST_CARD=1 node --test tests/phase1.browser.cjs
```

Add `LIVE_SARVAM=1` before `node` to exercise the coach, screenshot comparison, native and Roman Hindi translation, and narration. The test checks screenshot persistence, a measured result, the posting checklist, the slider, the social preview, the animated GIF and QR decoding. Remove only the disposable project and its sample data when done.

```sh
POSTQUEST_PORT=3139 docker compose -p postquest-phase1 --env-file .env.local down -v
```
