"use server";

import { repository, parseActivity, type Activity } from "../domain/github";
export async function loadRepository(value: string) {
  const repo = repository(value);
  if (!repo) return { error: "Use a public github.com/owner/project URL or owner/project." };
  const endpoints = [
    ["commit", "commits"],
    ["pull", "pulls"],
    ["release", "releases"],
  ] as const;
  const failed: string[] = [];
  const results = await Promise.all(
    endpoints.map(async ([kind, path]) => {
      try {
        const endpoint = (repoPath: string) =>
          fetch(
            "https://api.github.com/" +
              repoPath +
              "/" +
              path +
              "?per_page=8" +
              (kind === "pull" ? "&state=all&sort=updated" : ""),
            {
              next: { revalidate: 300 },
              redirect: "manual",
              signal: AbortSignal.timeout(12000),
              headers: { "User-Agent": "PostQuest-public-activity", Accept: "application/vnd.github+json" },
            },
          );
        let r = await endpoint("repos/" + repo);
        // Moved projects redirect to GitHub's immutable numeric repository ID.
        // Only take the number, never fetch a supplied URL.
        const moved =
          r.status === 301 &&
          /^https:\/\/api\.github\.com\/repositories\/(\d+)\//.exec(r.headers.get("location") || "");
        if (moved) r = await endpoint("repositories/" + moved[1]);
        if (!r.ok) {
          failed.push(path + " (" + r.status + ")");
          return [];
        }
        const rows = await r.json();
        const canonical = moved && repository(rows?.[0]?.html_url?.split("/").slice(3, 5).join("/"));
        return parseActivity(kind, rows, canonical || repo);
      } catch {
        failed.push(path);
        return [];
      }
    }),
  );
  const entries: Activity[] = results.flat().sort((a, b) => b.date.localeCompare(a.date));
  if (!entries.length)
    return {
      error: failed.length
        ? "GitHub could not load public activity. Check the repository and rate limit. " + failed.join(", ")
        : "No commits, pull requests or releases yet.",
    };
  const canonical = entries[0].url.split("/").slice(3, 5).join("/");
  return { repo: canonical, entries, warning: failed.length ? "Couldn’t load " + failed.join(", ") : "" };
}
