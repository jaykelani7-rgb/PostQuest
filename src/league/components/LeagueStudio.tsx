"use client";

import { BuildTools } from "./BuildTools";
import { TestSetup } from "./TargetEditor";
import { validChallenge } from "../domain/playtest";
import { addTest, rememberTest } from "../client/playtest";
import { Comparison, MeasuredChange } from "./Comparison";
import { EventMode } from "./EventMode";
import { CardQR } from "./CardQR";
import { eventCaption } from "../domain/event";
import { saveReveal } from "../client/comparison";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
  type PointerEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarPlus,
  Check,
  ChevronDown,
  Copy,
  Download,
  ImagePlus,
  Link2,
  LockKeyhole,
  Plus,
  Scissors,
  Share2,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { WritingTools, ScreenshotTool, CaptionTools } from "../../sarvam/client/Tools";
import { publishCard } from "../server/actions";
import Burst from "./Burst";
import { useShareFile } from "../client/useShareFile";
import { dataUrlToFile, download, haptic, prepareScreenshot, shareImage } from "../client/device";
import type { Idea } from "../domain/ideas";
import Pack from "./Pack";
import PromptSketch from "./PromptSketch";
import { board, cardNumber, quests } from "../domain/quests";
import { composePost, evaluate, glyphs, tiers, traits, type Draft, type Tier } from "../domain/rarity";
import type { PackState } from "../client/schedule";
import { useSession } from "../client/session";
import { CardBack, TradingCard } from "./TradingCard";
import { drawCardImage } from "../client/cardImage";

const blank: Draft = { story: "", detail: "", question: "" };
const fanfare: Record<Tier, number[]> = {
  Common: [523, 659],
  Rare: [523, 659, 784],
  Holo: [523, 659, 784, 1047],
  Legendary: [392, 523, 659, 784, 1047, 1319, 1568],
};
const buzz: Record<Tier, number[]> = {
  Common: [24],
  Rare: [24, 50, 24],
  Holo: [24, 50, 24, 50, 40],
  Legendary: [30, 40, 30, 40, 30, 40, 90],
};
const headline: Record<Tier, string> = {
  Common: "Nice pull!",
  Rare: "Rare pull!",
  Holo: "Holo pull!",
  Legendary: "Legendary pull!",
};

type Phase = "write" | "tear" | "rip" | "share";

export default function LeagueStudio({
  judge,
  idea,
  select,
  packs,
  remind,
  play,
  openNext,
  showBinder,
  showSeason,
}: {
  judge: boolean;
  idea: Idea;
  select: (idea: Idea) => void;
  packs: Record<string, PackState>;
  remind: (idea: Idea) => void;
  play: (notes?: number[]) => void;
  openNext: () => void;
  showBinder: () => void;
  showSeason: () => void;
}) {
  const session = useSession();
  const { completed, complete, handle, setHandle, team, links, setLink, art, setArt, track } = session;
  const draft = session.draft ?? blank;
  const picture = art[idea.id] ?? null;
  const before = session.before[idea.id];
  const challenge = picture ? draft.challenge : undefined;
  const needsTarget = !!challenge && !validChallenge(challenge);
  const qr = useRef<HTMLCanvasElement>(null);
  const link = links[idea.id];
  const pulled = completed.includes(idea.id) && draft.post !== undefined;
  const [phase, setPhase] = useState<Phase>(pulled && !judge ? "share" : "write");
  const [step, setStep] = useState(pulled && !judge ? 4 : 0);
  const [fresh, setFresh] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"" | "image" | "share" | "gif">("");
  const [shotError, setShotError] = useState("");
  const [publishing, startPublish] = useTransition();
  const [fromRight, setFromRight] = useState(false);
  const [tearing, setTearing] = useState(0);
  const timers = useRef<number[]>([]);
  const drag = useRef<{ x: number; tick: number; pointer: number } | null>(null);
  const didDrag = useRef(false);
  const [preparing, setPreparing] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const result = evaluate(idea, draft);
  const quest = quests[idea.id];
  const pack = packs[idea.id];
  const remaining = board.filter(
    (item) => item !== idea && !completed.includes(item.id) && !packs[item.id]?.locked,
  );
  const text = draft.post ?? composePost(idea, draft);
  const reached = useRef(result.tier);
  const url = link && typeof window !== "undefined" ? `${window.location.origin}/card/${link}` : "";
  const fullSet = completed.length === board.length;

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (phase !== "rip") {
      heading.current?.closest("dialog")?.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
    }
  }, [phase]);
  // A short chime when writing pushes the card up a tier.
  useEffect(() => {
    if (tiers.indexOf(result.tier) > tiers.indexOf(reached.current)) {
      play([784, 1175]);
      haptic(12);
    }
    reached.current = result.tier;
  }, [result.tier]);

  function edit(changes: Partial<Draft>) {
    session.update({ ...draft, ...changes, post: undefined });
    if (link) setLink(idea.id, "");
  }

  function reveal() {
    setStep(3);
    setFresh(true);
    play(fanfare[result.tier]);
    haptic(buzz[result.tier]);
  }

  function seal() {
    if (needsTarget || !draft.story.trim() || pack?.locked || preparing) return;
    setNotice("");
    setTearing(0);
    setFromRight(false);
    setStep(0);
    setPhase("tear");
  }

  function tear() {
    if (phase !== "tear" || pack?.locked) return;
    drag.current = null;
    const caption = composePost(idea, draft);
    session.update({
      ...draft,
      post: draft.eventMode ? eventCaption(caption, true) : caption,
      previousPost: caption,
    });
    track("pack_ripped", { quest: idea.id, tier: result.tier });
    complete(idea.id);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      reveal();
      setStep(4);
      setPhase("share");
      return;
    }
    setTearing(1);
    haptic([16, 30, 22]);
    play([196, 247, 294]);
    setPhase("rip");
    setStep(1);
    const at = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));
    at(380, () => setStep(2));
    at(1030, reveal);
    at(1830, () => {
      setStep(4);
      setPhase("share");
    });
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    didDrag.current = false;
    const rect = event.currentTarget.getBoundingClientRect();
    setFromRight(event.clientX > rect.x + rect.width / 2);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, tick: 0, pointer: event.pointerId };
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    const width = event.currentTarget.getBoundingClientRect().width;
    const progress = Math.min(1, Math.abs(event.clientX - drag.current.x) / (width * 0.62));
    if (progress > 0.08) didDrag.current = true;
    setTearing(progress);
    const tick = Math.floor(progress * 4);
    if (tick > drag.current.tick) {
      drag.current.tick = tick;
      haptic(8);
      play([220 + tick * 40]);
    }
    if (progress >= 1) tear();
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    setTearing(0);
  }

  function skip() {
    if (phase !== "rip") return;
    timers.current.forEach(clearTimeout);
    if (step < 3) reveal();
    setStep(4);
    setPhase("share");
  }

  async function copyPost(message = "Copied. Attach your card image for extra stopping power.") {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(message);
      track("post_copied", { quest: idea.id, tier: result.tier });
      return true;
    } catch {
      editor.current?.focus();
      editor.current?.select();
      setNotice("Text selected. Use your device’s Copy command.");
      return false;
    }
  }

  const { story, detail, question } = draft;
  const render = useCallback(async () => {
    if (!card.current) throw new Error("Card is not ready");
    return drawCardImage(
      card.current,
      idea,
      { story, detail, question },
      handle,
      result.tier,
      picture,
      undefined,
      { before, qr: url ? qr.current : null, eventMode: draft.eventMode },
    );
  }, [story, detail, question, idea, handle, result.tier, picture, before, url, draft.eventMode]);

  const filename = `postquest-${quest.title.toLowerCase().replaceAll(" ", "-")}-${result.tier.toLowerCase()}`;

  const shareFile = useShareFile(render, filename, phase === "share");

  async function saveImage() {
    setBusy("image");
    try {
      download(await render(), `${filename}.png`);
      track("card_downloaded", { quest: idea.id, tier: result.tier });
      setNotice("Download started. Attach the card to your post.");
    } catch {
      setNotice("Couldn’t print the card image. Your post text is still ready to copy.");
    }
    setBusy("");
  }

  async function exportGif() {
    if (!before || !picture || !card.current) return;
    setBusy("gif");
    try {
      const frame = (art: string, label: string) =>
        drawCardImage(card.current!, idea, draft, handle, result.tier, art, undefined, {
          label,
          qr: qr.current,
          eventMode: draft.eventMode,
        });
      await saveReveal(await frame(before, "BEFORE"), await frame(picture, "AFTER"), filename);
      track("card_downloaded", { quest: idea.id, tier: result.tier });
      setNotice("Animated reveal downloaded.");
    } catch {
      setNotice("Couldn’t create the GIF. Try the split PNG instead.");
    } finally {
      setBusy("");
    }
  }

  async function share() {
    if (!shareFile) return;
    setBusy("share");
    try {
      const outcome = await shareImage(
        shareFile,
        url ? `${text}\n\n${url}` : text,
        `${result.tier} ${quest.title} card`,
      );
      if (outcome === "shared") {
        track("card_shared", { quest: idea.id, tier: result.tier });
        setNotice(
          "Sent to the share sheet. Some apps drop the caption, so it’s worth pasting your text too.",
        );
      } else if (outcome === "failed") {
        setNotice("This device couldn’t share the image. Download it instead.");
      }
    } catch {
      setNotice("Couldn’t print the card image. Your post text is still ready to copy.");
    }
    setBusy("");
  }

  function publish() {
    startPublish(async () => {
      const form = new FormData();
      form.set("quest", idea.id);
      form.set("story", draft.story);
      form.set("detail", draft.detail);
      form.set("question", draft.question ?? "");
      form.set("handle", handle);
      if (draft.source) form.set("source", draft.source);
      if (team) form.set("team", team.slug);
      if (picture) form.set("art", dataUrlToFile(picture, `card-${idea.id}`));
      if (picture && before) form.set("before", dataUrlToFile(before, "before"));
      if (challenge) {
        try {
          addTest(form, challenge);
        } catch {
          setNotice("Enable browser storage to keep private access to the results.");
          return;
        }
      }
      const outcome = await publishCard(form).catch(() => ({
        ok: false as const,
        error: "Couldn’t connect. Try creating the link again.",
      }));
      if (!outcome.ok) {
        setNotice(outcome.error);
        return;
      }
      setLink(idea.id, outcome.slug);
      track("link_created", { quest: idea.id, tier: outcome.tier });
      if (challenge && !rememberTest({ slug: outcome.slug, task: challenge.task, fix: false })) {
        setNotice("Your playtest is live. Save this link because the binder is full.");
        return;
      }
      setNotice("Your card has a link. Anyone with it can see this card and its text.");
    });
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied.");
    } catch {
      setNotice(url);
    }
  }

  async function addScreenshot(file: File | undefined, original = false) {
    if (!file) return;
    setPreparing(true);
    setShotError("");
    try {
      const image = await prepareScreenshot(file);
      setArt(idea.id, image, original);
      if (!original && draft.challenge) edit({ challenge: { ...draft.challenge, target: null } });
    } catch {
      setShotError("That image couldn’t be read. Try a PNG or JPG screenshot.");
    } finally {
      setPreparing(false);
    }
  }

  if (phase === "write") {
    return (
      <div className="studio-grid">
        <form
          className="studio-form"
          onSubmit={(event) => {
            event.preventDefault();
            seal();
          }}
        >
          <div className="studio-kicker">
            Pack {cardNumber(idea.id)} / 08{pack?.moment ? ` · ${pack.moment}` : ""}
          </div>
          <h2 id="dialog-heading" ref={heading} tabIndex={-1}>
            {completed.includes(idea.id) ? "Upgrade your card" : "Fill your pack"}
          </h2>
          <div className="mobile-forecast" aria-live="polite">
            <Pack key={result.tier} idea={idea} material={result.tier.toLowerCase() as Lowercase<Tier>} />
            <span>
              <b>
                {glyphs[result.tier]} {result.tier}
              </b>
              <small>
                {result.earned.length}/4 traits ·{" "}
                {result.next ? `${result.needed} to ${result.next}` : "All traits earned"}
              </small>
            </span>
          </div>
          <div className="pack-select">
            <PromptSketch id={idea.id} />
            <select
              aria-label="Choose a pack"
              value={idea.id}
              onChange={(event) => select(board.find((item) => item.id === event.target.value)!)}
            >
              {board.map((item) => (
                <option key={item.id} value={item.id} disabled={packs[item.id]?.locked}>
                  {quests[item.id].title} · {item.title}
                  {packs[item.id]?.locked ? ` (opens ${packs[item.id].opensLabel})` : ""}
                </option>
              ))}
            </select>
            <ChevronDown size={18} />
          </div>
          {pack?.cue && (
            <p className="cue">Write it {pack.cue.charAt(0).toLowerCase() + pack.cue.slice(1)}.</p>
          )}

          {pack?.locked ? (
            <div className="sealed-note">
              <LockKeyhole size={18} />
              <p>
                <b>This pack is still sealed.</b> It opens {pack.opensLabel}. You can start writing now and
                rip it then.
              </p>
              <button type="button" className="line-button" onClick={() => remind(idea)}>
                <CalendarPlus size={17} /> Remind me
              </button>
            </div>
          ) : null}

          <BuildTools
            judge={judge}
            idea={idea}
            draft={draft}
            edit={edit}
            select={select}
            locked={(id) => !!packs[id]?.locked}
          />
          <WritingTools idea={idea} draft={draft} edit={edit} />
          <label className="field">
            <span>{idea.question}</span>
            <textarea
              required
              rows={3}
              maxLength={240}
              value={draft.story}
              placeholder={`e.g. ${idea.example}`}
              onChange={(event) => edit({ story: event.target.value })}
            />
          </label>
          <label className="field">
            <span>
              {idea.followUp} <em className={result.earned.includes("story") ? "on" : ""}>+ Story</em>
            </span>
            <textarea
              rows={2}
              maxLength={180}
              value={draft.detail}
              placeholder={`e.g. ${idea.detail}`}
              onChange={(event) => edit({ detail: event.target.value })}
            />
          </label>
          <label className="field">
            <span>
              Ask your readers something{" "}
              <em className={result.earned.includes("invite") ? "on" : ""}>+ Invite</em>
            </span>
            <input
              maxLength={110}
              value={draft.question ?? ""}
              placeholder={idea.invitation}
              onChange={(event) => edit({ question: event.target.value })}
            />
          </label>
          {!draft.question?.trim() && (
            <button type="button" className="suggestion" onClick={() => edit({ question: idea.invitation })}>
              <Plus size={15} strokeWidth={2.6} /> Use “{idea.invitation}”
            </button>
          )}
          <div className="field">
            <span>
              Build screenshot <em className={picture ? "on" : ""}>Card art</em>
            </span>
            {picture ? (
              <div className="shot">
                {before ? (
                  <Comparison before={before} after={picture} />
                ) : (
                  <Image
                    src={picture}
                    alt="Your screenshot, cropped for the card"
                    width={920}
                    height={520}
                    unoptimized
                  />
                )}
                <div className="shot-actions">
                  <label className="line-button">
                    <ImagePlus size={16} /> {before ? "Replace after" : "Replace"}
                    <input
                      type="file"
                      disabled={preparing}
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(event) => addScreenshot(event.target.files?.[0])}
                    />
                  </label>
                  <button
                    type="button"
                    className="line-button"
                    disabled={preparing}
                    onClick={() => {
                      setArt(idea.id, null);
                      if (draft.challenge) edit({ challenge: undefined });
                    }}
                  >
                    <X size={16} /> {before ? "Remove both" : "Remove"}
                  </button>
                </div>
                <div className="shot-actions compare-actions">
                  <label className="line-button">
                    <ImagePlus size={16} /> {before ? "Replace before" : "Add before image"}
                    <input
                      type="file"
                      aria-label="Before screenshot"
                      disabled={preparing}
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        addScreenshot(e.target.files?.[0], true);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {before && (
                    <button type="button" className="line-button" onClick={() => setArt(idea.id, null, true)}>
                      Keep after only
                    </button>
                  )}
                </div>
                <small className="compare-note">
                  {before
                    ? "Creating a card link makes both images public."
                    : "Show a change by adding an earlier version. This screenshot becomes the after image."}
                </small>
                {before && <MeasuredChange detail={draft.detail} apply={(detail) => edit({ detail })} />}
                <ScreenshotTool
                  key={picture.slice(-64) + (before?.slice(-64) || "")}
                  before={before}
                  picture={picture}
                  idea={idea}
                  draft={draft}
                  edit={edit}
                />
              </div>
            ) : (
              <label className="shot-drop">
                <ImagePlus size={20} />
                <span>
                  <b>Add a screenshot</b> to show your build or run a first-click playtest.
                </span>
                <input
                  type="file"
                  disabled={preparing}
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(event) => addScreenshot(event.target.files?.[0])}
                />
              </label>
            )}
            {(shotError || session.artWarning) && (
              <small className="field-error" role="alert">
                {shotError || "Your browser storage is full, so this screenshot won’t survive a refresh."}
              </small>
            )}
          </div>
          {picture && (
            <TestSetup src={picture} test={challenge} change={(challenge) => edit({ challenge })} />
          )}
          <label className="field">
            <span>Name on your card</span>
            <input
              maxLength={28}
              value={handle}
              placeholder="@yourhandle"
              onChange={(event) => setHandle(event.target.value)}
            />
          </label>
          <p className="privacy">
            <LockKeyhole size={14} /> Drafts are saved locally. Sarvam tools send the input you choose. We
            count anonymous pack and sharing actions. Only creating a link publishes your card here.
          </p>
        </form>

        <aside className="bay" aria-label="Rarity forecast">
          <div key={result.tier} className={`bay-pack tier-${result.tier.toLowerCase()}`}>
            <Pack idea={idea} material={result.tier.toLowerCase() as Lowercase<Tier>} />
          </div>
          <div className="forecast" aria-live="polite">
            <span className="forecast-label">Rarity forecast</span>
            <strong>
              {glyphs[result.tier]} {result.tier}
            </strong>
            <span className="forecast-next">
              {result.next
                ? `${result.needed} more trait${result.needed > 1 ? "s" : ""} for ${result.next}`
                : "Maximum rarity. Rip it!"}
            </span>
          </div>
          <div className="ladder" aria-hidden="true">
            {tiers.map((tier, i) => (
              <i key={tier} className={tiers.indexOf(result.tier) >= i ? "lit" : ""} />
            ))}
          </div>
          <ul className="checklist">
            {traits.map((trait) => {
              const on = result.earned.includes(trait.id);
              return (
                <li key={trait.id} className={on ? "on" : ""}>
                  <span className="tick">{on && <Check size={14} strokeWidth={3.4} />}</span>
                  <span>
                    <b>{trait.name}</b>
                    {trait.id === "tight" && draft.story.trim()
                      ? `${trait.goal} · ${result.length} now`
                      : trait.goal}
                  </span>
                </li>
              );
            })}
          </ul>
          <button
            className="rip-button"
            disabled={needsTarget || preparing || !draft.story.trim() || pack?.locked}
            onClick={seal}
          >
            <Sparkles size={20} />{" "}
            {preparing ? "Processing image…" : pack?.locked ? `Opens ${pack.opensLabel}` : "Seal pack"}
          </button>
          {needsTarget && (
            <p className="bay-hint">Enter at least five characters and mark the playtest target.</p>
          )}
          {!draft.story.trim() && !pack?.locked && (
            <p className="bay-hint">Answer the first question to seal your pack.</p>
          )}
        </aside>
      </div>
    );
  }

  return (
    <div className={`reveal-grid ${phase}`} data-step={step}>
      <div className="stage" onClick={skip}>
        {(phase === "tear" || phase === "rip") && (
          <span className="stage-pack-wrap">
            <Pack
              idea={idea}
              material={result.tier.toLowerCase() as Lowercase<Tier>}
              torn={step >= 1}
              className="stage-pack"
            />
            {phase === "tear" && (
              <button
                type="button"
                className={fromRight ? "tear-strip reverse" : "tear-strip"}
                style={{ "--tear": tearing } as CSSProperties}
                aria-label="Tear open the pack"
                onPointerDown={startDrag}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onClick={(event) => {
                  if (!event.detail || !didDrag.current) tear();
                }}
              >
                <span className="tear-line" />
                <span className="tear-notch">
                  <Scissors size={18} />
                </span>
              </button>
            )}
          </span>
        )}
        {phase !== "tear" && (
          <span className="card-slot">
            <span className="flip">
              <span className="face front">
                <TradingCard
                  ref={card}
                  idea={idea}
                  draft={draft}
                  handle={handle}
                  tier={result.tier}
                  art={picture}
                  before={before}
                />
              </span>
              <span className="face back">
                <CardBack />
              </span>
            </span>
            {fresh && step >= 3 && <Burst count={result.tier === "Legendary" ? 46 : 32} />}
            {fresh && step >= 3 && (
              <span className={`stamp tier-${result.tier.toLowerCase()}`}>{result.tier}</span>
            )}
          </span>
        )}
      </div>

      <div className="share-panel">
        {phase === "tear" ? (
          <>
            <div className="studio-kicker">Sealed · {result.tier} foil</div>
            <h2 id="dialog-heading" ref={heading} tabIndex={-1}>
              Tear it open
            </h2>
            <p className="share-lede">Swipe along the strip at the top of the pack.</p>
            <button className="ink-button" onClick={tear}>
              <Scissors size={18} /> Tear it for me
            </button>
            <button
              className="skip"
              onClick={() => {
                setPhase("write");
              }}
            >
              Back to writing
            </button>
          </>
        ) : phase === "rip" ? (
          <>
            <p className="ripping" id="dialog-heading" role="status">
              {step < 3 ? "Ripping your pack…" : headline[result.tier]}
            </p>
            <button className="skip" onClick={skip}>
              Skip animation
            </button>
          </>
        ) : (
          <>
            <div className="studio-kicker">
              Card {cardNumber(idea.id)}/08 · {quest.title}
            </div>
            <h2 id="dialog-heading" ref={heading} tabIndex={-1}>
              {fresh ? headline[result.tier] : "Your card"}
            </h2>
            <p className="share-lede">
              {result.next
                ? `${result.earned.length} of 4 traits. Add ${result.needed > 1 ? `${result.needed} more` : "one more"} to upgrade to ${result.next}.`
                : "All four traits. A perfect card, and a post that’s easy to read and reply to."}
            </p>
            <button
              className="upgrade"
              disabled={publishing}
              onClick={() => {
                setFresh(false);
                setPhase("write");
              }}
            >
              <ArrowLeft size={16} /> {result.next ? `Upgrade to ${result.next}` : "Edit card"}
            </button>
            {fullSet && (
              <button className="season-claim" onClick={showSeason}>
                <Trophy size={18} /> Full set! Claim your Season card <ArrowRight size={16} />
              </button>
            )}
            <label className="field post-field">
              <span>Your post</span>
              <textarea
                ref={editor}
                rows={6}
                maxLength={700}
                value={text}
                onChange={(event) => {
                  setNotice("");
                  session.update({ ...draft, post: event.target.value });
                }}
              />
            </label>
            <EventMode
              text={text}
              url={url}
              enabled={!!draft.eventMode}
              previous={draft.previousPost}
              change={(post, eventMode) => {
                session.update({
                  ...draft,
                  post,
                  eventMode,
                  previousPost: draft.eventMode ? draft.previousPost : text,
                });
                setNotice("");
              }}
            />
            <CaptionTools
              eventMode={draft.eventMode}
              text={text}
              change={(post) => {
                setNotice("");
                session.update({ ...draft, post });
              }}
            />
            <div className="share-actions">
              {shareFile ? (
                <button className="ink-button" onClick={share} disabled={!!busy}>
                  <Share2 size={18} /> {busy === "share" ? "Printing…" : "Share card"}
                </button>
              ) : (
                <button className="ink-button" onClick={() => copyPost()} disabled={!text.trim()}>
                  <Copy size={18} /> Copy post
                </button>
              )}
              <button className="ink-button alt" onClick={saveImage} disabled={!!busy}>
                <Download size={18} /> {busy === "image" ? "Printing…" : "Download card"}
              </button>
              {shareFile && (
                <button className="line-button" onClick={() => copyPost()} disabled={!text.trim()}>
                  <Copy size={17} /> Copy post
                </button>
              )}
              {before && (
                <button type="button" className="line-button" disabled={!!busy} onClick={exportGif}>
                  <Download size={17} />
                  {busy === "gif" ? "Creating GIF…" : "Save reveal GIF"}
                </button>
              )}
              <a
                className="line-button"
                href={`https://x.com/intent/post?text=${encodeURIComponent(text)}${url ? `&url=${encodeURIComponent(url)}` : ""}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track("x_opened", { quest: idea.id, tier: result.tier })}
              >
                Post on X <ArrowUpRight size={17} />
              </a>
              <a
                className="line-button"
                href={
                  url
                    ? `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`
                    : `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`
                }
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  track("linkedin_opened", { quest: idea.id, tier: result.tier });
                  void copyPost(
                    url
                      ? "LinkedIn opened with your card link. Your post text is copied, so paste it in as the caption."
                      : "LinkedIn opened. Your post text is copied in case it doesn’t appear, so paste it in.",
                  );
                }}
              >
                Post on LinkedIn <ArrowUpRight size={17} />
              </a>
            </div>

            <div className="card-link">
              {url ? (
                <>
                  <span className="card-link-label">
                    <Link2 size={15} /> Card link
                  </span>
                  <div className="card-link-row">
                    <input
                      readOnly
                      value={url}
                      aria-label="Card link"
                      onFocus={(event) => event.target.select()}
                    />
                    <button className="line-button" onClick={copyLink}>
                      <Copy size={16} /> Copy
                    </button>
                  </div>
                  {challenge && (
                    <a className="pt-link" href={url + "#playtest"}>
                      View playtest results ↗
                    </a>
                  )}
                  <CardQR url={url} canvas={qr} />
                </>
              ) : (
                <>
                  <button className="line-button" onClick={publish} disabled={publishing}>
                    <Link2 size={17} /> {publishing ? "Creating link…" : "Create card link"}
                  </button>
                  <small>
                    {challenge &&
                      "Publishes your test question. Keep this browser’s data to access private results. "}
                    {draft.source && "Includes the selected GitHub link. "}Publishes your pack answers, name
                    {before ? ", both screenshots" : picture ? ", screenshot" : ""} and card
                    {team ? ` in ${team.name}’s public deck` : " at a public link"}. Edits to the post above
                    are for your caption only.
                  </small>
                </>
              )}
            </div>

            <p className="share-status" role="status">
              {notice || "You review and publish on your chosen platform."}
            </p>
            <div className="share-next">
              <button onClick={showBinder}>View binder</button>
              {remaining.length > 0 && (
                <button className="next-pack" onClick={openNext}>
                  Open next pack <ArrowRight size={17} />
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
