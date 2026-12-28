import path from 'path'
import { buildConfig } from 'payload'
import { mkdirSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { dataDir } from './lib/storage'
import { en as adminLanguage } from '@payloadcms/translations/languages/en'
import { Admins } from './collections/Admins'
import { Media } from './collections/Media'
import { Folders } from './collections/Folders'
import { Tags } from './collections/Tags'
import { Teams } from './collections/Teams'
import { Cards } from './collections/Cards'
import { CardArt } from './collections/CardArt'
import { FunnelEvents } from './collections/FunnelEvents'
import { Season } from './globals/Season'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const secret = process.env.PAYLOAD_SECRET
if (!secret || secret.length < 32)
  throw new Error(
    'Set PAYLOAD_SECRET to a private random value of at least 32 characters. For local use run pnpm run setup.',
  )
mkdirSync(dataDir, { recursive: true, mode: 0o700 })

export default buildConfig({
  secret,
  editor: lexicalEditor(),
  db: sqliteAdapter({
    client: { url: pathToFileURL(path.join(dataDir, 'postquest.sqlite')).href },
    migrationDir: path.resolve(process.cwd(), 'src/migrations'),
    push: false,
    wal: true,
    busyTimeout: 5000,
  }),
  async onInit(payload) {
    // Provision before serving requests so a public visitor cannot claim the first account.
    const { totalDocs } = await payload.count({ collection: 'admins', overrideAccess: true })
    if (totalDocs) return
    const email = process.env.ADMIN_EMAIL?.trim()
    const password = process.env.ADMIN_PASSWORD
    if (!email || !password || password.length < 16)
      throw new Error(
        'First startup requires ADMIN_EMAIL and an ADMIN_PASSWORD of at least 16 characters.',
      )
    await payload.create({
      collection: 'admins',
      data: { email, password },
      overrideAccess: true,
      context: { bootstrapAdmin: true },
    })
  },
  admin: {
    user: Admins.slug,
    routes: { logout: '/sign-out' },
    constrainWidth: true,
    dashboard: {
      widgets: [],
      defaultLayout: [
        { widgetSlug: 'activity', width: 'full' },
        { widgetSlug: 'collections', width: 'full' },
      ],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  i18n: {
    fallbackLanguage: 'en',
    supportedLanguages: { en: adminLanguage },
  },
  collections: [Admins, Media, Folders, Tags, Cards, Teams, CardArt, FunnelEvents],
  globals: [Season],
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  localization: {
    locales: [{ code: 'en', label: 'English' }],
    fallback: true,
    defaultLocale: 'en',
  },
  telemetry: false,
})
