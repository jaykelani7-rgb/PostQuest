import { sql } from "@payloadcms/db-sqlite";
import type { PayloadRequest } from "payload";
import type { Card } from "@/payload-types";
import { validSource } from "../domain/github";
export async function saveSource(req: PayloadRequest, card: Card, url: unknown) {
  if (!validSource(url)) throw new Error("Invalid GitHub link.");
  const id = await req.transactionID;
  const db = id ? req.payload.db.sessions[id].db : req.payload.db.drizzle;
  if (!("run" in db)) throw new Error("SQLite required");
  await db.run(sql`INSERT INTO card_sources(card_id,url) VALUES (${card.id},${url})`);
}
