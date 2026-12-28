"use client";

import { forwardRef, useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowUpRight, Copy, Download, Share2 } from "lucide-react";
import { drawSeasonImage } from "../client/cardImage";
import { useShareFile } from "../client/useShareFile";
import { download, shareImage } from "../client/device";
import type { Idea } from "../domain/ideas";
import PromptSketch from "./PromptSketch";
import { board, cardNumber, quests } from "../domain/quests";
import { evaluate, glyphs, looks, tags, tiers, type Tier } from "../domain/rarity";
import { useSession } from "../client/session";
import { FinaleLinks } from "./FinaleLinks";
import Burst from "./Burst";

type Entry = { idea: Idea; tier: Tier; story: string };

export const SeasonCard = forwardRef<HTMLDivElement, { entries: Entry[]; handle: string }>(
  function SeasonCard({ entries, handle }, ref) {
    const counts = tiers
      .map((tier) => [tier, entries.filter((entry) => entry.tier === tier).length] as const)
      .filter(([, count]) => count > 0)
      .reverse();
    return (
      <div
        ref={ref}
        className="tcard tier-holo season-card"
        style={{ "--frame": "#2f46f5", "--riso": "#ff5b37" } as CSSProperties}
        role="img"
        aria-label={`Season card: all eight moments collected. ${counts.map(([tier, count]) => `${count} ${tier}`).join(", ")}.`}
      >
        <div className="tcard-face">
          <span className="tcard-foil" aria-hidden="true" />
          <div className="tcard-body">
            <div className="tcard-head">
              <span className="tcard-title">Full set</span>
              <span className="tcard-no">
                S07 <b>★</b>
              </span>
            </div>
            <div className="season-grid">
              {entries.map(({ idea, tier }) => (
                <span
                  key={idea.id}
                  className={`season-tile tier-${tier.toLowerCase()}`}
                  style={{ "--tile": looks[idea.id].color } as CSSProperties}
                >
                  <PromptSketch id={idea.id} className="riso-ink" />
                  <i>
                    {cardNumber(idea.id)} {glyphs[tier]}
                  </i>
                </span>
              ))}
            </div>
            <div className="tcard-type">
              <span>Season card</span>
              <span>8/08</span>
            </div>
            <div className="tcard-text">
              {[entries[0], entries[entries.length - 1]].map((entry) => (
                <p key={entry.idea.id} className="story size-l">
                  <strong>{entry.idea.title}</strong> · {entry.story}
                </p>
              ))}
              <p className="detail">{counts.map(([tier, count]) => `${count} ${tier}`).join(" · ")}</p>
            </div>
            <div className="tcard-foot">
              <span>{handle.trim() || "Hackathon builder"}</span>
              <span>#BuildInPublic</span>
            </div>
          </div>
          <span className="tcard-glare" aria-hidden="true" />
        </div>
      </div>
    );
  },
);

export function useSeasonEntries() {
  const { pulls: drafts, completed } = useSession();
  return useMemo(
    () =>
      board
        .filter((idea) => completed.includes(idea.id) && drafts[idea.id])
        .map((idea) => ({
          idea,
          tier: evaluate(idea, drafts[idea.id]!).tier,
          story: drafts[idea.id]!.story.trim(),
        })),
    [drafts, completed],
  );
}

/** Overlay content shown when someone completes all eight packs. */
export function SeasonReward({ open }: { open: (tab: "kit" | "movie") => void }) {
  const { handle, track } = useSession();
  const entries = useSeasonEntries();
  const card = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const legendary = entries.filter((entry) => entry.tier === "Legendary").length;
  const text = `Full set! I collected all eight moments of my hackathon build, from ${quests.kickoff.title.toLowerCase()} to ${quests.demo.title.toLowerCase()}${legendary ? `, with ${legendary} Legendary pull${legendary > 1 ? "s" : ""}` : ""}. Which moment should I write up in more detail? ${tags}`;

  const render = useCallback(() => drawSeasonImage(card.current!, entries, handle), [entries, handle]);
  const shareFile = useShareFile(render, "postquest-season-card", entries.length === board.length);

  async function save() {
    setBusy(true);
    try {
      download(await render(), "postquest-season-card.png");
      track("card_downloaded");
      setNotice("Season card download started.");
    } catch {
      setNotice("Couldn’t print the Season card. Try again.");
    }
    setBusy(false);
  }

  async function share() {
    if (!shareFile) return;
    setBusy(true);
    try {
      const outcome = await shareImage(shareFile, text, "My PostQuest Season card");
      if (outcome === "shared") {
        track("card_shared");
        setNotice("Sent to the share sheet.");
      } else if (outcome === "failed") setNotice("Couldn’t share the image. Try downloading it instead.");
    } catch {
      setNotice("Couldn’t print the Season card. Try again.");
    }
    setBusy(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      track("post_copied");
      setNotice("Post copied.");
    } catch {
      setNotice(text);
    }
  }

  if (entries.length < board.length) {
    return (
      <>
        <div className="studio-kicker">Set bonus</div>
        <h2 id="dialog-heading">Collect all eight</h2>
        <p className="share-lede">Pull a card from every pack to unlock the holo Season card.</p>
      </>
    );
  }

  return (
    <div className="season-reward">
      <div className="season-stage">
        <SeasonCard ref={card} entries={entries} handle={handle} />
        <Burst count={40} />
      </div>
      <div>
        <div className="studio-kicker">Set bonus · Holo</div>
        <h2 id="dialog-heading">Season card unlocked</h2>
        <p className="share-lede">
          You wrote about every moment of the build. This card only exists for a full set.
        </p>
        <p className="season-post">{text}</p>
        <div className="share-actions">
          {shareFile && (
            <button className="ink-button" onClick={share} disabled={busy}>
              <Share2 size={18} /> Share card
            </button>
          )}
          <button className={`ink-button ${shareFile ? "alt" : ""}`} onClick={save} disabled={busy}>
            <Download size={18} /> {busy ? "Printing…" : "Download card"}
          </button>
          <button className="line-button" onClick={copy}>
            <Copy size={17} /> Copy post
          </button>
          <a
            className="line-button"
            href={`https://x.com/intent/post?text=${encodeURIComponent(text)}`}
            onClick={() => track("x_opened")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Post on X <ArrowUpRight size={17} />
          </a>
        </div>
        <FinaleLinks open={open} />
        <p className="share-status" role="status">
          {notice}
        </p>
      </div>
    </div>
  );
}
