import type { IdeaId } from "./ideas";
export type Activity = {
  title: string;
  kind: "commit" | "pull" | "release";
  url: string;
  date: string;
  author: string;
  pack: IdeaId;
  prompt: string;
};
export function repository(value: unknown) {
  if (typeof value !== "string" || value.length > 180) return null;
  const match = /^(?:https:\/\/github\.com\/)?([a-z0-9][a-z0-9-]{0,38})\/([a-z0-9_.-]{1,100})\/?$/i.exec(
    value.trim(),
  );
  if (!match) return null;
  const name = match[2].replace(/\.git$/i, "");
  return !name || /^\.+$/.test(name) ? null : match[1] + "/" + name;
}
export function validSource(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 450) return false;
  const match =
    /^https:\/\/github\.com\/([^/]+\/[^/]+)\/(?:commit\/[0-9a-f]{40}|pull\/[1-9]\d*|releases\/tag\/[a-z0-9._~%+\/-]+)$/i.exec(
      value,
    );
  if (!match || !repository(match[1])) return false;
  try {
    return new URL(value).href === value;
  } catch {
    return false;
  }
}
export function suggest(kind: Activity["kind"], title: string): Pick<Activity, "pack" | "prompt"> {
  if (kind === "release") return { pack: "demo", prompt: "What can someone try in this release?" };
  if (/\b(fix(?:es|ed)?|bug|crash|regression|revert|prevent)\b/i.test(title))
    return { pack: "bug", prompt: "What failed before this fix, and how did you check it?" };
  if (kind === "pull")
    return { pack: "team", prompt: "Who helped with this change, and what did you learn?" };
  if (/\b(test|pass|benchmark|performance)\b/i.test(title))
    return { pack: "win", prompt: "What did the test actually show?" };
  if (/\b(initial|bootstrap|scaffold)\b/i.test(title))
    return { pack: "kickoff", prompt: "Which problem made you start this project?" };
  return { pack: "update", prompt: "What changed for someone using the build?" };
}
export function parseActivity(kind: Activity["kind"], rows: unknown, repo: string): Activity[] {
  if (!Array.isArray(rows)) return [];
  const list: Activity[] = [];
  for (const item of rows.slice(0, 10)) {
    const url = item?.html_url;
    if (!validSource(url) || !url.toLowerCase().startsWith("https://github.com/" + repo.toLowerCase() + "/"))
      continue;
    const title = kind === "commit" ? item.commit?.message : item.title || item.name || item.tag_name;
    const date = item.commit?.author?.date || item.published_at || item.updated_at;
    if (typeof title !== "string" || typeof date !== "string" || !Number.isFinite(Date.parse(date))) continue;
    const line = title.split("\n")[0].slice(0, 160).trim();
    if (!line) continue;
    list.push({
      kind,
      title: line,
      url,
      date: date.slice(0, 10),
      author: String(item.author?.login || item.user?.login || "").slice(0, 40),
      ...suggest(kind, line),
    });
  }
  return list;
}
