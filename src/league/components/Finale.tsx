"use client";

import { useEffect, useState, useRef } from "react";
import { Download, Sparkles, Film } from "lucide-react";
import { useSession } from "../client/session";
import { useSeasonEntries } from "./SeasonCard";
import { quests } from "../domain/quests";
import { download } from "../client/device";
import { manualKit, documents, type Profile, type Moment } from "../domain/kit";
import { languages } from "@/sarvam/catalog.mjs";
import { requestTool } from "@/sarvam/client/useTool";
import { validLink } from "../domain/event";
import type { Chapter } from "../client/movie";
import type { IdeaId } from "../domain/ideas";

import { savedRules } from "./Workshop";
import type { Tab } from "./FinaleLinks";
function read(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}") || {};
  } catch {
    return {};
  }
}
function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  download(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function Finale({ tab }: { tab: Tab }) {
  const entries = useSeasonEntries();
  const session = useSession();
  const [rules] = useState(savedRules);
  const [includeRules, setIncludeRules] = useState(false);
  const isKit = tab === "kit";
  const [profile, setProfile] = useState<Profile>(() => {
    const log = read("postquest:sarvam-log"),
      stored = read("postquest:project");
    let repo = log.repo || "";
    try {
      repo = repo || localStorage.getItem("postquest:repo") || "";
    } catch {}
    return {
      project: "",
      credit: session.team?.name || session.handle || "",
      stack: "",
      demo: log.demo || "",
      repo,
      ...stored,
    };
  });
  const [text, setText] = useState(() => (read("postquest:kit").draft as string) || "");
  const [lines, setLines] = useState<Partial<Record<IdeaId, string>>>({});
  const [language, choose] = useState("en-IN");
  const [voice, narrate] = useState(true);
  const [busy, wait] = useState("");
  const [error, warn] = useState("");
  const [movie, setMovie] = useState("");
  const [format, setFormat] = useState("mp4");
  const [last, undo] = useState<string | null>(null);
  const control = useRef<AbortController | null>(null);
  useEffect(() => () => control.current?.abort(), []);
  useEffect(
    () => () => {
      if (movie) URL.revokeObjectURL(movie);
    },
    [movie],
  );
  const project = profile.project.trim() || "My hackathon";
  const credit = profile.credit.trim() || "Hackathon builder";
  const chapters: Chapter[] = entries.map(({ idea, tier }) => {
    const draft = session.pulls[idea.id]!;
    const excerpt = draft.story.trim().split(/(?<=[.!?])\s/)[0];
    return {
      idea,
      tier,
      draft,
      line:
        lines[idea.id] ?? (excerpt.length > 84 ? excerpt.slice(0, 81).replace(/\s+\S*$/, "") + "…" : excerpt),
      picture: session.art[idea.id],
      before: session.before[idea.id],
    };
  });
  const moments: Moment[] = chapters.map(({ idea, draft }) => ({
    title: quests[idea.id].title,
    story: draft.story,
    detail: draft.detail,
    source: draft.source,
    link: session.links[idea.id] ? location.origin + "/card/" + session.links[idea.id] : undefined,
  }));
  function store(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      warn("Browser storage is full. Download a copy before closing.");
    }
  }
  function update(field: keyof Profile, value: string) {
    const next = { ...profile, [field]: value };
    setProfile(next);
    store("postquest:project", next);
    setMovie("");
  }
  function write(value: string) {
    setText(value);
    store("postquest:kit", { draft: value });
  }
  function replace(value: string) {
    undo(text);
    write(value);
  }
  const invalid = !!(
    (profile.repo && !validLink(profile.repo, true)) ||
    (profile.demo && !validLink(profile.demo))
  );
  async function run(job: "kit" | "recap" | "movie" | "zip") {
    warn("");
    wait("Preparing…");
    const controller = new AbortController();
    control.current = controller;
    const signal = controller.signal;
    try {
      if (job === "kit" || job === "recap") {
        wait(job === "kit" ? "Writing your kit…" : "Writing captions…");
        const notes = moments.map(({ title, story, detail }) => ({ title, story, detail }));
        const result = await requestTool(
          job,
          {
            text: JSON.stringify({ project, credit, stack: profile.stack, cards: notes }),
            language,
            count: String(entries.length),
          },
          signal,
        );
        if (result.kind === "text") replace(result.text);
        if (result.kind === "script") {
          setLines(Object.fromEntries(entries.map(({ idea }, i) => [idea.id, result.lines[i]])));
          setMovie("");
        }
      } else if (job === "zip") {
        const { zipSync, strToU8 } = await import("fflate");
        const parts = documents(profile, moments, text);
        const files: Record<string, Uint8Array> = {};
        for (const [path, body] of Object.entries(parts)) files[path] = strToU8(body);
        if (includeRules && rules.length)
          files["requirements.md"] = strToU8(
            "# Rulebook review\n\n" +
              rules
                .map(
                  (r) =>
                    "- [" +
                    (r.done ? "x" : " ") +
                    "] " +
                    r.label.replace(/[<>\[\]\r\n]/g, " ") +
                    " (page " +
                    r.page +
                    ")",
                )
                .join("\n"),
          );
        const bytes = zipSync(files);
        saveFile(new Blob([new Uint8Array(bytes)], { type: "application/zip" }), "postquest-submission.zip");
      } else {
        const { renderMovie } = await import("../client/movie");
        const video = await renderMovie({ chapters, credit, project }, language, voice, wait, signal);
        signal.throwIfAborted();
        setFormat(video.type.split("/")[1]);
        setMovie(URL.createObjectURL(video));
      }
    } catch (e) {
      if (!signal.aborted) warn(e instanceof Error ? e.message : "Please try again.");
    } finally {
      wait("");
    }
  }
  const input = (key: keyof Profile, label: string, placeholder: string, maxLength = 64) => (
    <label>
      {label}
      <input
        type={key === "demo" || key === "repo" ? "url" : "text"}
        maxLength={maxLength}
        value={profile[key]}
        placeholder={placeholder}
        onChange={(e) => update(key, e.target.value)}
      />
    </label>
  );
  return (
    <>
      <div className="studio-kicker">Build League · {entries.length} of 8 collected</div>
      <h2 id="dialog-heading">{isKit ? "Submission kit" : "Recap movie"}</h2>
      <p>
        {isKit
          ? "Turn the cards in your binder into editable hackathon materials."
          : "Make a vertical film from your pulled cards. A full set runs for about 37 seconds."}
      </p>
      <div className="finale-grid">
        <fieldset disabled={!!busy} className="finale-fields">
          {input("project", "Project name", "My hackathon", 42)}
          {input("credit", "Builder or team", "Name for the credits", 54)}
          {isKit ? (
            <>
              {input("stack", "Technologies used", "Tools you actually used", 300)}
              {input("repo", "Public repository", "https://github.com/owner/project", 300)}
              {input("demo", "Live demo", "https://…", 300)}
              {invalid && (
                <p className="sv-error">Check the repository and HTTPS demo links before exporting.</p>
              )}
            </>
          ) : (
            <>
              <label>
                Narration language
                <select
                  value={language}
                  onChange={(e) => {
                    choose(e.target.value);
                    setMovie("");
                  }}
                >
                  {Object.entries(languages).map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="finale-check">
                <input
                  type="checkbox"
                  checked={voice}
                  onChange={(e) => {
                    narrate(e.target.checked);
                    setMovie("");
                  }}
                />
                Include Bulbul narration
              </label>
              <p>
                Write captions in your chosen language or generate them below. Speech uses the captions as
                written.
              </p>
            </>
          )}
          <button className="ink-button" onClick={() => run(tab === "kit" ? "kit" : "recap")}>
            <Sparkles size={17} />
            {isKit ? "Generate submission kit" : "Write movie script"}
          </button>
          <small>
            Sarvam 105B receives your project name, credits, technologies and pulled card answers.{" "}
            {isKit
              ? "Review facts and fill in any gaps before sharing."
              : "Bulbul receives captions when narration is on. Images stay on this device."}
          </small>
          {isKit && (
            <button className="line-button" onClick={() => replace(manualKit(profile, moments))}>
              Build offline draft
            </button>
          )}
        </fieldset>
        <div className="finale-content">
          {isKit ? (
            <>
              <label>
                Submission draft
                <textarea
                  rows={15}
                  placeholder="Generate or write a draft. Edits are saved in this browser."
                  value={text}
                  disabled={!!busy}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <div className="sv-row">
                {last !== null && (
                  <button
                    disabled={!!busy}
                    className="text-link"
                    onClick={() => {
                      write(last);
                      undo(null);
                    }}
                  >
                    Undo generation
                  </button>
                )}
                <button
                  className="line-button"
                  disabled={!text.trim() || !!busy}
                  onClick={() => saveFile(new Blob([text], { type: "text/markdown" }), "submission.md")}
                >
                  Save Markdown
                </button>
                <button
                  className="tomato"
                  disabled={invalid || !text.trim() || !!busy}
                  onClick={() => run("zip")}
                >
                  <Download size={16} />
                  Download ZIP
                </button>
              </div>
              {!!rules.length && (
                <label style={{ display: "flex", alignItems: "center" }}>
                  <input
                    type="checkbox"
                    checked={includeRules}
                    onChange={(e) => setIncludeRules(e.target.checked)}
                  />
                  Include my rulebook checklist in the ZIP
                </label>
              )}
              <small>
                Includes your draft, build log, public source links and any sections headed README, Demo
                script, Two-minute pitch, LinkedIn or X thread. Check local URLs before submitting.
              </small>
            </>
          ) : (
            <>
              {movie && (
                <video className="reel-player" aria-label="Movie preview" controls playsInline src={movie} />
              )}
              <div className="scene-list">
                {chapters.map(({ idea, line, picture, tier }, index) => (
                  <label key={idea.id}>
                    <span>
                      {String(index + 1).padStart(2, "0")} · {quests[idea.id].title} · {tier}
                    </span>
                    <div>
                      {picture && <i style={{ backgroundImage: 'url("' + picture + '")' }} />}
                      <textarea
                        rows={2}
                        dir="auto"
                        aria-label={quests[idea.id].title + " caption"}
                        maxLength={180}
                        disabled={!!busy}
                        value={line}
                        onChange={(e) => {
                          setLines({ ...lines, [idea.id]: e.target.value });
                          setMovie("");
                        }}
                      />
                    </div>
                  </label>
                ))}
              </div>
              <div className="sv-row">
                <button
                  className="tomato"
                  disabled={!!busy || chapters.some((s) => !s.line.trim())}
                  onClick={() => run("movie")}
                >
                  <Film size={17} />
                  Render movie
                </button>
                {movie && (
                  <a href={movie} download={"postquest-recap." + format} className="line-button">
                    <Download size={16} />
                    Download {format.toUpperCase()}
                  </a>
                )}
              </div>
              <small>
                720 × 1280 · MP4 on supported browsers, WebM fallback. Keep this panel open until you save
                your movie.
              </small>
            </>
          )}
          {busy && (
            <div className="sv-row" role="status">
              {busy}
              <button className="text-link" onClick={() => control.current?.abort()}>
                Cancel
              </button>
            </div>
          )}
          {error && (
            <p role="alert" className="sv-error">
              {error}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
