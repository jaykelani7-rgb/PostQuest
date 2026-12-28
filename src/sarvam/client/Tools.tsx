"use client";

import { comparisonSheet } from "@/league/client/comparison";
import { eventCaption } from "@/league/domain/event";
import { eventTags } from "@/league/domain/tags.mjs";
import { useState, useEffect } from "react";
import {
  AudioLines,
  Check,
  ChevronDown,
  Download,
  Languages,
  Mic,
  ScanText,
  Sparkles,
  SpellCheck,
  Volume2,
  X,
} from "lucide-react";
import type { Idea } from "../../league/domain/ideas";
import type { Draft } from "../../league/domain/rarity";
import { dataUrlToFile } from "../../league/client/device";
import { languages, products } from "../catalog.mjs";
import type { Result } from "../server/service";
import { useTool } from "./useTool";
import { VoiceNote } from "./VoiceNote";

function Status({ task }: { task: ReturnType<typeof useTool> }) {
  if (task.error)
    return (
      <p className="sv-error" role="alert">
        {task.error}
      </p>
    );
  if (task.pending)
    return (
      <div className="sv-row" role="status">
        <span>{products[task.pending]} is working…</span>
        <button type="button" onClick={task.reset}>
          Cancel
        </button>
      </div>
    );
  return null;
}

function Review({ review }: { review: Extract<Result, { kind: "review" }> }) {
  return (
    <>
      <p>
        Prism estimates whether your answers are clear, invite replies or contain private details. These
        checks don’t change rarity.
      </p>
      <ul className="sv-feedback">
        <li>
          <strong>{review.clarity}% clear</strong>
          {review.clarity < 75 ? "Name the feature, fix or result." : "The change comes through."}
        </li>
        <li>
          <strong>{review.invitation}% inviting</strong>
          {review.invitation < 75 ? "Ask about a specific trade-off." : "Readers have a question to answer."}
        </li>
        <li>
          <strong>{review.privacy}% private details</strong>
          {review.privacy >= 30
            ? "Check for names, keys and private details before sharing."
            : "Double-check sensitive details yourself."}
        </li>
      </ul>
    </>
  );
}

const limits = { story: 240, detail: 180, question: 110 };
type Field = keyof typeof limits;

function Suggestion({ text, apply }: { text: string; apply: (changes: Partial<Draft>) => void }) {
  const [field, setField] = useState<Field>("story");
  const [value, setValue] = useState(text);
  const limit = limits[field];
  return (
    <>
      <label>
        Review before replacing
        <select
          aria-label="Answer to replace"
          value={field}
          onChange={(event) => setField(event.target.value as Field)}
        >
          <option value="story">First answer</option>
          <option value="detail">Follow-up</option>
          <option value="question">Reader question</option>
        </select>
      </label>
      <textarea
        aria-label="Suggested answer"
        dir="auto"
        rows={3}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <div className="sv-row">
        <button
          className="sv-primary"
          type="button"
          disabled={!value.trim() || value.length > limit}
          onClick={() => apply({ [field]: value.trim() })}
        >
          <Check size={15} /> Use answer
        </button>
        <span>
          {value.length}/{limit}
          {value.length > limit && " · Shorten first"}
        </span>
      </div>
    </>
  );
}

function Coach({
  result,
  apply,
}: {
  result: Extract<Result, { kind: "coach" }>;
  apply: (changes: Partial<Draft>) => void;
}) {
  const [answer, setAnswer] = useState("");
  return (
    <div className="story-coach">
      <div className="sv-heading">{result.focus}</div>
      <strong dir="auto">{result.question}</strong>
      <details>
        <summary>How Prism read your draft</summary>
        {Object.entries(result.scores).map(([key, value]) => (
          <div className="coach-row" key={key}>
            <span>{key === "Privacy" ? "Privacy risk" : key}</span>
            <meter value={value} max={100} />
            {value}%
          </div>
        ))}
        <p>These estimates don’t affect rarity. Check sensitive details yourself.</p>
      </details>
      {result.focus !== "Privacy" && (
        <>
          <textarea
            aria-label="Answer your coach"
            rows={3}
            maxLength={180}
            value={answer}
            placeholder="Add a detail in your own words"
            onChange={(e) => setAnswer(e.target.value)}
          />
          <button
            type="button"
            className="sv-primary"
            disabled={!answer.trim()}
            onClick={() => apply({ detail: answer.trim() })}
          >
            Replace follow-up
          </button>
        </>
      )}
    </div>
  );
}

function AnswerResult({
  task,
  apply,
}: {
  task: ReturnType<typeof useTool>;
  apply: (changes: Partial<Draft>) => void;
}) {
  const response = task.response;
  if (!response) return <Status task={task} />;
  const { tool, result } = response;
  return (
    <div className="sv-result">
      <div className="sv-row sv-heading">
        <strong>{products[tool]}</strong>
        <button type="button" onClick={task.reset} aria-label="Dismiss suggestion">
          <X size={15} />
        </button>
      </div>
      {result.kind === "coach" && <Coach result={result} apply={apply} />}
      {result.kind === "review" && <Review review={result} />}
      {result.kind === "text" && (
        <>
          {result.raw && <p>Cleanup wasn’t available. This is the raw transcript.</p>}
          <Suggestion
            text={result.text}
            apply={(changes) => {
              apply(changes);
              task.reset();
            }}
          />
        </>
      )}
    </div>
  );
}

type WriteProps = { idea: Idea; draft: Draft; edit: (changes: Partial<Draft>) => void };
function useReplacement(draft: Draft, edit: WriteProps["edit"]) {
  const [last, setLast] = useState<{ field: Field; before: string; after: string } | null>(null);
  function apply(changes: Partial<Draft>) {
    const field = Object.keys(changes)[0] as Field;
    setLast({ field, before: draft[field] ?? "", after: changes[field] ?? "" });
    edit(changes);
  }
  const undo = last && draft[last.field] === last.after && (
    <button
      type="button"
      className="sv-undo"
      onClick={() => {
        edit({ [last.field]: last.before });
        setLast(null);
      }}
    >
      Undo replacement
    </button>
  );
  return { apply, undo };
}

export function WritingTools({ idea, draft, edit }: WriteProps) {
  const task = useTool();
  const [voice, setVoice] = useState(false);
  const { apply, undo } = useReplacement(draft, edit);
  const ready = !!draft.story.trim() && !task.pending;
  const answers = [draft.story, draft.detail, draft.question].filter(Boolean).join("\n");
  useEffect(() => {
    const tool = task.pending ?? task.response?.tool;
    if (tool === "coach" || tool === "review" || tool === "polish") task.reset();
  }, [answers]);
  return (
    <section className="sv-panel" aria-label="Sarvam writing tools">
      <div className="sv-heading">
        <AudioLines size={17} /> Sarvam AI
      </div>
      <div className="sv-row">
        <button
          type="button"
          aria-expanded={voice}
          onClick={() => {
            setVoice(!voice);
            task.reset();
          }}
        >
          <Mic size={16} /> Voice note
        </button>
        <button
          type="button"
          disabled={!ready}
          onClick={() => task.run("polish", { prompt: idea.question, text: draft.story })}
        >
          <Sparkles size={15} /> Polish
        </button>
        <button type="button" disabled={!ready} onClick={() => task.run("review", { text: answers })}>
          <SpellCheck size={16} /> Review
        </button>
        <button
          type="button"
          className="sv-primary"
          disabled={!ready}
          onClick={() => task.run("coach", { text: answers })}
        >
          <Sparkles size={15} /> Coach me
        </button>
      </div>
      <p>
        Polish sends your first answer to 105B. Review uses Prism. Coach me uses both to ask one follow-up
        about your answers.
      </p>
      {voice && <VoiceNote send={(tool, file) => task.run(tool, { file })} busy={!!task.pending} />}
      <AnswerResult
        task={task}
        apply={(changes) => {
          apply(changes);
          setVoice(false);
        }}
      />
      {!task.response && undo}
    </section>
  );
}

export function ScreenshotTool({
  picture,
  before,
  idea,
  edit,
  draft,
}: WriteProps & { picture: string; before?: string }) {
  const { apply, undo } = useReplacement(draft, edit);
  const task = useTool();
  const comparison = !!before;
  const [preparing, prepare] = useState(false);
  const [error, fail] = useState(false);
  async function describe() {
    prepare(true);
    fail(false);
    try {
      const input = before ? await comparisonSheet(before, picture) : picture;
      await task.run("describe", {
        file: dataUrlToFile(input, "screenshot"),
        prompt: idea.question,
        comparison: comparison ? "yes" : "no",
      });
    } catch {
      fail(true);
    } finally {
      prepare(false);
    }
  }
  return (
    <div className="sv-panel">
      {error && <p role="alert">Couldn’t prepare the comparison. Try replacing the screenshots.</p>}
      <button type="button" disabled={!!task.pending || preparing} onClick={describe}>
        <ScanText size={16} /> {comparison ? "Describe changes" : "Draft from screenshot"}
      </button>
      <p>
        Sends {comparison ? "both screenshots" : "the cropped image"} to Gemma 4 on Sarvam Token Factory.
        Check for private details first.
      </p>
      <AnswerResult task={task} apply={apply} />
      {!task.response && undo}
    </div>
  );
}

type Locale = keyof typeof languages;
export function CaptionTools({
  text,
  change,
  eventMode,
}: {
  text: string;
  eventMode?: boolean;
  change: (value: string) => void;
}) {
  const task = useTool();
  const [language, setLanguage] = useState<Locale>("hi-IN");
  const [previous, setPrevious] = useState<string | null>(null);
  const [source, setSource] = useState("");
  const result = source === text ? task.response?.result : null;
  const [open, setOpen] = useState(false);
  const audio = result?.kind === "audio" ? "data:audio/mpeg;base64," + result.mp3 : "";
  useEffect(() => {
    if (source && source !== text) task.reset();
  }, [text, source]);
  function run(tool: "translate" | "speak") {
    setSource(text);
    const body = eventMode ? text.replace(eventTags, "").trim() : text;
    void task.run(tool, { text: body, language });
  }
  const translated =
    result?.kind === "text" ? (eventMode ? eventCaption(result.text, true) : result.text) : "";
  return (
    <section className="sv-panel sv-caption">
      <button
        type="button"
        className="sv-toggle"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          task.reset();
        }}
      >
        <Languages size={18} /> Translate or listen <span>Sarvam AI</span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <>
          <p>
            Mayura translates your caption. Bulbul reads the current text in the selected language. Each
            action sends only the caption to Sarvam.
          </p>
          <div className="sv-row">
            <select
              aria-label="Caption language"
              value={language}
              onChange={(e) => {
                task.reset();
                setLanguage(e.target.value as Locale);
              }}
            >
              {Object.entries(languages).map(([code, name]) => (
                <option value={code} key={code}>
                  {name}
                </option>
              ))}
            </select>
            <button type="button" disabled={!!task.pending || !text.trim()} onClick={() => run("translate")}>
              Translate
            </button>
            <button type="button" disabled={!!task.pending || !text.trim()} onClick={() => run("speak")}>
              <Volume2 size={16} /> Read aloud
            </button>
          </div>
          <Status task={task} />
          {result?.kind === "text" && (
            <div className="sv-result">
              <p dir="auto" className="sv-translation">
                {translated}
              </p>
              {translated.length <= 700 ? (
                <button
                  type="button"
                  className="sv-primary"
                  onClick={() => {
                    setPrevious(text);
                    change(translated);
                    task.reset();
                  }}
                >
                  <Check size={16} /> Use {languages[language]} caption
                </button>
              ) : (
                <p>Over 700 characters. Select and copy a shorter section into your post.</p>
              )}
            </div>
          )}
          {audio && (
            <>
              <audio controls src={audio} aria-label="Bulbul narration" />
              <a className="sv-btn" download={`postquest-${language}.mp3`} href={audio}>
                <Download size={15} /> Save MP3
              </a>
            </>
          )}
          {previous !== null && (
            <button
              type="button"
              className="sv-undo"
              onClick={() => {
                change(previous);
                setPrevious(null);
                task.reset();
              }}
            >
              Restore previous caption
            </button>
          )}
        </>
      )}
    </section>
  );
}
