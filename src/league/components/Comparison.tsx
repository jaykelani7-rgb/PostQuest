"use client";

import { ChevronsLeftRight } from "lucide-react";
import { useState } from "react";

export function Comparison({ before, after }: { before: string; after: string }) {
  const [position, move] = useState(50);
  const pair = before === after && !before.startsWith("data:");
  return (
    <figure className="comparison">
      <div className="compare-frame">
        <div
          className="compare-photo"
          style={{
            backgroundImage: `url("${after}")`,
            backgroundPosition: "right",
            backgroundSize: pair ? "200% 100%" : "cover",
          }}
        />
        <div
          className="compare-photo"
          style={{
            backgroundImage: `url("${before}")`,
            backgroundPosition: "left",
            backgroundSize: pair ? "200% 100%" : "cover",
            clipPath: `inset(0 ${100 - position}% 0 0)`,
          }}
        />
        {position > 19 && <b>Before</b>}
        {position < 81 && <b className="compare-after">After</b>}
        <div className="compare-track" style={{ left: position + "%" }}>
          <ChevronsLeftRight size={34} />
        </div>
        <input
          aria-label="Compare screenshots"
          type="range"
          value={position}
          aria-valuetext={position + "% before"}
          onChange={(e) => move(Number(e.target.value))}
        />
      </div>
      <figcaption>Drag to compare · Use arrow keys for fine adjustments</figcaption>
    </figure>
  );
}

export function MeasuredChange({ detail, apply }: { detail: string; apply: (next: string) => void }) {
  const [label, setLabel] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const ready = label.trim() && from.trim() && to.trim();
  const metric = label.trim() + " " + from.trim() + " → " + to.trim();
  const next = [detail.trim(), metric].filter(Boolean).join("\n");
  return (
    <details className="measured-change">
      <summary>Add a measured result</summary>
      <p>Use numbers you measured. This adds a line to your follow-up.</p>
      <label>
        Metric
        <input
          value={label}
          maxLength={40}
          placeholder="Load time"
          onChange={(e) => setLabel(e.target.value)}
        />
      </label>
      <div className="metric-values">
        <label>
          Before
          <input value={from} maxLength={24} placeholder="4.2 s" onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          After
          <input value={to} maxLength={24} placeholder="1.8 s" onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      {ready && next.length > 180 && (
        <p role="alert">Shorten your follow-up by {next.length - 180} characters first.</p>
      )}
      <button
        type="button"
        className="line-button"
        disabled={!ready || next.length > 180 || detail.includes(metric)}
        onClick={() => apply(next)}
      >
        {ready && detail.includes(metric) ? "Added to follow-up" : "Add to follow-up"}
      </button>
    </details>
  );
}
