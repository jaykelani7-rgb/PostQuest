"use server";

import { validSource } from "../domain/github";
import sharp from "sharp";
import path from "node:path";
import { cardArtDir } from "@/lib/storage";
import { validChallenge, stats, resultLine } from "../domain/playtest";
import { digest, lookup, responses, validKey, type Setup } from "./playtests";
import { findBySlug, getPayloadClient } from "@/lib/payload";
import type { CardArt } from "@/payload-types";
import { funnelStepIds, type FunnelStep } from "../domain/funnel";
import { questIds, quests } from "../domain/quests";
import { tiers, type Tier } from "../domain/rarity";
import { isSealed, linkCode, submission } from "./submissions";
import type { IdeaId } from "../domain/ideas";

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

export async function trackStep(input: {
  step: FunnelStep;
  visitor: string;
  quest?: IdeaId;
  tier?: Tier;
  team?: string;
}): Promise<Result<{}>> {
  if (
    !input ||
    !funnelStepIds.includes(input.step) ||
    typeof input.visitor !== "string" ||
    !/^[a-z0-9]{8,40}$/.test(input.visitor) ||
    (input.team !== undefined && (typeof input.team !== "string" || !/^[a-z0-9-]{1,80}$/.test(input.team)))
  ) {
    return { ok: false, error: "Invalid event." };
  }
  try {
    const payload = await getPayloadClient();
    const team = input.team ? await findBySlug("teams", input.team, { depth: 0 }) : null;
    await payload.create({
      collection: "funnel-events",
      ...submission,
      data: {
        step: input.step,
        visitor: input.visitor,
        quest: input.quest && questIds.includes(input.quest) ? input.quest : undefined,
        tier: input.tier && tiers.includes(input.tier) ? input.tier : undefined,
        team: team?.id,
      },
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not record event." };
  }
}

export async function startTeam(name: string): Promise<Result<{ team: { slug: string; name: string } }>> {
  const trimmed = typeof name === "string" ? name.replace(/\s+/g, " ").trim() : "";
  if (trimmed.length < 2 || trimmed.length > 48) {
    return { ok: false, error: "Team names need 2 to 48 characters." };
  }
  try {
    const payload = await getPayloadClient();
    const prefix = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const team = await payload.create({
      collection: "teams",
      ...submission,
      data: { name: trimmed, slug: [prefix, linkCode()].filter(Boolean).join("-") },
    });
    return { ok: true, team: { slug: team.slug, name: team.name } };
  } catch {
    return { ok: false, error: "Couldn’t start that team. Try again." };
  }
}

function imageType(data: Buffer) {
  if (data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "image/png";
  if (data.subarray(0, 3).toString("hex") === "ffd8ff") return "image/jpeg";
  if (data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP")
    return "image/webp";
  return null;
}

// Store the two aligned frames as one upload. Existing cards remain single-frame images.
async function prepareArt(after: File, before?: File) {
  const frames = [];
  for (const file of before ? [before, after] : [after]) {
    const bytes = Buffer.from(await file.arrayBuffer());
    if (imageType(bytes) !== file.type) return null;
    const input = await sharp(bytes, { limitInputPixels: 16000000 })
      .rotate()
      .resize(920, 520)
      .flatten({ background: "#ffffff" })
      .png()
      .toBuffer();
    frames.push({ input, left: frames.length * 920, top: 0 });
  }
  return sharp({ create: { width: frames.length * 920, height: 520, channels: 3, background: "#fff" } })
    .composite(frames)
    .jpeg({ quality: 90 })
    .toBuffer();
}

export async function publishCard(form: FormData): Promise<Result<{ slug: string; tier: Tier }>> {
  if (!(form instanceof FormData)) return { ok: false, error: "Invalid card." };
  const values: Record<string, string> = {};
  for (const [key, max] of Object.entries({
    quest: 20,
    story: 240,
    detail: 180,
    question: 110,
    handle: 28,
    team: 80,
  })) {
    const value = form.get(key) ?? "";
    if (typeof value !== "string" || value.length > max) return { ok: false, error: "Invalid " + key + "." };
    values[key] = value.trim();
  }
  let { story, detail, question, handle, team } = values;
  const quest = values.quest as IdeaId;
  if (!questIds.includes(quest) || !story)
    return { ok: false, error: "Choose a pack and answer the first question." };
  if (team && !/^[a-z0-9-]{1,80}$/.test(team)) return { ok: false, error: "Invalid team." };
  const source = form.get("source");
  if (source !== null && !validSource(source)) return { ok: false, error: "Check the GitHub link." };
  const art = form.get("art");
  let before = form.get("before");
  if (before && !art) return { ok: false, error: "Choose an after screenshot too." };
  for (const file of [art, before]) {
    if (file !== null && (!(file instanceof File) || !file.size || file.size > 1_500_000)) {
      return { ok: false, error: "Each screenshot must be under 1.5 MB." };
    }
  }
  try {
    const payload = await getPayloadClient();
    let setup: Setup | undefined;
    if (form.has("challenge") || form.has("parent")) {
      const key = form.get("owner");
      const raw = form.get("challenge");
      const challenge = typeof raw === "string" && raw.length <= 1000 ? JSON.parse(raw) : null;
      if (!validKey(key) || !validChallenge(challenge) || !(art instanceof File))
        return { ok: false, error: "Add a screenshot, a test question and a target." };
      setup = { owner: digest(key), task: challenge.task, target: challenge.target, parent: null };
      if (form.has("parent")) {
        const parent = form.get("parent"),
          secret = form.get("parentKey");
        const test = typeof parent === "string" ? await lookup(parent) : null;
        if (!test || !validKey(secret) || test.owner !== digest(secret) || test.next)
          return { ok: false, error: "This playtest is unavailable or already has a follow-up." };
        const result = stats(await responses(test.id));
        if (!result.total)
          return { ok: false, error: "Wait for your first response to unlock a Community Fix." };
        const source = await findBySlug("cards", String(parent), { depth: 1 });
        const old = source?.art;
        if (
          !source ||
          source.quest !== quest ||
          !old ||
          typeof old !== "object" ||
          !old.filename ||
          !/^([a-z0-9_-]+)\.jpg$/i.test(old.filename)
        )
          return { ok: false, error: "Original screenshot unavailable." };
        const frame = await sharp(path.join(cardArtDir, old.filename))
          .extract({ left: old.filename.startsWith("pair-") ? 920 : 0, top: 0, width: 920, height: 520 })
          .jpeg({ quality: 94 })
          .toBuffer();
        before = new File([new Uint8Array(frame)], "before.jpg", { type: "image/jpeg" });
        setup.parent = test.id;
        detail = resultLine(result);
        handle = source.handle || "";
        team = typeof source.team === "object" && source.team ? source.team.slug : "";
        question = "Try the updated version.";
      }
    }
    const season = await payload.findGlobal({ slug: "season", depth: 0, overrideAccess: false });
    if (isSealed(season.packs, quest)) return { ok: false, error: "This pack is still sealed." };
    const deck = team ? await findBySlug("teams", team, { depth: 0 }) : null;
    if (team && !deck)
      return { ok: false, error: "This team no longer exists. Leave the team in your binder first." };
    let artId: CardArt["id"] | undefined;
    const slug = linkCode();
    if (art instanceof File) {
      const pair = before instanceof File;
      const jpeg = await prepareArt(art, before instanceof File ? before : undefined).catch(() => null);
      if (!jpeg) return { ok: false, error: "Unable to read the screenshots. Use PNG, JPEG or WebP." };
      const upload = await payload.create({
        collection: "card-art",
        ...submission,
        data: {
          alt: `${pair ? "Before and after screenshots" : "Build screenshot"} on a ${quests[quest].title} card`,
        },
        file: {
          data: jpeg,
          mimetype: "image/jpeg",
          name: `${pair ? "pair" : "card"}-${slug}.jpg`,
          size: jpeg.length,
        },
      });
      artId = upload.id;
    }
    const card = await payload.create({
      collection: "cards",
      ...submission,
      context: { ...submission.context, testSetup: setup, source },
      data: { slug, quest, story, detail, question, handle, art: artId, team: deck?.id },
    });
    return { ok: true, slug: card.slug, tier: card.tier ?? "Common" };
  } catch {
    return { ok: false, error: "Couldn’t publish your card. Please try again." };
  }
}
