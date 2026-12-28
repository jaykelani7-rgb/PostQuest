import { createHash } from "node:crypto";
import { sql } from "@payloadcms/db-sqlite";
import type { PayloadRequest } from "payload";
import { getPayloadClient } from "@/lib/payload";
import type { Card } from "@/payload-types";
import { validChallenge, type ResponsePoint, type Target } from "../domain/playtest";

export const validKey = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export type Setup = { owner: string; task: string; target: Target; parent: Card["id"] | null };

// This runs in the card write transaction so the two records become visible together.
export async function saveTest(req: PayloadRequest, card: Card, setup: Setup) {
  if (!validChallenge(setup) || !validKey(setup.owner) || !card.art) throw new Error("Invalid playtest");
  const id = await req.transactionID;
  const db = id ? req.payload.db.sessions[id].db : req.payload.db.drizzle;
  if (!("run" in db)) throw new Error("SQLite required");
  const art = typeof card.art === "object" ? card.art.id : card.art;
  await db.run(sql`INSERT INTO playtests (card_id,art_id,parent_id,owner,task,target)
    VALUES (${card.id},${art},${setup.parent},${setup.owner},${setup.task.trim()},${JSON.stringify(setup.target)})`);
}
export async function publicTest(id: Card["id"]) {
  const { db } = await getPayloadClient();
  // LibSQL can return no row for ordinary cards. Use all() so empty results are handled explicitly.
  const [row] = await db.drizzle.all<{
    task: string;
    fix: number;
  }>(sql`SELECT p.task,p.parent_id IS NOT NULL AS fix
    FROM playtests p JOIN cards c ON p.card_id=c.id AND p.art_id=c.art_id WHERE c.id=${id}`);
  return row ? { task: row.task, fix: !!row.fix } : null;
}

export async function lookup(slug: string) {
  if (typeof slug !== "string" || !/^[a-z0-9-]{1,80}$/.test(slug)) return;
  const { db } = await getPayloadClient();
  const [row] = await db.drizzle.all<{
    id: Card["id"];
    owner: string;
    target: string;
    task: string;
    parent: string | null;
    next: string | null;
    recap: string | null;
    recap_count: number | null;
  }>(sql`
    SELECT c.id,p.owner,p.target,p.task,prev.slug AS parent,child.slug AS next,p.recap,p.recap_count
    FROM playtests p JOIN cards c ON c.id=p.card_id AND p.art_id=c.art_id
    LEFT JOIN cards prev ON prev.id=p.parent_id
    LEFT JOIN playtests fix ON fix.parent_id=c.id
    LEFT JOIN cards child ON child.id=fix.card_id
    WHERE c.slug=${slug}`);
  return row;
}
export async function responses(id: Card["id"]) {
  const { db } = await getPayloadClient();
  return db.drizzle.all<ResponsePoint>(
    sql`SELECT x,y,hit,note,english FROM play_clicks WHERE card_id=${id} ORDER BY rowid DESC`,
  );
}
