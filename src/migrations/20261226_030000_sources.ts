import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-sqlite'
export async function up({ db }: MigrateUpArgs) {
  await db.run(sql`CREATE TABLE card_sources (
    card_id INTEGER PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
    url TEXT NOT NULL
  )`)
}
export async function down({ db }: MigrateDownArgs) {
  await db.run(sql`DROP TABLE card_sources`)
}
