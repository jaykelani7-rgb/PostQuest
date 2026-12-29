# PostQuest Build League

Turn hackathon moments into collectible cards. Record a build update, show what changed in a screenshot, then tear open a pack and share the result with your team.

[![Try PostQuest and open the Bug Hunter pack](docs/demo/PostQuest-Thumbnail.jpg)](https://postquest-f71b.onrender.com/)

[Try PostQuest](https://postquest-f71b.onrender.com/) · [Read the demo transcript](docs/demo/PostQuest-V2.en.srt)

The demo follows a campus transit team fixing duplicate bus arrivals and shows all 11 Sarvam integrations. The free demo server may take a moment to wake up. Published demo data can reset on sleep, restart or redeploy.

## Sarvam integrations

- [Studio and card reader](docs/sarvam.md) use Dictate, Saaras, Token Factory, Sarvam 105B, Prism, Mayura and Bulbul to turn voice notes and screenshots into multilingual posts.
- [Build tools](docs/workshop.md) use Document AI to check event rules, Voice Agents for judge practice, Content Studio to dub recaps and Cowork to review team progress.

## Run locally

PostQuest runs as one Next.js app with Payload CMS, SQLite and local image storage. It runs independently of Figma Make.

Use the Node and pnpm versions in [.mise.toml](.mise.toml). From the project root run

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [PostQuest](http://127.0.0.1:3000), [Payload Admin](http://127.0.0.1:3000/admin) or the [organizer report](http://127.0.0.1:3000/organizer). Use the same hostname for all three so the browser shares your session.

On first run, the setup script generates missing local credentials in `.env.local`. Use `ADMIN_EMAIL` and `ADMIN_PASSWORD` to sign in. The first database connection provisions the account. Changing those settings later does not reset its password. For AI tools, set `SARVAM_API_KEY` there and restart the dev server. Keep this file and `data/` out of shared archives.

Published cards, teams, the schedule, uploads and anonymous events live under `data/`. Unpublished drafts and the private binder stay in the browser. This is a new database. It does not import records from a previously hosted CMS.

- [Deploy with Docker Compose or Node](docs/deployment.md)
- [Sarvam setup and seven-tool demo](docs/sarvam.md)
- [Pack schedule, public cards, teams and organizer reports](docs/organizers.md)

## Try Phase 3

Open a pack and select **Interview me** for a three-question Packmaster interview or **From GitHub** to start from a public change. Review the draft before applying it. Pull a card, then open **Your binder** for **Recap movie** and **Submission kit**. See [Phase 3 instructions and live tests](docs/phase3.md).

## Try Phase 2

Upload a screenshot in any pack and select **Add a first-click playtest**. Mark the correct area and create the card link. Open the link in a separate browser to submit a tap and optional multilingual voice feedback. In the creator’s browser, open **Your binder → Your playtests** for the heatmap, notes and AI summary. After one response, publish a **Community Fix** with your revised screenshot and a fresh test.

Keep the creator browser’s site data. It holds the private results key. See [playtest instructions, privacy and end-to-end tests](docs/playtests.md).

## Try Phase 1

1. Open a pack, write a first answer and select **Coach me**. Review the follow-up, add an answer in your own words and use **Undo replacement** if needed.
2. Upload the current screenshot, then choose **Add before image**. Drag the divider or use the arrow keys. **Describe changes** suggests text. **Add a measured result** lets you enter your own values.
3. Seal and tear the pack. Turn on **Sarvam Year-End** for editable event tags, an X character count and a posting checklist. The checklist, repository, demo URL and feedback journal stay in this browser. You still submit the post on the event wall yourself.
4. **Create card link** publishes both frames and the original answers. The QR code appears on the share screen, the public page and subsequent card exports. Choose **Save QR**, **Download card** for a split PNG, or **Save reveal GIF** for the animation.
5. Open the card link. Choose a language, select Roman script if desired, and translate. **Read aloud** narrates the displayed text. **Original** restores the author's story.

A loopback QR works only on the computer running the app. Set `NEXT_PUBLIC_SITE_URL` to your public HTTPS origin and rebuild before distributing QR codes. See [deployment](docs/deployment.md).

## Project layout

| Folder | Contents |
| --- | --- |
| [App routes](src/app/) | Public pages and the Sarvam endpoint in `(frontend)`, managed admin routes in `(payload)` |
| [Components](src/league/components/) and [styles](src/league/styles/) | Pack studio, binder and cards |
| [Browser utilities](src/league/client/) | Local storage, gestures and image handling |
| [League rules](src/league/domain/) | Packs, rarity checks and sharing metrics |
| [League backend](src/league/server/) | Server actions, submissions and social previews |
| [Sarvam](src/sarvam/) | Tool UI in `client/`, API requests in `server/` and shared options in `catalog.mjs` |
| [Collections](src/collections/), [globals](src/globals/) and [access](src/access/) | Payload content types, season settings and access rules |
| [Shared helpers](src/lib/) | Site settings, storage paths and Payload helpers |
| [Public assets](public/) and [league assets](src/league/assets/) | Static files and preview fonts |
| [Tests](tests/) | League rules and Sarvam integration tests |

## Verification

- `pnpm test` checks the league rules and Sarvam request handling with simulated responses.
- `pnpm run typecheck` checks TypeScript.
- `pnpm build` followed by `pnpm run test:backend` checks the production build using a temporary database and temporary admin credentials. This includes access rules, a schedule edit, a team, a published card, an image upload, a permalink edit, a restart and a 1200 × 630 preview.
- Use the [Phase 2 browser test](docs/playtests.md#reproduce-the-browser-test) to check creator-only results, bilingual notes, the heatmap and a Community Fix.
- Use the [Phase 1 browser test](docs/sarvam.md#phase-1-browser-test) on a disposable local instance.
- Use the [seven-tool walkthrough](docs/sarvam.md#demo-walkthrough) for live Sarvam calls. These consume credits.
