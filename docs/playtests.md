# First-click playtests

## Run a test

1. Open a pack, write your story and upload the current screenshot. Choose **Add a first-click playtest**. Use the cropped image to check what visitors will see. A question like “Where would you apply a coupon?” gives them a clear goal.
2. Drag a rectangle around the correct control. A tap places a default box. Adjust width and height with the sliders or move the box with arrow keys. Mark the current version even when the card also has a before image.
3. Seal and tear, then choose **Create card link**. This publishes your question and screenshot. Open **View playtest results** on this browser. Share the public card link or QR code with testers.
4. A visitor taps the screenshot once or uses the arrow keys and Enter. They can type a note, use **Voice feedback** or submit just the tap. **Clean up · Dictate** produces a transcript and **To English · Saaras** translates the voice note. Apply the original transcript first to include both versions. For typed notes, choose **Add English translation**. Visitors review their text before submitting.
5. Reopen the test under **Your binder → Your playtests**. Choose **Refresh** to see new results. Switch between heatmap and individual clicks. Use **Show tap** to highlight the tap associated with a particular note.
6. **Summarize feedback** shows measured hits and misses and asks Sarvam 105B for an improvement to try. Check it against the notes and the map. A report is reused until the number of responses changes.
7. After the first submission, expand **Community Fix unlocked**. Describe the change, upload your updated screenshot and mark a new target. Publishing shares the current aggregate counts and both versions. The new card has its own first-click test. Open it to copy a post with the link or download a 1200 × 630 social image. The original links forward to it and the update links back. Each test can have one direct follow-up, forming a chain without changing the eight-card season.

## Interpretation and privacy

- Results describe first taps on a static image. A hit means the tap landed inside the creator’s rectangle. The heatmap uses relative density within this test. Counts represent separate browser identities. Clearing site data or using multiple browsers can produce extra responses.
- A random creator key in local storage controls private results. The database stores a digest. Keep the same browser profile and origin. Clearing site data loses access and there is no account recovery. Anyone who can use that browser profile can view its reports. The public link contains no key.
- A tester gets a separate random identity per card. Only confirmed responses are submitted. The server stores normalized coordinates, the result, optional text and optional English translation. Raw recordings are sent to Sarvam only when a speech tool is chosen. PostQuest does not save the recording. Remove secrets before recording or submitting.
- Targets, responses and summaries are private to the creator in the app. Database operators can access the stored data. The owner-triggered summary sends the public task, totals and up to 30 recent notes to Sarvam, preferring English when provided. Only aggregate counts go into the public follow-up automatically.
- Private tables `playtests` and `play_clicks` are part of `postquest.sqlite`. They are excluded from public Payload endpoints. The migration runs during startup. Back up the database and uploads together before upgrading. Deleting the source card cascades to its test and responses. Previously published follow-up cards are separate records.
- The server limits incoming responses and summary requests per process. Configure public request quotas and Sarvam spending limits when hosting. HTTPS or localhost is necessary for microphone recording.

## Reproduce the browser test

Use a disposable database because the test publishes synthetic cards. Leave `NEXT_PUBLIC_SITE_URL` unset for this local Compose run. The owner and two visitors use isolated browser contexts. One visitor uses mobile touch input.

```sh
POSTQUEST_PORT=3139 docker compose -p postquest-phase2 --env-file .env.local up -d --build --wait
npm install --prefix .cache/browser-tests playwright@1.62.1 jsqr@1.4.0
.cache/browser-tests/node_modules/.bin/playwright install chromium
NODE_PATH="$PWD/.cache/browser-tests/node_modules" PUBLISH_TEST_CARD=1 node --test tests/phase2.browser.cjs
```

Add `LIVE_SARVAM=1` before `node` for Hindi speech generation, transcription, translation and summary checks. This consumes credits. Use the same instance for the [Phase 1 and seven-tool suites](sarvam.md). Remove only this test project's data when finished.

```sh
POSTQUEST_PORT=3139 docker compose -p postquest-phase2 --env-file .env.local down -v
```
