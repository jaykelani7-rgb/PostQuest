"use client";

import { useState } from "react";
import { Languages, Volume2 } from "lucide-react";
import { languages } from "@/sarvam/catalog.mjs";
import { useTool } from "@/sarvam/client/useTool";
import type { PublicCard } from "../server/data";
import { Playtest } from "./Playtest";
import { CardQR } from "./CardQR";
import { Comparison } from "./Comparison";

export function PublicStory({ card }: { card: PublicCard }) {
  const original = [card.story, card.detail, card.question].filter(Boolean).join("\n\n");
  const [language, select] = useState<keyof typeof languages>("hi-IN");
  const [roman, setRoman] = useState(false);
  const [translation, setTranslation] = useState("");
  const task = useTool();
  const result = task.response?.result;
  const text = result?.kind === "text" ? result.text : translation || original;
  function reset() {
    task.reset();
    setTranslation("");
  }
  function listen() {
    setTranslation(text);
    void task.run("speak", { text, language });
  }
  const address = new URL("/card/" + card.slug, process.env.NEXT_PUBLIC_SITE_URL).href;
  return (
    <>
      <p
        className="mt-4 whitespace-pre-line text-xl leading-snug"
        dir="auto"
        lang={text === original ? undefined : language}
        aria-live="polite"
      >
        {text}
      </p>
      {card.source && (
        <a className="pt-link mt-3" href={card.source} rel="noopener noreferrer" target="_blank">
          View{" "}
          {card.source.includes("/commit/")
            ? "commit"
            : card.source.includes("/pull/")
              ? "pull request"
              : "release"}{" "}
          on GitHub ↗
        </a>
      )}
      {card.test && <Playtest card={card} />}
      {card.art?.pair && <Comparison before={card.art.url} after={card.art.url} />}
      <section className="sv-panel" aria-label="Card languages">
        <div className="sv-heading">
          <Languages size={16} /> Read or listen
        </div>
        <div className="sv-row">
          <select
            aria-label="Card language"
            value={language}
            onChange={(e) => {
              reset();
              select(e.target.value as keyof typeof languages);
            }}
          >
            {Object.entries(languages).map(([code, name]) => (
              <option value={code} key={code}>
                {name}
              </option>
            ))}
          </select>
          {language !== "en-IN" && (
            <label>
              <input
                type="checkbox"
                checked={roman}
                onChange={(e) => {
                  reset();
                  setRoman(e.target.checked);
                }}
              />{" "}
              Roman script
            </label>
          )}
        </div>
        <div className="sv-row">
          <button
            className="sv-primary"
            disabled={!!task.pending}
            onClick={() =>
              task.run("translate", {
                text: original,
                language,
                script: roman && language !== "en-IN" ? "roman" : "native",
              })
            }
          >
            Translate
          </button>
          <button disabled={!!task.pending || text.length > 700} onClick={listen}>
            <Volume2 size={16} /> Read aloud
          </button>
          {(translation || task.response) && (
            <button className="sv-undo" onClick={reset}>
              Original
            </button>
          )}
        </div>
        <p>Sarvam translates the original story or reads the displayed text in the selected language.</p>
        {task.pending && (
          <div role="status">
            {task.pending === "translate" ? "Translating…" : "Preparing narration…"}{" "}
            <button onClick={task.reset}>Cancel</button>
          </div>
        )}
        {text.length > 700 && (
          <p>This translation exceeds the 700-character narration limit. Try the original story.</p>
        )}
        {task.error && (
          <p role="alert" className="sv-error">
            {task.error}
          </p>
        )}
        {result?.kind === "audio" && (
          <audio aria-label="Card narration" controls autoPlay src={"data:audio/mpeg;base64," + result.mp3} />
        )}
      </section>
      <CardQR url={address} />
    </>
  );
}
