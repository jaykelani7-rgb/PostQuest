# From a build to a submission

## Start in a pack

- **Interview me** opens Packmaster. Answer the pack question and two follow-ups by typing or using **Answer by voice**. Dictate cleans up the clip and Saaras can translate speech to English. **Hear question** uses Bulbul to pronounce the displayed words. Choose the language that matches the text. Review all three fields before using a draft. Closing the interview clears the conversation.
- **From GitHub** takes a public repository URL or an owner/repository pair. Select a recent commit, pull request or release. Pick an unlocked pack and explain your contribution or what you learned. Review the suggested answers, especially credit and authorship. Applying a draft replaces the destination pack’s answers. Use **Detach link** before publication to omit the source. Published cards retain their original source.
- The server reads recent public activity from GitHub without a token. Results can be cached for five minutes. Moved repositories can use GitHub’s numeric redirect. Private projects are unsupported. If GitHub limits requests, continue manually. A source link provides context and does not prove authorship.

## Finish from Your binder

Pull a card to reveal both tools. The full set also offers them on the Season card.

**Recap movie** uses your collected cards in pack order. Enter a project and credit. Select the narration language and choose **Write movie script**, or edit the lines yourself. Use 4–6 words per caption for a full set. Review names, numbers and script before rendering. A full set lasts about 37–45 seconds. A smaller collection may produce a shorter movie. Turn off narration for a silent export without speech calls. Keep the panel open through the download. Rendering runs in the browser at 720 × 1280 and 24 fps. Use recent Chromium on HTTPS or localhost. If MP4 encoding is unavailable, the renderer checks for WebM support. Very long narration requires shorter lines.

**Submission kit** creates an editable Markdown draft with twelve sections from your project details and cards. Try **Build offline draft** without an API key. The project profile and latest draft are saved in this browser. **Download ZIP** includes the draft, build log and links plus separate files for these level-two headings when present.

| Heading | Filename |
| --- | --- |
| README | README.md |
| Demo script | demo-script.md |
| Two-minute pitch | pitch.md |
| LinkedIn | linkedin.txt |
| X thread | x-thread.txt |

Verify claims and fill in missing setup steps before submitting. Replace any local card addresses with public links. No tool posts to social media or submits to a hackathon.

## Privacy and cost

The server reads only public activity from GitHub. Requesting an AI draft sends the selected title, change type, target question and your context to Sarvam. Packmaster sends interview questions and answers. Script and kit requests send the project name, credits, technologies and card text. Rendering uses your images locally. Narration sends one caption per card to Bulbul. Audio input is sent when you request speech processing. Each call can spend credits. Avoid secrets in all inputs. The server key stays in the server environment.

## Repeat the live checks

Use a disposable server and browser dependencies as described in [playtests](playtests.md). Keep the server on port 3139 and use the same database for both scripts. These commands publish fictional cards locally, contact public GitHub and use real Sarvam credits. Run them sequentially.

```sh
export NODE_PATH="$PWD/.cache/browser-tests/node_modules"
export LIVE_SARVAM=1 PUBLISH_TEST_CARD=1
node --test tests/mobile.browser.cjs
node --test tests/packs.browser.cjs
node --test tests/phase3.browser.cjs
MOVIE_LOCALE=hi-IN CHECK=movie node --test tests/phase3.browser.cjs
```

The mobile check simulates share and vibration calls, verifies a partial and complete touch gesture, and renders a silent single-card recap. The pack suite draws sixteen Daybreak screenshots and checks eight packs, real QR decoding, reveals, before/after comparisons, first clicks, voice feedback, follow-up cards and the Season reward. The Phase 3 suite checks outcome summaries, interview, GitHub import and source publication, kit ZIP contents and MP4 playback. Individual checks accept CHECK=recaps, interview, github, kit or movie. Outputs are in `artifacts/pack-lab/`. Keep `.cache/pack-lab/` private. It contains browser state and test ownership keys. Follow the disposable project cleanup instructions in the playtest guide after the final run.

For the reviewed Daybreak samples, use `REVIEWED=1 CHECK=movie` with either `MOVIE_LOCALE=hi-IN` or `MOVIE_LOCALE=en-IN`. This fills the editor with eight reviewed lines and uses real narration. To test a standalone production build on a different port, set the same `NEXT_PUBLIC_SITE_URL` before both build and start. A mismatched build may reject requests to the studio API.
