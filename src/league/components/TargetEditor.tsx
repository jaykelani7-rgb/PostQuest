"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { Crosshair, MousePointerClick } from "lucide-react";
import { box, isTarget, type Point, type Challenge, type Target } from "../domain/playtest";
import { savedTests, type SavedTest } from "../client/playtest";

const clamp = (n: number) => Math.min(1, Math.max(0, n));
export function coords(e: PointerEvent | MouseEvent): Point {
  const r = e.currentTarget.getBoundingClientRect();
  return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
}
export function arrow(e: KeyboardEvent, p: Point) {
  const delta: Record<string, number[]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  const d = delta[e.key];
  if (!d) return;
  e.preventDefault();
  const step = e.shiftKey ? 0.05 : 0.01;
  return { x: clamp(p.x + d[0] * step), y: clamp(p.y + d[1] * step) };
}
export function Outline({ target: t }: { target: Target }) {
  return (
    <span
      className="pt-outline"
      style={{ left: t.x * 100 + "%", top: t.y * 100 + "%", width: t.w * 100 + "%", height: t.h * 100 + "%" }}
    />
  );
}

export function TargetEditor({
  src,
  value,
  change,
}: {
  src: string;
  value: Challenge;
  change: (test: Challenge) => void;
}) {
  const start = useRef<Point | null>(null);
  const [drawing, draw] = useState<Target | null>(null);
  const rect = drawing || value.target;
  function update(target: Target) {
    change({ ...value, target });
  }
  return (
    <>
      <label>
        What should visitors try to do?
        <input
          maxLength={140}
          value={value.task}
          placeholder="Where would you apply a coupon?"
          onChange={(e) => change({ ...value, task: e.target.value })}
        />
      </label>
      <p>
        Drag a box around the correct spot on the current screenshot, or tap to place one. Arrow keys move it.
      </p>
      <button
        type="button"
        className="pt-frame pt-edit"
        aria-label="Mark the correct target"
        style={{ backgroundImage: 'url("' + src + '")' }}
        onPointerDown={(e) => {
          if (e.isPrimary && e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId);
            start.current = coords(e);
          }
        }}
        onPointerMove={(e) => {
          if (e.isPrimary && start.current) draw(box(start.current, coords(e)));
        }}
        onPointerCancel={() => {
          start.current = null;
          draw(null);
        }}
        onPointerUp={(e) => {
          if (!start.current || !e.isPrimary) return;
          update(box(start.current, coords(e)));
          start.current = null;
          draw(null);
        }}
        onKeyDown={(e) => {
          const t = value.target || box({ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 });
          const next = arrow(e, t);
          if (next) update({ ...t, x: Math.min(1 - t.w, next.x), y: Math.min(1 - t.h, next.y) });
          else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            update(t);
          }
        }}
      >
        {rect && <Outline target={rect} />}
      </button>
      {rect && (
        <div className="pt-size">
          {(["w", "h"] as const).map((k) => (
            <label key={k}>
              {k === "w" ? "Width" : "Height"} · {Math.round(rect[k] * 100)}%
              <input
                type="range"
                min={2}
                max={100}
                value={Math.round(rect[k] * 100)}
                onChange={(e) => {
                  const t = { ...rect, [k]: Number(e.target.value) / 100 };
                  update({ ...t, x: Math.min(t.x, 1 - t.w), y: Math.min(t.y, 1 - t.h) });
                }}
              />
            </label>
          ))}
        </div>
      )}
      <p className={!isTarget(rect) ? "sv-error" : ""}>
        {!rect
          ? "Mark a target to continue."
          : !isTarget(rect)
            ? "Choose a smaller area, up to 60% of the screen."
            : "Target set. Only you see this box and the responses."}
      </p>
    </>
  );
}

export function TestSetup({
  src,
  test,
  change,
}: {
  src: string;
  test?: Challenge;
  change: (test?: Challenge) => void;
}) {
  return (
    <section className="sv-panel pt-panel">
      <button
        type="button"
        className="sv-toggle"
        aria-expanded={!!test}
        onClick={() => change(test ? undefined : { task: "", target: null })}
      >
        <Crosshair size={19} /> {test ? "Remove playtest" : "Add a first-click playtest"}
      </button>
      {test ? (
        <TargetEditor src={src} value={test} change={change} />
      ) : (
        <p>Ask people to tap your screenshot and see where they get stuck.</p>
      )}
    </section>
  );
}

export function TestShelf() {
  const [rows, set] = useState<SavedTest[]>([]);
  useEffect(() => {
    const refresh = () => set(savedTests());
    refresh();
    window.addEventListener("playtests-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("playtests-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  if (!rows.length) return null;
  return (
    <div className="pt-shelf">
      <div className="sv-heading">
        <MousePointerClick size={17} /> Your playtests · {rows.length}
      </div>
      {rows.map((r) => (
        <a key={r.slug} href={"/card/" + r.slug + "#playtest"}>
          {r.fix && <b>Community Fix · </b>}
          {r.task} ↗
        </a>
      ))}
      <small>Private results are available in this browser.</small>
    </div>
  );
}
