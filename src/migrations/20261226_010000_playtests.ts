import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

// Private companion tables. No public Payload REST or GraphQL fields for answers or targets.
export async function up({ db }: MigrateUpArgs) {
  await db.run(sql`CREATE TABLE playtests (
    card_id INTEGER PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
    art_id INTEGER NOT NULL REFERENCES card_art(id) ON DELETE CASCADE,
    parent_id INTEGER UNIQUE REFERENCES cards(id) ON DELETE SET NULL,
    owner TEXT NOT NULL,
    task TEXT NOT NULL,
    target TEXT NOT NULL,
    recap TEXT,
    recap_count INTEGER
  )`)
  await db.run(sql`CREATE TABLE play_clicks (
    card_id INTEGER NOT NULL REFERENCES playtests(card_id) ON DELETE CASCADE,
    visitor TEXT NOT NULL,
    x REAL NOT NULL CHECK(x BETWEEN 0 AND 1),
    y REAL NOT NULL CHECK(y BETWEEN 0 AND 1),
    hit INTEGER NOT NULL CHECK(hit IN (0,1)),
    note TEXT NOT NULL,
    english TEXT NOT NULL,
    PRIMARY KEY(card_id, visitor)
  )`)
}
export async function down({ db }: MigrateDownArgs) {
  await db.run(sql`DROP TABLE play_clicks`)
  await db.run(sql`DROP TABLE playtests`)
}
