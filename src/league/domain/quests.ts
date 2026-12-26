import { ideas, type IdeaId } from "./ideas";

export const quests: Record<IdeaId, { title: string; task: string }> = {
  kickoff: { title: "Liftoff", task: "Introduce your project" },
  bug: { title: "Bug hunter", task: "Tell the story of a fix" },
  idea: { title: "Bright idea", task: "Share a breakthrough" },
  win: { title: "Victory lap", task: "Celebrate a small win" },
  update: { title: "Code crafter", task: "Show your latest change" },
  team: { title: "Team spirit", task: "Give a teammate credit" },
  coffee: { title: "Backstage", task: "Go behind the scenes" },
  demo: { title: "Finish line", task: "Share your live demo" },
};

/** Pack order used for numbering (01–08), the binder and the season schedule. */
export const board = (Object.keys(quests) as IdeaId[]).map(
  (id) => ideas.find((idea) => idea.id === id)!,
);

export const questIds = board.map((idea) => idea.id);

export const questOptions = board.map((idea) => ({
  label: `${quests[idea.id].title} · ${idea.title}`,
  value: idea.id,
}));

export function ideaFor(id: string) {
  return board.find((idea) => idea.id === id);
}

export function cardNumber(id: IdeaId) {
  return String(questIds.indexOf(id) + 1).padStart(2, "0");
}
