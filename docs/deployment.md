# Self-host PostQuest

Run one Node server with a persistent local disk. The app uses [Payload’s SQLite adapter](https://payloadcms.com/docs/database/sqlite). SQLite, its journal files, card screenshots and media belong together. A host that wipes local files on every deploy will lose these records. Use a single instance with a persistent volume. For multiple app replicas, plan a move to a shared database and object storage first.

## Prepare the server

Generate secrets on the deployment host. In a fresh checkout, run the following once. The command creates a private file and refuses to overwrite an existing one.

```sh
node --input-type=module <<'JS'
import { writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
writeFileSync('.env.production.local', [
  'NEXT_PUBLIC_SITE_URL=https://your-domain.example',
  'PAYLOAD_SECRET=' + randomBytes(48).toString('hex'),
  'ADMIN_EMAIL=organizer@example.com',
  'ADMIN_PASSWORD=' + randomBytes(24).toString('base64url'),
  'SARVAM_API_KEY=',
  ''
].join('\n'), { flag: 'wx', mode: 0o600 })
JS
```

Edit the domain and organizer email before starting. Set the public origin with the scheme and no trailing slash. Add a server-side Sarvam key if you want AI features. Use separate secrets for each deployment. On a managed host, put these settings in the host's environment manager. The origin is compiled into public QR codes and share previews and affects cookie settings. Rebuild after changing it.

## Docker Compose

From the project root on a server with Docker and Compose, run

```sh
docker compose --env-file .env.production.local up -d --build --wait
docker compose --env-file .env.production.local ps
```

Compose binds the app to `127.0.0.1:3000` and mounts the named volume `postquest_data` at `/data`. Rebuild with the same command after a code change. Keep the same Compose project name so the volume is reused. The image build excludes environment files and local data. A new volume starts empty. The Docker setup and the native development server use separate storage.

The Compose health check reads the season through the running API so startup also verifies the database connection.

### Run Docker alongside local development

With a local `.env.local` from `pnpm run setup`, use a separate Compose project and port. Leave `NEXT_PUBLIC_SITE_URL` unset for this check so Compose uses the selected loopback port for social previews.

```sh
POSTQUEST_PORT=3128 docker compose -p postquest-local --env-file .env.local up -d --build --wait
```

Open [PostQuest](http://127.0.0.1:3128), [Admin](http://127.0.0.1:3128/admin) or the [organizer report](http://127.0.0.1:3128/organizer). Use a separate browser profile for the Docker admin session because browsers share cookies across ports. Run the [opt-in live Sarvam test](sarvam.md#run-the-live-browser-test) when you want to exercise paid calls. Stop this instance while retaining its named volume with

```sh
POSTQUEST_PORT=3128 docker compose -p postquest-local --env-file .env.local down
```

## Node on a persistent host

Use the versions in [.mise.toml](../.mise.toml). Set `POSTQUEST_DATA_DIR` in the runtime environment to an absolute writable path outside the release folder, for example `/srv/postquest/data`. With no override the server writes to `./data`. Supply the private production settings above, then run

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Use a process supervisor to restart the app after reboots. The server listens on loopback by default. Set `HOST=0.0.0.0` when a private container network requires it. The server honors `PORT`. Configure HTTPS and forward the public host and protocol at your reverse proxy. Allow at least 4 MB for studio requests with two screenshots and set request and rate limits for public submissions and paid tools. See [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting).

## Verify the deployment

1. Open the site and sign in at `/admin`. The first connection creates the organizer from the initial credentials. Keep the password in a password manager. Email password resets are disabled. You can change your password while signed in. Startup leaves existing accounts unchanged.
2. Edit the season at `/admin/globals/season` and check that the pack schedule updates.
3. Create a team, publish a card with a screenshot and open the public link in a private window. Check the team page and append `/preview` to the card URL to see its social image.
4. Check `/organizer` while signed in. In a private window the same URL should ask for sign-in. Run the [Sarvam walkthrough](sarvam.md) with sample content if enabled.

## Upgrades and backups

The dev and production startup scripts run pending migrations from [src/migrations](../src/migrations/) before listening. Automatic schema push is disabled. After changing a collection, generate and review a migration with `pnpm payload migrate:create change_name` and regenerate types and the admin import map. Commit the migration with the schema change.

Before an upgrade, stop the app and copy the entire data directory or snapshot the stopped volume. Keep a separate protected backup of the signing secret. Restore the directory while stopped and preserve ownership for the server user. The container uses UID 1000. Removing the volume deletes persistent records. Never share data directories or secret files with submissions.
