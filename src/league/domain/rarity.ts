import { tags } from "./tags.mjs";
import type { Idea, IdeaId } from "./ideas";

/** What a writer has entered for one pack. Shared by the browser studio and the server. */
export type Draft = {
  story: string;
  detail: string;
  question?: string;
  post?: string;
  eventMode?: boolean;
  previousPost?: string;
  source?:string;
  challenge?: import("./playtest").Challenge;
};

export const tiers = ["Common", "Rare", "Holo", "Legendary"] as const;
export type Tier = (typeof tiers)[number];

// Each trait mirrors a writing habit from the research guide, so a rarer card is also a clearer post.
export const traits = [
  {
    id: "story",
    name: "Story",
    goal: "Answer the follow-up in your own words",
    why: "A why or a what’s-next turns a status update into a story people can follow.",
  },
  {
    id: "specific",
    name: "Specific",
    goal: "Use a standalone number outside hashtags",
    why: "“3 libraries”, “59:59” or “2 a.m.” are easier to picture than “a while”.",
  },
  {
    id: "invite",
    name: "Invite",
    goal: "Ask a question with 3+ words ending in ?",
    why: "A genuine question gives people an easy reason to reply.",
  },
  {
    id: "tight",
    name: "Tight",
    goal: "Land between 120 and 280 characters",
    why: "Short enough for a standard X post and readable in a few seconds.",
  },
] as const;
export type TraitId = (typeof traits)[number]["id"];
export const traitIds = traits.map((trait) => trait.id);

export const glyphs: Record<Tier, string> = {
  Common: "●",
  Rare: "◆",
  Holo: "✦",
  Legendary: "★",
};

export { tags };

export function composePost(idea: Idea, draft: Draft) {
  return [idea.hook, draft.story.trim(), draft.detail.trim(), draft.question?.trim(), tags]
    .filter(Boolean)
    .join("\n\n");
}

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

// A number counts when it stands on its own: "3 libraries", "59:59", "2 a.m." — not "v2" or a hashtag.
const withoutTags = (text: string) => text.replace(/[#@＃][\p{L}\p{N}_]+/gu, " ");
const realNumber = /(?<![\p{L}\p{N}_])\d+(?![\p{L}\p{N}_])/u;

export function evaluate(idea: Idea, draft: Draft) {
  const story = draft.story.trim();
  const detail = draft.detail.trim();
  const question = (draft.question ?? "").trim();
  const length = composePost(idea, draft).length;
  const passed: Record<TraitId, boolean> = {
    story:
      detail.length >= 12 &&
      normalize(detail) !== normalize(story) &&
      normalize(detail) !== normalize(idea.detail),
    specific: realNumber.test(withoutTags(`${story} ${detail}`)),
    invite: question.endsWith("?") && (withoutTags(question).match(/\p{L}+/gu)?.length ?? 0) >= 3,
    tight: story.length > 0 && length >= 120 && length <= 280,
  };
  const earned = traits.filter((trait) => passed[trait.id]).map((trait) => trait.id);
  const level = Math.max(0, earned.length - 1);
  const tier = tiers[level];
  const next = tiers[level + 1];
  const needed = next ? Math.max(1, level + 2 - earned.length) : 0;
  return { earned, tier, next, needed, length };
}

export type Pattern = "rings" | "checks" | "burst" | "grid" | "dots" | "stripes";

export const looks: Record<IdeaId, { color: string; riso: string; pattern: Pattern }> = {
  kickoff: { color: "#7d8dff", riso: "#ff5b37", pattern: "rings" },
  bug: { color: "#c8f24f", riso: "#2f46f5", pattern: "checks" },
  idea: { color: "#ffd43b", riso: "#2f46f5", pattern: "burst" },
  win: { color: "#ff6a43", riso: "#2f46f5", pattern: "burst" },
  update: { color: "#68dfc2", riso: "#ff5b37", pattern: "grid" },
  team: { color: "#ffa0d2", riso: "#2f46f5", pattern: "dots" },
  coffee: { color: "#bba8ff", riso: "#ff5b37", pattern: "stripes" },
  demo: { color: "#ffa23a", riso: "#2f46f5", pattern: "checks" },
};
