"use client";

import { ArrowUpRight, Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { eventCaption, missingTags, validLink, xCount } from "../domain/event";

type Log = { repo: string; demo: string; feedback: string; posts: { link: string; submitted: boolean }[] };
const storageKey = "postquest:sarvam-log";
const empty: Log = { repo: "", demo: "", feedback: "", posts: [] };

function Checklist() {
  const [log, setLog] = useState(empty);
  const [link, setLink] = useState("");
  const [warning, warn] = useState(false);
  useEffect(() => {
    try {
      setLog(JSON.parse(localStorage.getItem(storageKey) || "null") || empty);
    } catch {
      warn(true);
    }
  }, []);
  function save(change: Partial<Log>) {
    const next = { ...log, ...change };
    setLog(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  return (
    <details className="event-log">
      <summary>Posting checklist · {log.posts.filter((p) => p.submitted).length} marked submitted</summary>
      <p>
        Save your published post URL here. Submit it separately on the official wall and mark it below. Only
        you see this browser log.
      </p>
      <div className="sv-row">
        <input
          type="url"
          placeholder="https://…"
          aria-label="Published post URL"
          maxLength={512}
          value={link}
          onChange={(e) => setLink(e.target.value.trim())}
        />
        <button
          type="button"
          disabled={!validLink(link) || log.posts.some((p) => p.link === link)}
          onClick={() => {
            save({ posts: [{ link, submitted: false }, ...log.posts] });
            setLink("");
          }}
        >
          Save post
        </button>
      </div>
      {link && !validLink(link) && <small>Enter a full HTTPS link.</small>}
      {log.posts.some((p) => p.link === link) && <small>Already saved.</small>}
      {log.posts.map((post, i) => (
        <div key={post.link} className="event-entry">
          <a href={post.link} target="_blank" rel="noopener noreferrer">
            {post.link}
          </a>
          <div className="sv-row">
            <label>
              <input
                type="checkbox"
                checked={post.submitted}
                onChange={() =>
                  save({ posts: log.posts.map((p, j) => (i === j ? { ...p, submitted: !p.submitted } : p)) })
                }
              />{" "}
              Submitted
            </label>
            <button
              type="button"
              className="sv-undo"
              onClick={() => save({ posts: log.posts.filter((p) => p !== post) })}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
      <a
        className="text-link"
        href="https://www.sarvam.ai/year-end-hackathon/wall"
        target="_blank"
        rel="noopener noreferrer"
      >
        Open hackathon wall <ArrowUpRight size={15} />
      </a>
      {(["repo", "demo"] as const).map((key) => (
        <label key={key}>
          {key === "repo" ? "GitHub repository" : "Live demo"}
          <input
            type="url"
            placeholder={key === "repo" ? "https://github.com/owner/project" : "https://…"}
            maxLength={512}
            value={log[key]}
            onChange={(e) => save({ [key]: e.target.value.trim() })}
          />
          {log[key] && (
            <small>
              {validLink(log[key], key === "repo")
                ? "URL format looks good. Check public access before submitting."
                : "Check the HTTPS address."}
            </small>
          )}
        </label>
      ))}
      <label>
        Product feedback journal
        <textarea
          maxLength={1500}
          rows={3}
          placeholder="What did you try? What surprised you?"
          value={log.feedback}
          onChange={(e) => save({ feedback: e.target.value })}
        />
      </label>
      {warning && <p role="alert">Unable to save this log in your browser.</p>}
    </details>
  );
}

export function EventMode({
  text,
  url,
  enabled,
  change,
  previous,
}: {
  text: string;
  previous?: string;
  url: string;
  enabled: boolean;
  change: (text: string, eventMode: boolean) => void;
}) {
  const count = xCount(text, url);
  const missing = missingTags(text);
  return (
    <section className="event-mode">
      <div className="event-controls">
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => change(eventCaption(text, !enabled, previous), !enabled)}
        >
          <Ticket size={17} /> Sarvam Year-End <i />
        </button>
        <span className={count > 280 ? "over" : ""} aria-live="polite">
          X · {count}/280
        </span>
      </div>
      {count > 280 && (
        <p className="over">
          Trim {count - 280} weighted characters for a standard X post{url ? " including the card URL" : ""}.
        </p>
      )}
      {enabled && (
        <div className="sv-panel">
          <p>Event tags are editable. Marking a post here doesn’t confirm approval.</p>
          {missing.length > 0 && (
            <button type="button" onClick={() => change(eventCaption(text, true), true)}>
              Add missing tags
            </button>
          )}
          <Checklist />
        </div>
      )}
    </section>
  );
}
