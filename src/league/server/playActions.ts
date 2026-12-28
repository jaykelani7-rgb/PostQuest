"use server";

import { sql } from "@payloadcms/db-sqlite";
import { getPayloadClient } from "@/lib/payload";
import { contains, isPoint, stats, type Point, type Target } from "../domain/playtest";
import { digest, lookup, responses, validKey } from "./playtests";
import { summarizeFeedback, ToolError } from "@/sarvam/server/service";

const unavailable = { error: "This playtest is unavailable." } as const;
let windowEnd = 0,
  writes = 0,
  summaries = 0;
function limited(ai = false) {
  if (Date.now() >= windowEnd) {
    windowEnd = Date.now() + 60000;
    writes = 0;
    summaries = 0;
  }
  return ai ? ++summaries > 12 : ++writes > 180;
}

export async function playState(slug: string, owner: string, visitor: string) {
  const test = await lookup(slug);
  if (!test || !validKey(visitor)) return null;
  const links = { previous: test.parent, next: test.next };
  if (validKey(owner) && test.owner === digest(owner)) {
    const points = await responses(test.id);
    return {
      ...links,
      report: {
        points,
        target: JSON.parse(test.target) as Target,
        recap:
          test.recap?.includes(" Design test · ") && test.recap_count === points.length ? test.recap : null,
      },
      submitted: false,
    };
  }
  const { db } = await getPayloadClient();
  const [row] = await db.drizzle.all(
    sql`SELECT 1 FROM play_clicks WHERE card_id=${test.id} AND visitor=${digest(visitor)}`,
  );
  return { ...links, submitted: !!row, report: null };
}

export async function sendClick(slug: string, visitor: string, p: Point, note: string, english: string) {
  if (
    !validKey(visitor) ||
    !isPoint(p) ||
    typeof note !== "string" ||
    typeof english !== "string" ||
    note.length > 700 ||
    english.length > 700 ||
    (!note.trim() && english.trim())
  )
    return { error: "Check your click and note." };
  if (limited()) return { error: "Too many responses. Try again in a minute." };
  const test = await lookup(slug);
  if (!test) return unavailable;
  const { db } = await getPayloadClient();
  const hit = Number(contains(JSON.parse(test.target), p));
  // Only the first confirmed response from a browser is counted. A retry is idempotent.
  await db.drizzle.run(sql`INSERT INTO play_clicks(card_id,visitor,x,y,hit,note,english)
    VALUES(${test.id},${digest(visitor)},${p.x},${p.y},${hit},${note.trim()},${english.trim()})
    ON CONFLICT(card_id,visitor) DO NOTHING`);
  return { error: "" };
}

export async function summarizeTest(slug: string, owner: string) {
  const test = await lookup(slug);
  if (!test || !validKey(owner) || test.owner !== digest(owner)) return unavailable;
  const points = await responses(test.id);
  const { hits, total } = stats(points);
  if (!total) return { error: "Wait for a first click." };
  if (test.recap?.includes(" Design test · ") && test.recap_count === total) return { text: test.recap };
  if (limited(true)) return { error: "Try again in a minute." };
  try {
    const notes = points
      .filter((p) => p.note)
      .slice(0, 30)
      .map((p) => ({ hit: !!p.hit, note: p.english || p.note }));
    const text = await summarizeFeedback(
      { task: test.task, total, hits, notes },
      process.env.SARVAM_API_KEY?.trim() || "",
    );
    const { db } = await getPayloadClient();
    await db.drizzle.run(
      sql`UPDATE playtests SET recap=${text},recap_count=${total} WHERE card_id=${test.id}`,
    );
    return { text };
  } catch (error) {
    return {
      error: error instanceof ToolError ? error.message : "Couldn’t summarize. Your results are saved.",
    };
  }
}
