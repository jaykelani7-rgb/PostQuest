"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, GitBranch, Mic, Undo2, Volume2 } from "lucide-react";
import { LiveInterview } from "./LiveInterview";
import { VoiceNote } from "@/sarvam/client/VoiceNote";
import { requestTool, useTool } from "@/sarvam/client/useTool";
import { languages } from "@/sarvam/catalog.mjs";
import { useSession } from "../client/session";
import { loadRepository } from "../server/github";
import { quests, board, ideaFor } from "../domain/quests";
import type { Activity } from "../domain/github";
import type { Draft } from "../domain/rarity";
import type { Idea, IdeaId } from "../domain/ideas";

type Answers = Pick<Draft, "story" | "detail" | "question">;
type Apply = (answers: Answers, id: IdeaId, source?: string) => void;
type Turn = { question: string; answer: string };

function ReviewDraft({
  initial,
  apply,
  label,
}: {
  initial: Answers;
  apply: (data: Answers) => void;
  label: string;
}) {
  const [draft, set] = useState(initial);
  return (
    <div className="build-review">
      <strong>Review the draft</strong>
      {(["story", "detail", "question"] as const).map((key, i) => (
        <label key={key}>
          {["Story", "Follow-up", "Reader question"][i]}
          <textarea
            rows={2}
            dir="auto"
            aria-label={"Draft " + key}
            maxLength={[240, 180, 110][i]}
            value={draft[key] || ""}
            onChange={(e) => set({ ...draft, [key]: e.target.value })}
          />
        </label>
      ))}
      <p>Check every claim. Applying this replaces the answers in the selected pack.</p>
      <button
        type="button"
        disabled={!draft.story.trim()}
        className="sv-primary"
        onClick={() => apply(draft)}
      >
        {label}
      </button>
    </div>
  );
}

function Interview({ idea, apply, judge }: { idea: Idea; apply: Apply; judge: boolean }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [prompt, ask] = useState<string>(
    judge ? "Who has this problem, and what can you show me working today?" : idea.question,
  );
  const [answer, write] = useState("");
  const [draft, review] = useState<Answers | null>(null);
  const [voice, showVoice] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [lang, setLang] = useState("en-IN");
  const task = useTool();
  const response = task.response?.result;
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  async function next() {
    const all = [...turns, { question: prompt, answer: answer.trim() }];
    wait(true);
    warn("");
    task.reset();
    const attempt = new AbortController();
    abort.current = attempt;
    try {
      const result = await requestTool(
        "interview",
        { text: JSON.stringify(all), turn: String(all.length), mode: judge ? "judge" : "interview" },
        attempt.signal,
      );
      if (result.kind === "draft")
        review({ story: result.story, detail: result.detail, question: result.question });
      if (result.kind === "text") {
        setTurns(all);
        ask(result.text);
        write("");
        showVoice(false);
      }
    } catch (e) {
      if (!attempt.signal.aborted) warn(e instanceof Error ? e.message : "Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="build-flow" aria-label="Packmaster interview">
      <div className="host-head">
        <span>
          <Bot size={32} />
        </span>
        <div>
          <b>Packmaster</b>
          <p>
            {judge ? "Judge practice" : "Short interview"} · {turns.length + 1} of 3
          </p>
        </div>
      </div>
      {turns.map((turn, i) => (
        <details key={i}>
          <summary>{turn.question}</summary>
          <p dir="auto">{turn.answer}</p>
        </details>
      ))}
      {draft ? (
        <>
          <ReviewDraft initial={draft} label="Use interview draft" apply={(data) => apply(data, idea.id)} />
          <button type="button" onClick={() => review(null)}>
            Back to answers
          </button>
        </>
      ) : (
        <>
          {!turns.length && <LiveInterview judge={judge} pack={idea.id} question={prompt} review={review} />}
          <strong dir="auto">{prompt}</strong>
          <div className="sv-row">
            <select
              aria-label="Interviewer voice language"
              value={lang}
              onChange={(e) => {
                setLang(e.target.value);
                task.reset();
              }}
            >
              {Object.entries(languages).map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!!task.pending || busy}
              onClick={() => task.run("speak", { text: prompt, language: lang })}
            >
              <Volume2 size={16} />
              Hear question
            </button>
          </div>
          {response?.kind === "audio" && (
            <audio controls autoPlay src={"data:audio/mpeg;base64," + response.mp3} />
          )}
          <textarea
            disabled={busy}
            aria-label="Interview answer"
            maxLength={460}
            rows={3}
            placeholder="Tell me what happened…"
            dir="auto"
            value={answer}
            onChange={(e) => write(e.target.value)}
          />
          <button
            type="button"
            aria-expanded={voice}
            onClick={() => {
              showVoice(!voice);
              task.reset();
            }}
          >
            <Mic size={16} />
            Answer by voice
          </button>
          {voice && (
            <VoiceNote busy={busy || !!task.pending} send={(tool, file) => task.run(tool, { file })} />
          )}
          {task.pending && <p role="status">Processing…</p>}
          {response?.kind === "text" && (
            <div>
              <p dir="auto">{response.text}</p>
              <button
                type="button"
                onClick={() => {
                  write(response.text.slice(0, 460));
                  task.reset();
                }}
              >
                Use spoken answer
              </button>
            </div>
          )}
          {(error || task.error) && (
            <p role="alert" className="sv-error">
              {error || task.error}
            </p>
          )}
          <div className="sv-row">
            {!!turns.length && (
              <button
                disabled={busy}
                type="button"
                onClick={() => {
                  const t = turns.at(-1)!;
                  ask(t.question);
                  write(t.answer);
                  setTurns(turns.slice(0, -1));
                  task.reset();
                }}
              >
                Back
              </button>
            )}
            <button
              type="button"
              disabled={busy || !!task.pending || !answer.trim()}
              className="sv-primary"
              onClick={next}
            >
              {busy ? "Writing…" : turns.length === 2 ? "Create interview draft" : "Next question"}
            </button>
          </div>
          <p>
            Answers go to Sarvam 105B. Dictate and Saaras process voice only on request. Avoid secrets.
            Closing the interview clears the conversation.
          </p>
        </>
      )}
    </section>
  );
}

function Github({ idea, apply, locked }: { idea: Idea; apply: Apply; locked: (id: IdeaId) => boolean }) {
  const session = useSession();
  const [repo, setRepo] = useState("");
  const [options, show] = useState<Activity[]>([]);
  const [item, pick] = useState<Activity>();
  const [category, filter] = useState("all");
  const [context, write] = useState("");
  const [pack, choose] = useState<IdeaId>(idea.id);
  const [warning, warn] = useState("");
  const [busy, wait] = useState(false);
  const task = useTool();
  const result = task.response?.result;
  useEffect(() => {
    try {
      setRepo(
        localStorage.getItem("postquest:repo") ||
          JSON.parse(localStorage.getItem("postquest:sarvam-log") || "{}").repo ||
          "",
      );
    } catch {}
  }, []);
  async function load() {
    task.reset();
    wait(true);
    show([]);
    pick(undefined);
    warn("");
    filter("all");
    try {
      const data = await loadRepository(repo);
      if (!data.entries) {
        warn(data.error || "No activity yet.");
        return;
      }
      show(data.entries);
      warn(data.warning);
      try {
        localStorage.setItem("postquest:repo", "https://github.com/" + data.repo);
      } catch {}
    } catch {
      warn("Couldn’t load GitHub. Check the connection.");
    } finally {
      wait(false);
    }
  }
  const list = options.filter((row) => category === "all" || row.kind === category);
  return (
    <section className="build-flow" aria-label="GitHub activity">
      <strong>Find a change worth sharing</strong>
      <p>
        Read recent public activity without signing in. Only the entry you choose and your context go to
        Sarvam when you request a draft.
      </p>
      <input
        aria-label="Public GitHub repository"
        value={repo}
        placeholder="owner/repository"
        maxLength={180}
        disabled={busy}
        onChange={(e) => {
          setRepo(e.target.value);
          show([]);
          pick(undefined);
          task.reset();
        }}
      />
      <button type="button" disabled={busy || !repo.trim()} onClick={load}>
        {busy ? "Reading…" : "Load activity"}
      </button>
      {warning && (
        <p className="sv-error" role="alert">
          {warning}
        </p>
      )}
      {!!options.length && (
        <>
          <select
            aria-label="Activity type"
            value={category}
            onChange={(e) => {
              filter(e.target.value);
              pick(undefined);
              task.reset();
            }}
          >
            <option value="all">All recent activity</option>
            <option value="commit">Commits</option>
            <option value="pull">Pull requests</option>
            <option value="release">Releases</option>
          </select>
          <div className="gh-list">
            {!list.length && <p>No entries in this category.</p>}
            {list.map((row) => (
              <button
                key={row.url}
                type="button"
                aria-pressed={item === row}
                onClick={() => {
                  pick(row);
                  choose(locked(row.pack) ? idea.id : row.pack);
                  write("");
                  task.reset();
                }}
              >
                <small>
                  {row.date} · {row.kind} {row.author && "· @" + row.author}
                </small>
                {row.title}
              </button>
            ))}
          </div>
        </>
      )}
      {item && (
        <>
          <a href={item.url} className="pt-link" target="_blank" rel="noopener noreferrer">
            View selected change ↗
          </a>
          <strong>Suggested pack · {quests[item.pack].title}</strong>
          <select
            aria-label="Destination pack"
            value={pack}
            onChange={(e) => {
              choose(e.target.value as IdeaId);
              task.reset();
            }}
          >
            {board.map((entry) => (
              <option key={entry.id} value={entry.id} disabled={locked(entry.id)}>
                {quests[entry.id].title}
              </option>
            ))}
          </select>
          <label>
            {item.prompt}
            <textarea
              aria-label="Change context"
              value={context}
              rows={3}
              maxLength={460}
              onChange={(e) => {
                write(e.target.value);
                task.reset();
              }}
            />
          </label>
          <button
            type="button"
            disabled={!!task.pending || !context.trim() || locked(pack)}
            onClick={() =>
              task.run("github", {
                text: JSON.stringify({
                  title: item.title,
                  type: item.kind,
                  question: ideaFor(pack)?.question,
                  context,
                }),
              })
            }
          >
            {task.pending ? "Drafting…" : "Draft from GitHub"}
          </button>
          {task.error && (
            <p role="alert" className="sv-error">
              {task.error}
            </p>
          )}
          {result?.kind === "draft" && (
            <>
              <p>
                {session.drafts[pack]?.story && "This pack already has a draft. "}The card will include a
                public GitHub link. You can detach it before publishing.
              </p>
              <ReviewDraft
                initial={{ story: result.story, detail: result.detail, question: result.question }}
                label={"Use in " + quests[pack].title}
                apply={(data) => apply(data, pack, item.url)}
              />
            </>
          )}
        </>
      )}
    </section>
  );
}

export function BuildTools({
  judge,
  idea,
  draft,
  edit,
  select,
  locked,
}: {
  judge: boolean;
  idea: Idea;
  draft: Draft;
  edit: (next: Partial<Draft>) => void;
  select: (idea: Idea) => void;
  locked: (id: IdeaId) => boolean;
}) {
  const [mode, open] = useState(judge ? "talk" : "");
  const session = useSession();
  const [past, keep] = useState<Draft | null>(null);
  function apply(data: Answers, id: IdeaId, source?: string) {
    if (locked(id)) return;
    if (id === idea.id) {
      keep(draft);
      edit({ ...data, source: source || draft.source });
    } else {
      session.update({ ...session.drafts[id], ...data, source, post: undefined }, id);
      session.setLink(id, "");
      select(ideaFor(id)!);
    }
    open("");
  }
  return (
    <div className="sv-panel builder-tools">
      <div className="sv-row">
        <button
          type="button"
          aria-expanded={mode === "talk"}
          onClick={() => open(mode === "talk" ? "" : "talk")}
        >
          <Bot size={17} />
          Interview me
        </button>
        <button
          type="button"
          aria-expanded={mode === "git"}
          onClick={() => open(mode === "git" ? "" : "git")}
        >
          <GitBranch size={17} />
          From GitHub
        </button>
      </div>
      {mode === "talk" && <Interview judge={judge} idea={idea} apply={apply} />}
      {mode === "git" && <Github idea={idea} apply={apply} locked={locked} />}
      {draft.source && (
        <div className="sv-row">
          <a className="pt-link" href={draft.source} target="_blank" rel="noopener noreferrer">
            GitHub source ↗
          </a>
          <button type="button" onClick={() => edit({ source: undefined })}>
            Detach link
          </button>
        </div>
      )}
      {past && !mode && (
        <button
          type="button"
          className="sv-undo"
          onClick={() => {
            edit({ story: past.story, detail: past.detail, question: past.question, source: past.source });
            keep(null);
          }}
        >
          <Undo2 size={15} />
          Undo draft
        </button>
      )}
    </div>
  );
}
