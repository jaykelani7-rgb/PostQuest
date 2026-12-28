# Run a hackathon

Open [Admin](http://127.0.0.1:3000/admin) locally, or use `/admin` on your own domain. Sign in with the organizer account. Initial local credentials are stored in the private `.env.local` at the project root. Keep that file private.

1. In Payload Admin, open **Build League → Season schedule** at `/admin/globals/season`.
2. Add a row for each timed pack. Choose the pack, enter a moment such as “Demo day”, set its opening time and optionally add a cue. An omitted pack or blank date keeps that pack open.
3. Save the schedule. Participants see local opening times, can download a calendar reminder and can draft before a pack unlocks. The studio enables tearing when the opening time arrives. The server checks the schedule before publishing.
4. Participants start a team in the binder or join at `/team/[slug]`. Team decks are public and open to anyone. Joining selects the deck for future publications in this browser.
5. **Create card link** publishes the pack answers, display name, optional screenshot or before-and-after pair and team association. The link points to `/card/[slug]` with a 1200 × 630 social image at `/card/[slug]/preview`. Edited social captions stay separate. Leaving a team or editing a local card leaves previous public copies unchanged. CMS editors can remove public records and associated uploads in Admin.

## Understand the report

Sign in to Payload Admin and open `/organizer`. The report spans all retained events. The funnel counts distinct browser IDs that opened a pack, ripped that same pack and then copied text, started a download, used the native share sheet or made a public link. The action table includes repeat events and Season card actions. Opening a sealed draft doesn't start the funnel.

Events carry the action, a random browser ID and applicable pack, tier and team identifiers. They omit the draft, screenshot and display name. Counts are estimates. A person may use several browsers, and clearing storage creates a new ID. A successful handoff to another app cannot confirm publication.
