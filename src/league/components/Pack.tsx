import type { CSSProperties } from "react";
import PromptSketch from "./PromptSketch";
import type { Idea } from "../domain/ideas";
import { cardNumber, quests } from "../domain/quests";
import { looks } from "../domain/rarity";

export type Material = "quest" | "common" | "rare" | "holo" | "legendary";

const teeth = 18;
const points = (list: [number, number][]) =>
  `polygon(${list.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(",")})`;
const along = (n: number) => Array.from({ length: n + 1 }, (_, i) => (i / n) * 100);

// Crimped heat-seal edges, plus a ragged edge that appears once the strip is torn away.
const stripClip = points([
  ...along(teeth * 2).map((x, i): [number, number] => [x, i % 2 ? 16 : 0]),
  [100, 100],
  [0, 100],
]);
const seal = along(teeth * 2)
  .reverse()
  .map((x, i): [number, number] => [x, i % 2 ? 97 : 100]);
const bodyClip = points([...along(24).map((x): [number, number] => [x, 0]), ...seal]);
const tornClip = points([
  ...along(24).map((x, i): [number, number] => [x, [3.2, 0.6, 2.4, 1.1, 4.1, 0.4, 2.8][i % 7]]),
  ...seal,
]);

export default function Pack({
  idea,
  material = "quest",
  torn = false,
  className = "",
}: {
  idea: Idea;
  material?: Material;
  torn?: boolean;
  className?: string;
}) {
  const look = looks[idea.id];
  return (
    <span
      className={`pack mat-${material} ${torn ? "torn" : ""} ${className}`}
      style={
        {
          "--frame": look.color,
          "--riso": look.riso,
          "--strip": stripClip,
          "--body": torn ? tornClip : bodyClip,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      <span className="pack-strip">
        <span>Tear here</span>
      </span>
      <span className="pack-body">
        <span className="pack-brand">Build League</span>
        <span className={`pack-window pat-${look.pattern}`}>
          <PromptSketch id={idea.id} className="riso-shadow" />
          <PromptSketch id={idea.id} className="riso-ink" />
        </span>
        <span className="pack-title">{quests[idea.id].title}</span>
        <span className="pack-meta">1 card · Series 07</span>
        <span className="pack-code">
          <i />
          No. {cardNumber(idea.id)}
        </span>
      </span>
    </span>
  );
}
