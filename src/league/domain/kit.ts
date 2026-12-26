export type Moment = { title: string; story: string; detail: string; source?: string; link?: string };
export type Profile = { project: string; credit: string; stack: string; repo: string; demo: string };
export function manualKit(profile: Profile, items: Moment[]) {
  const at = (title: string) => items.find((i) => i.title === title);
  const line = (title: string) => [at(title)?.story, at(title)?.detail].filter(Boolean).join(" ");
  const project = profile.project || "[Project name]";
  const demo = profile.demo || "[Add demo URL]";
  const kickoff = line("Liftoff") || items[0]?.story || "[Introduce your project]";
  const change = line("Code crafter") || line("Victory lap") || "[Explain the feature]";
  const result = line("Finish line") || "[Describe what a visitor can try]";
  return [
    ["Project description", project + "\n\n" + kickoff],
    ["Problem", at("Liftoff")?.detail || "[Who has this problem and when?]"],
    ["Inspiration", line("Backstage") || "[What inspired you?]"],
    ["Challenges", line("Bug hunter") || "[Which approach failed?]"],
    ["Technologies", profile.stack || "[List the tools you used]"],
    [
      "Contributions",
      [profile.credit, line("Team spirit")].filter(Boolean).join("\n\n") || "[Credit contributors]",
    ],
    ["Lessons", line("Bright idea") || "[What changed your mind?]"],
    [
      "README",
      "# " +
        project +
        "\n\n" +
        kickoff +
        "\n\n### Try it\n\n" +
        demo +
        "\n\n### Run locally\n\n[Add prerequisites, setup and launch commands]",
    ],
    [
      "Demo script",
      "0–10s · Show the problem. " +
        kickoff +
        "\n\n10–35s · Walk through the change. " +
        change +
        "\n\n35–60s · Show the result. " +
        result,
    ],
    [
      "Two-minute pitch",
      [
        "0–20s · " + kickoff,
        "20–50s · " + change,
        "50–80s · " + (line("Bug hunter") || "[Explain a challenge]"),
        "80–105s · " + (line("Victory lap") || "[Show a result]"),
        "105–120s · " + result,
      ].join("\n\n"),
    ],
    ["LinkedIn", [project, kickoff, change, result, demo].join("\n\n")],
    ["X thread", items.map((m, i) => i + 1 + "/" + items.length + " " + m.story).join("\n\n")],
  ]
    .map(([name, value]) => "## " + name + "\n\n" + value)
    .join("\n\n");
}

export function documents(profile: Profile, items: Moment[], text: string) {
  const files: Record<string, string> = {
    "submission.md": text,
    "build-log.md": items
      .map((m) => ["## " + m.title, m.story, m.detail, m.source, m.link].filter(Boolean).join("\n\n"))
      .join("\n\n"),
    "links.txt": [profile.repo, profile.demo, ...items.flatMap((m) => [m.source, m.link])]
      .filter(Boolean)
      .join("\n"),
  };
  const names: Record<string, string> = {
    readme: "README.md",
    "demo script": "demo-script.md",
    "two-minute pitch": "pitch.md",
    linkedin: "linkedin.txt",
    "x thread": "x-thread.txt",
  };
  for (const part of text.split(/^## /m)) {
    const [name, ...lines] = part.split("\n");
    const path = names[name.trim().toLowerCase()];
    if (typeof path === "string" && lines.join("").trim()) files[path] = lines.join("\n").trim();
  }
  return files;
}
