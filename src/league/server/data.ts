import { sql } from "@payloadcms/db-sqlite";
import { publicTest } from "./playtests";
import { unstable_cache } from "next/cache";
import { findBySlug, getPayloadClient } from "@/lib/payload";
import type { Card, CardArt, Team } from "@/payload-types";
import type { IdeaId } from "../domain/ideas";
import type { Tier, TraitId } from "../domain/rarity";

export type SeasonPack = { quest: IdeaId; moment: string; opensAt: string | null; cue: string | null };
export type Season = { name: string; packs: SeasonPack[] };

export type PublicCard = {
  source?: string | null;
  test?: { task: string; fix: boolean } | null;
  slug: string;
  quest: IdeaId;
  story: string;
  detail: string;
  question: string;
  handle: string;
  tier: Tier;
  traits: TraitId[];
  art: { pair: boolean; url: string; width: number; height: number; alt: string } | null;
  team: { slug: string; name: string } | null;
  createdAt: string;
};

function toPublicCard(card: Card): PublicCard {
  const art = typeof card.art === "object" && card.art ? (card.art as CardArt) : null;
  const team = typeof card.team === "object" && card.team ? (card.team as Team) : null;
  return {
    slug: card.slug,
    quest: card.quest as IdeaId,
    story: card.story,
    detail: card.detail ?? "",
    question: card.question ?? "",
    handle: card.handle ?? "",
    tier: (card.tier as Tier) ?? "Common",
    traits: (card.traits ?? []) as TraitId[],
    art: art?.url
      ? {
          pair: !!art.filename?.startsWith("pair-"),
          url: art.url,
          width: art.width ?? 920,
          height: art.height ?? 520,
          alt: art.alt,
        }
      : null,
    team: team ? { slug: team.slug, name: team.name } : null,
    createdAt: card.createdAt,
  };
}

/** Pack schedule, cached until an editor saves the Season global. */
export const getSeason = unstable_cache(
  async (): Promise<Season> => {
    const payload = await getPayloadClient();
    const season = await payload.findGlobal({ slug: "season", overrideAccess: false, depth: 0 });
    return {
      name: season.name,
      packs: (season.packs ?? []).map((pack) => ({
        quest: pack.quest as IdeaId,
        moment: pack.moment,
        opensAt: pack.opensAt ?? null,
        cue: pack.cue ?? null,
      })),
    };
  },
  ["season"],
  { tags: ["season"] },
);

export function getCard(slug: string) {
  return unstable_cache(
    async () => {
      const card = await findBySlug("cards", slug, { depth: 1 });
      if (!card) return null;
      const { db } = await getPayloadClient();
      const [source] = await db.drizzle.all<{ url: string }>(
        sql`SELECT url FROM card_sources WHERE card_id=${card.id}`,
      );
      return {
        ...toPublicCard(card),
        source: source?.url ?? null,
        test: card.art ? await publicTest(card.id) : null,
      };
    },
    ["card", slug],
    { tags: [`card:${slug}`, "card-art", "card-teams"] },
  )();
}

export function getTeam(slug: string) {
  return unstable_cache(
    async () => {
      const team = await findBySlug("teams", slug, { depth: 0 });
      return team ? { id: team.id, slug: team.slug, name: team.name, createdAt: team.createdAt } : null;
    },
    ["team", slug],
    { tags: [`team:${slug}`] },
  )();
}

export function getTeamCards(id: Team["id"]) {
  return unstable_cache(
    async () => {
      const payload = await getPayloadClient();
      const { docs } = await payload.find({
        collection: "cards",
        overrideAccess: false,
        where: { team: { equals: id } },
        depth: 1,
        pagination: false,
        sort: "-createdAt",
      });
      return docs.map(toPublicCard);
    },
    ["team-cards", String(id)],
    { tags: [`team-cards:${id}`, "card-art", "card-teams"] },
  )();
}
