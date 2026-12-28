"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Crosshair, Mic, MousePointerClick, RefreshCw, Sparkles } from "lucide-react";
import { VoiceNote } from "@/sarvam/client/VoiceNote";
import { useTool } from "@/sarvam/client/useTool";
import { addTest, identities, rememberTest } from "../client/playtest";
import { dataUrlToFile, prepareScreenshot } from "../client/device";
import {
  stats,
  validChallenge,
  resultLine,
  type Point,
  type Challenge,
  type ResponsePoint,
} from "../domain/playtest";
import { playState, sendClick, summarizeTest } from "../server/playActions";
import { publishCard } from "../server/actions";
import type { PublicCard } from "../server/data";
import { arrow, coords, Outline, TargetEditor } from "./TargetEditor";

type LiveCard = PublicCard & { test: NonNullable<PublicCard["test"]>; art: NonNullable<PublicCard["art"]> };
type State = NonNullable<Awaited<ReturnType<typeof playState>>>;
type Report = NonNullable<State["report"]>;
const pos = (p: Point) => ({ left: p.x * 100 + "%", top: p.y * 100 + "%" });
const background = ({ art }: LiveCard) => ({
  backgroundImage: 'url("' + art.url + '")',
  backgroundSize: art.pair ? "200% 100%" : "100% 100%",
  backgroundPosition: "right center",
});

function Participate({ card, visitor, done }: { card: LiveCard; visitor: string; done: () => void }) {
  const [point, mark] = useState<Point | null>(null);
  const [cursor, move] = useState<Point | null>(null);
  const [note, write] = useState("");
  const [english, translate] = useState("");
  const [voice, record] = useState(false);
  const [error, warn] = useState("");
  const [busy, setBusy] = useState(false);
  const task = useTool();
  const result = task.response?.result;
  const suggestion = result?.kind === "text" ? result.text : "";
  const englishOnly = task.response?.tool === "translate" || task.response?.tool === "english";
  function edit(text: string) {
    write(text);
    translate("");
    task.reset();
  }
  async function send() {
    if (!point || busy) return;
    setBusy(true);
    try {
      const result = await sendClick(card.slug, visitor, point, note, english);
      if (result.error) warn(result.error);
      else done();
    } catch {
      warn("Couldn’t submit. Try again. Only your first response counts.");
    } finally {
      setBusy(false);
    }
  }
  const pin = point || cursor;
  return (
    <>
      <p>
        {point
          ? "Your first tap is marked. Submit to count it."
          : "Tap where you’d go first. You can also use arrow keys and Enter."}
      </p>
      <button
        type="button"
        disabled={!!point}
        className="pt-frame pt-click"
        style={background(card)}
        aria-label="Choose your first click"
        onKeyDown={(e) => {
          const next = arrow(e, cursor || { x: 0.5, y: 0.5 });
          if (next) move(next);
        }}
        onClick={(e) => {
          if (!point) mark(e.detail ? coords(e) : cursor || { x: 0.5, y: 0.5 });
        }}
      >
        {pin && <span className="pt-pin" style={pos(pin)} />}
      </button>
      {point && (
        <>
          <label>
            What did you expect? <small>Optional</small>
            <textarea
              aria-label="Feedback note"
              dir="auto"
              rows={3}
              maxLength={700}
              value={note}
              onChange={(e) => edit(e.target.value)}
              placeholder="I looked for a coupon near the total…"
            />
          </label>
          <div className="sv-row">
            <button
              type="button"
              aria-expanded={voice}
              onClick={() => {
                record(!voice);
                task.reset();
              }}
            >
              <Mic size={16} />
              Voice feedback
            </button>
            {note.trim() && (
              <button
                disabled={!!task.pending}
                onClick={() => task.run("translate", { language: "en-IN", text: note })}
              >
                Add English translation
              </button>
            )}
          </div>
          {voice && (
            <>
              <p>
                Dictate keeps your language. Saaras returns English. Use both for a bilingual note. The
                builder receives text only.
              </p>
              <VoiceNote busy={!!task.pending} send={(tool, file) => task.run(tool, { file })} />
            </>
          )}
          {task.pending && (
            <p role="status">
              Processing with Sarvam… <button onClick={task.reset}>Cancel</button>
            </p>
          )}
          {task.error && (
            <p role="alert" className="sv-error">
              {task.error}
            </p>
          )}
          {suggestion && (
            <div className="pt-note">
              <div dir="auto">{suggestion}</div>
              {suggestion.length > 700 && (
                <p>Only the first 700 characters will be added. Check before submitting.</p>
              )}
              <button
                onClick={() => {
                  if (englishOnly && note.trim()) {
                    translate(suggestion.slice(0, 700));
                    task.reset();
                  } else edit(suggestion.slice(0, 700));
                }}
              >
                {englishOnly && note.trim() ? "Use English translation" : "Use transcript"}
              </button>
              <button onClick={task.reset}>Discard suggestion</button>
            </div>
          )}
          {english && (
            <label>
              English translation
              <textarea
                rows={3}
                maxLength={700}
                aria-label="English translation"
                value={english}
                onChange={(e) => translate(e.target.value)}
              />
            </label>
          )}
          <p>
            Submitting sends your tap and the text above to the builder. They can ask Sarvam to summarize it.
            Leave out private details. One response per browser.
          </p>
          <button className="sv-primary" disabled={busy || !!task.pending || !!suggestion} onClick={send}>
            {busy ? "Sending…" : "Submit feedback"}
          </button>
          {error && (
            <p role="alert" className="sv-error">
              {error}
            </p>
          )}
        </>
      )}
    </>
  );
}

function Heatmap({ points }: { points: ResponsePoint[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 920, 520);
    // Accumulate a radial density field, then map density to color.
    const field = new Float32Array(920 * 520);
    let peak = 1;
    for (const p of points) {
      const x = Math.round(p.x * 919),
        y = Math.round(p.y * 519);
      for (let j = Math.max(0, y - 54); j <= Math.min(y + 54, 519); j++)
        for (let i = Math.max(0, x - 54); i <= Math.min(x + 54, 919); i++) {
          const d = ((x - i) ** 2 + (y - j) ** 2) / 2916;
          if (d < 1) peak = Math.max(peak, (field[j * 920 + i] += (1 - d) ** 3));
        }
    }
    const image = ctx.createImageData(920, 520);
    field.forEach((n, i) => {
      if (!n) return;
      const v = Math.sqrt(n / peak);
      image.data.set([255, 225 * (1 - v * v), 40, Math.min(210, v * 390)], 4 * i);
    });
    ctx.putImageData(image, 0, 0);
  }, [points]);
  return <canvas aria-label="First-click heatmap" ref={canvas} width={920} height={520} />;
}

function Fix({
  card,
  owner,
  report,
  onPublished,
}: {
  card: LiveCard;
  owner: string;
  report: Report;
  onPublished: (slug: string) => void;
}) {
  const [picture, setPicture] = useState("");
  const [change, write] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  const [test, set] = useState<Challenge>({ task: card.test.task, target: null });
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    warn("");
    try {
      setPicture(await prepareScreenshot(file));
      set({ ...test, target: null });
    } catch {
      warn("Choose a readable JPG, PNG or WebP screenshot.");
    } finally {
      setBusy(false);
    }
  }
  async function publish() {
    setBusy(true);
    warn("");
    try {
      const form = new FormData();
      form.set("quest", card.quest);
      form.set("story", change.trim());
      form.set("parent", card.slug);
      form.set("parentKey", owner);
      form.set("art", dataUrlToFile(picture, "update"));
      addTest(form, test);
      const result = await publishCard(form);
      if (!result.ok) {
        warn(result.error);
        return;
      }
      rememberTest({ slug: result.slug, task: test.task, fix: true });
      onPublished(result.slug);
    } catch {
      warn("Couldn’t publish. Refresh the results and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="pt-fix">
      <summary>Community Fix unlocked</summary>
      <p>
        Show what changed and test the new version. This creates a linked card with both screenshots, your
        name, team and the latest click counts. Notes stay private.
      </p>
      <strong>{resultLine(stats(report.points))}</strong>
      <label>
        What did you improve?
        <textarea rows={3} maxLength={240} value={change} onChange={(e) => write(e.target.value)} />
      </label>
      <label>
        Updated screenshot
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {picture && <TargetEditor src={picture} value={test} change={set} />}
      <button
        className="sv-primary"
        disabled={!picture || !change.trim() || !validChallenge(test) || busy}
        onClick={publish}
      >
        {busy ? "Preparing…" : "Publish Community Fix"}
      </button>
      {error && (
        <p role="alert" className="sv-error">
          {error}
        </p>
      )}
    </details>
  );
}

function Results({
  card,
  report,
  owner,
  next,
  refresh,
  published,
}: {
  card: LiveCard;
  report: Report;
  owner: string;
  next: string | null;
  refresh: () => void;
  published: (slug: string) => void;
}) {
  const [layer, select] = useState<"heat" | "dots">("heat");
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  const [recap, show] = useState(report.recap);
  const [active, highlight] = useState<number | null>(null);
  const { points, target } = report;
  const { total, hits, percent, misses } = stats(points);
  useEffect(() => {
    show(report.recap);
    highlight(null);
  }, [report.recap, total]);
  async function summarize() {
    setBusy(true);
    warn("");
    try {
      const result = await summarizeTest(card.slug, owner);
      if ("text" in result) show(result.text ?? null);
      else warn(result.error);
    } catch {
      warn("Can’t reach Sarvam right now. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="pt-metrics">
        <div>
          <b>{total}</b>Clicks
        </div>
        <div>
          <b>{percent === null ? "—" : percent + "%"}</b>On target
        </div>
        <div>
          <b>{misses}</b>Misses
        </div>
      </div>
      <div className="sv-row">
        <button aria-pressed={layer === "heat"} onClick={() => select("heat")}>
          Heatmap
        </button>
        <button aria-pressed={layer === "dots"} onClick={() => select("dots")}>
          Clicks
        </button>
        <button onClick={refresh} disabled={busy}>
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>
      <div className="pt-frame" style={background(card)}>
        {layer === "heat" ? (
          <Heatmap points={points} />
        ) : (
          points.map((p, i) => (
            <span key={i} style={pos(p)} className={"pt-dot " + (p.hit ? "pt-hit" : "")} />
          ))
        )}
        <Outline target={target} />
        {active !== null && points[active] && <span className="pt-pin" style={pos(points[active])} />}
      </div>
      <p>
        {total
          ? hits +
            " of " +
            total +
            " first clicks landed inside the box. " +
            (layer === "heat"
              ? "Red shows the highest concentration."
              : "Green marks hits and orange marks misses.") +
            " Screenshot tests are directional."
          : "Share this card link to collect your first click. Open it in another browser to try the test."}
      </p>
      {!!total && (
        <>
          <div className="pt-analysis">
            <div className="sv-heading">
              <Sparkles size={16} /> Feedback summary
            </div>
            {recap ? (
              <div dir="auto">{recap}</div>
            ) : (
              <>
                <p>
                  Sarvam 105B receives the test question, totals and up to 30 recent notes to suggest your
                  next change.
                </p>
                <button disabled={busy} onClick={summarize}>
                  {busy ? "Summarizing…" : "Summarize feedback"}
                </button>
              </>
            )}
            {error && (
              <p className="sv-error" role="alert">
                {error}
              </p>
            )}
          </div>
          {points.some((p) => p.note) && (
            <details
              className="pt-notes"
              onToggle={(e) => {
                if (!e.currentTarget.open) highlight(null);
              }}
            >
              <summary>Tester notes · {points.filter((p) => p.note).length}</summary>
              {points.map(
                (p, i) =>
                  p.note && (
                    <div key={i} className="pt-note">
                      <button aria-pressed={active === i} onClick={() => highlight(active === i ? null : i)}>
                        {p.hit ? "Hit" : "Miss"} · {active === i ? "Hide tap" : "Show tap"}
                      </button>
                      <div dir="auto">{p.note}</div>
                      {p.english && <p lang="en">{p.english}</p>}
                    </div>
                  ),
              )}
            </details>
          )}
          {!next && <Fix card={card} report={report} owner={owner} onPublished={published} />}
        </>
      )}
    </>
  );
}

function ShareFix({ card }: { card: LiveCard }) {
  const [message, set] = useState("");
  async function copy() {
    const url = new URL("/card/" + card.slug, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(
        ["Community Fix", card.detail, card.story, "Try the updated version", url]
          .filter(Boolean)
          .join("\n\n"),
      );
      set("Post and link copied.");
    } catch {
      set("Copy this link to share your update · " + url);
    }
  }
  return (
    <div className="sv-row">
      <button onClick={copy}>Copy update post</button>
      <a className="sv-btn" download="community-fix.png" href={"/card/" + card.slug + "/preview"}>
        Save social image
      </a>
      {message && <p role="status">{message}</p>}
    </div>
  );
}

export function Playtest({ card }: { card: PublicCard }) {
  const [state, set] = useState<State | null>(null);
  const [error, warn] = useState("");
  const [keys, save] = useState({ owner: "", visitor: "" });
  const [loading, wait] = useState(true);
  const refresh = useCallback(async () => {
    wait(true);
    warn("");
    try {
      const ids = identities(card.slug);
      save(ids);
      const result = await playState(card.slug, ids.owner, ids.visitor);
      if (!result) {
        warn("This playtest is unavailable.");
        return;
      }
      set(result);
    } catch {
      warn("Couldn’t open the test. Allow browser storage and check your connection.");
    } finally {
      wait(false);
    }
  }, [card.slug]);
  useEffect(() => {
    if (card.test) void refresh();
  }, [card.test, refresh]);
  if (!card.art || !card.test) return null;
  const live = card as LiveCard;
  return (
    <section id="playtest" className="sv-panel pt-panel pt-live">
      <div className="sv-heading">
        {state?.report ? (
          <>
            <Crosshair size={18} />
            Private results
          </>
        ) : (
          <>
            <MousePointerClick size={18} />
            First-click playtest
          </>
        )}
      </div>
      <h2>{card.test.task}</h2>
      {state?.report && card.test.fix && <ShareFix card={live} />}
      {state?.previous && (
        <a className="pt-link" href={"/card/" + state.previous}>
          ← View the original test
        </a>
      )}
      {state?.next && (
        <a className="pt-link" href={"/card/" + state.next + "#playtest"}>
          Try the updated version ↗
        </a>
      )}
      {loading && <p role="status">Loading test…</p>}
      {error && (
        <p className="sv-error" role="alert">
          {error} <button onClick={refresh}>Retry</button>
        </p>
      )}
      {state &&
        (state.report ? (
          <Results
            card={live}
            report={state.report}
            next={state.next}
            owner={keys.owner}
            refresh={refresh}
            published={(next) => set({ ...state, next })}
          />
        ) : state.submitted ? (
          <div className="sv-row" role="status">
            <Check size={20} /> Thanks! Your feedback is saved.
          </div>
        ) : (
          <Participate card={live} visitor={keys.visitor} done={() => set({ ...state, submitted: true })} />
        ))}
    </section>
  );
}
