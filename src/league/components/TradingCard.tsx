"use client";

import Image from "next/image";
import { forwardRef, type CSSProperties, type PointerEvent } from "react";
import PromptSketch from "./PromptSketch";
import type { Idea } from "../domain/ideas";
import { cardNumber, quests } from "../domain/quests";
import {
  evaluate,
  glyphs,
  looks,
  tiers,
  traits,
  type Draft,
  type Tier,
  type TraitId,
} from "../domain/rarity";

function tilt(event: PointerEvent<HTMLElement>) {
  const card = event.currentTarget;
  const box = card.getBoundingClientRect();
  const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
  const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
  card.style.setProperty("--mx", `${x * 100}%`);
  card.style.setProperty("--my", `${y * 100}%`);
  card.style.setProperty("--rx", `${(0.5 - y) * 16}deg`);
  card.style.setProperty("--ry", `${(x - 0.5) * 20}deg`);
  card.dataset.live = "";
}

function rest(event: PointerEvent<HTMLElement>) {
  const card = event.currentTarget;
  for (const name of ["--mx", "--my", "--rx", "--ry"]) card.style.removeProperty(name);
  delete card.dataset.live;
}

export const TradingCard = forwardRef<
  HTMLDivElement,
  {
    idea: Idea;
    draft: Draft;
    handle?: string;
    tier?: Tier;
    /** Earned traits from the server, for published cards. */
    earned?: readonly TraitId[];
    /** A build screenshot (data URL or Payload upload URL) shown in the art window. */
    art?: string | null;
    before?: string | null;
    fix?: boolean;
    sample?: boolean;
    interactive?: boolean;
    className?: string;
  }
>(function TradingCard(
  { idea, draft, handle, tier, earned, art, before, fix, sample, interactive = true, className = "" },
  ref,
) {
  const look = looks[idea.id];
  const result = evaluate(idea, draft);
  const rarity = tier ?? result.tier;
  // Sample cards light up as many traits as their tier would need.
  const lit: readonly string[] =
    earned ?? (sample ? traits.slice(0, tiers.indexOf(rarity) + 1).map((trait) => trait.id) : result.earned);
  const story = draft.story.trim() || idea.example;
  const size = story.length < 70 ? "s" : story.length < 130 ? "m" : story.length < 190 ? "l" : "xl";

  return (
    <div
      ref={ref}
      className={`tcard tier-${rarity.toLowerCase()} ${className}`}
      style={{ "--frame": look.color, "--riso": look.riso } as CSSProperties}
      onPointerMove={interactive ? tilt : undefined}
      onPointerLeave={interactive ? rest : undefined}
      role="img"
      aria-label={`${rarity} ${fix ? "Community Fix" : quests[idea.id].title} card: ${story}`}
    >
      <div className="tcard-face">
        <span className="tcard-foil" aria-hidden="true" />
        <div className="tcard-body">
          <div className="tcard-head">
            <span className="tcard-title">{fix ? "Community Fix" : quests[idea.id].title}</span>
            <span className="tcard-no">
              {cardNumber(idea.id)}/08 <b>{glyphs[rarity]}</b>
            </span>
          </div>
          <div className={`tcard-art ${art ? "has-photo" : `pat-${look.pattern}`}`}>
            {art ? (
              <>
                <Image
                  src={art}
                  alt=""
                  fill
                  sizes="(max-width: 600px) 80vw, 360px"
                  className="tcard-photo"
                  style={before && art === before ? { objectPosition: "right" } : undefined}
                  unoptimized={art.startsWith("data:") || !!before}
                />
                {before && (
                  <>
                    <Image
                      src={before}
                      alt=""
                      fill
                      unoptimized
                      className="tcard-photo"
                      style={{
                        clipPath: "inset(0 50% 0 0)",
                        objectPosition: before === art ? "left" : "center",
                      }}
                    />
                    <span className="pair-line" />
                  </>
                )}
                <span className="tcard-sticker">
                  <PromptSketch id={idea.id} className="riso-ink" />
                </span>
              </>
            ) : (
              <span className="tcard-sketch">
                <PromptSketch id={idea.id} className="riso-shadow" />
                <PromptSketch id={idea.id} className="riso-ink" />
              </span>
            )}
            <span className="tcard-series">{before ? "BEFORE / AFTER" : "S07 · Hackathon"}</span>
            {sample && <span className="tcard-sample">Sample</span>}
          </div>
          <div className="tcard-type">
            <span>{idea.title}</span>
            <span>{rarity}</span>
          </div>
          <div className="tcard-text">
            <p className={`story size-${size}`}>{story}</p>
            {(draft.detail.trim() || sample) && size !== "xl" && (
              <p className="detail">{draft.detail.trim() || idea.detail}</p>
            )}
          </div>
          <div className="tcard-traits">
            {traits.map((trait) => (
              <span key={trait.id} className={lit.includes(trait.id) ? "on" : ""}>
                {trait.name}
              </span>
            ))}
          </div>
          <div className="tcard-foot">
            <span>{handle?.trim() || (sample ? "Sample card" : "Hackathon builder")}</span>
            <span>{draft.eventMode ? "#SarvamYearEndHackathon" : "#BuildInPublic"}</span>
          </div>
        </div>
        <span className="tcard-glare" aria-hidden="true" />
      </div>
    </div>
  );
});

export function CardBack() {
  return (
    <div className="tcard tcard-back" aria-hidden="true">
      <div className="back-inner">
        <svg viewBox="0 0 120 120" className="back-seal">
          <defs>
            <path id="back-ring" d="M 60 60 m -44 0 a 44 44 0 1 1 88 0 a 44 44 0 1 1 -88 0" />
          </defs>
          <circle cx="60" cy="60" r="57" />
          <text>
            <textPath href="#back-ring" textLength="272">
              BUILD LEAGUE · SERIES 07 · HACKATHON ·
            </textPath>
          </text>
          <path d="m60 33 7.6 16.4 17.9 2.1-13.2 12.3 3.5 17.7L60 72.6l-15.8 8.9 3.5-17.7-13.2-12.3 17.9-2.1Z" />
        </svg>
      </div>
    </div>
  );
}
