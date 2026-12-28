"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowRight,
  ArrowUp,
  BellRing,
  CalendarPlus,
  LockKeyhole,
  Menu,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Mark } from "./chrome";
import type { Season } from "../server/data";
import { download, reminderFile } from "../client/device";
import Workshop from "./Workshop";
import Guide from "./Guide";
import type { Idea } from "../domain/ideas";
import LeagueStudio from "./LeagueStudio";
import Overlay from "./Overlay";
import Pack from "./Pack";
import PromptSketch from "./PromptSketch";
import { board, cardNumber, quests } from "../domain/quests";
import { evaluate, glyphs, tiers, traits, type Tier } from "../domain/rarity";
import { packStates, useClock, type PackState } from "../client/schedule";
import { SeasonCard, SeasonReward, useSeasonEntries } from "./SeasonCard";
import { useSession } from "../client/session";
import { TestShelf } from "./TargetEditor";
import { Finale } from "./Finale";
import { FinaleLinks } from "./FinaleLinks";
import { TeamPanel } from "./TeamPanel";
import { TradingCard } from "./TradingCard";
import useSounds from "../client/useSounds";

type Panel = "judge" | "studio" | "guide" | "research" | "season" | "movie" | "kit" | null;
type Packs = Record<string, PackState>;

function Header({ start, sound, toggle }: { start: () => void; sound: boolean; toggle: () => void }) {
  const { completed, team } = useSession();
  const [menu, setMenu] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menu) return;
    const away = (event: Event) => {
      if (!bar.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
    };
  }, [menu]);

  return (
    <header
      className="league-header"
      ref={bar}
      onClick={(event) => {
        if (!button.current?.contains(event.target as Node)) setMenu(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && menu) {
          setMenu(false);
          button.current?.focus();
        }
      }}
    >
      <div className="league-bounds header-row">
        <a href="#top" className="brand" aria-label="PostQuest home">
          <Mark />
          PostQuest
        </a>
        <nav id="league-nav" aria-label="Main" className={menu ? "open" : ""}>
          <a href="#packs">Packs</a>
          <a href="#rarity">Rarity</a>
          <a href="#tools">Tools</a>
          <a href="#binder">
            Binder <span className="count">{completed.length}/8</span>
          </a>
          {team && (
            <Link href={`/team/${team.slug}`} className="team-chip">
              <Users size={15} /> {team.name}
            </Link>
          )}
        </nav>
        <div className="header-tools">
          <button
            className="sound-toggle"
            onClick={toggle}
            aria-label="Sound effects"
            aria-pressed={sound}
            title={`Turn sound ${sound ? "off" : "on"}`}
          >
            {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
          </button>
          <button className="tomato header-cta" onClick={start}>
            Open a pack
          </button>
          <button
            ref={button}
            className="menu-toggle"
            aria-label="Navigation menu"
            aria-expanded={menu}
            aria-controls="league-nav"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}

const samples: [Idea, Tier][] = [
  [board[0], "Rare"],
  [board[3], "Legendary"],
  [board[1], "Holo"],
];

function Hero({ start, open, name }: { name?: string; start: () => void; open: (idea: Idea) => void }) {
  const press = (idea: Idea) => (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open(idea);
    }
  };
  return (
    <section className="mat" id="top">
      <span className="ruler" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => (
          <b key={i} style={{ left: `${(i + 1) * 150}px` }}>
            {i + 1}
          </b>
        ))}
      </span>
      <span className="mat-guide" aria-hidden="true">
        <i>45°</i>
      </span>
      <div className="league-bounds mat-layout">
        <div className="mat-copy">
          <span className="dymo">{name || "Series 07 · Hackathon edition"}</span>
          <h1>
            <span className="line">Write it.</span>
            <span className="line torn">
              <span className="sr-only">Rip it.</span>
              <span className="piece upper" aria-hidden="true">
                Rip it.
              </span>
              <span className="piece lower" aria-hidden="true">
                Rip it.
              </span>
            </span>
            <span className="line flex">Flex it.</span>
          </h1>
          <p>
            Turn a win, a bug or a 2 a.m. breakthrough into a collectible card. Type it or speak it with
            Sarvam AI, then share your story in 11 languages.
          </p>
          <div className="mat-actions">
            <button className="tomato" onClick={start}>
              Open a pack <ArrowRight size={21} strokeWidth={2.6} />
            </button>
            <a className="mat-link" href="#rarity">
              How rarity works
            </a>
          </div>
        </div>
        <div className="hand">
          <span className="sticker" aria-hidden="true">
            8 packs
            <br />4 rarities
          </span>
          {samples.map(([idea, tier], i) => (
            <div
              key={idea.id}
              className={`hand-slot slot-${i}`}
              role="button"
              tabIndex={0}
              aria-label={`Open the ${quests[idea.id].title} pack`}
              onClick={() => open(idea)}
              onKeyDown={press(idea)}
            >
              <TradingCard
                idea={idea}
                draft={{ story: idea.example, detail: idea.detail, question: idea.invitation }}
                tier={tier}
                sample
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function PackGrid({
  open,
  packs,
  remind,
  now,
}: {
  open: (idea: Idea) => void;
  packs: Packs;
  remind: (idea: Idea) => void;
  now: number;
}) {
  const { completed, drafts, pulls, previousVisit, hydrated } = useSession();
  // Packs that unlocked since this browser last visited.
  const fresh = hydrated
    ? board.filter((idea) => {
        const opens = packs[idea.id].opensAt;
        return (
          opens && previousVisit && opens > previousVisit && opens <= now && !completed.includes(idea.id)
        );
      })
    : [];
  const scheduled = board.filter((idea) => packs[idea.id].locked);

  return (
    <section className="packs" id="packs">
      <div className="league-bounds">
        <div className="section-head">
          <span className="dymo small">01</span>
          <h2>Pick a pack</h2>
          <p>Eight hackathon moments. Packs open as the event unfolds. Your words decide the rarity.</p>
        </div>
        {fresh.length > 0 && (
          <div className="drop-banner" role="status">
            <BellRing size={20} />
            <p>
              <b>{fresh.map((idea) => packs[idea.id].moment).join(" and ")}</b>{" "}
              {fresh.length === 1 ? "is" : "are"} now open.
            </p>
            <button className="line-button" onClick={() => open(fresh[0])}>
              Open it <ArrowRight size={16} />
            </button>
          </div>
        )}
        <div className="pack-grid">
          {board.map((idea) => {
            const draft = pulls[idea.id] ?? drafts[idea.id];
            const done = completed.includes(idea.id) && draft;
            const pack = packs[idea.id];
            return (
              <div key={idea.id} className={`pack-cell ${pack.locked ? "locked" : ""}`}>
                <button className="pack-tile" onClick={() => open(idea)}>
                  <Pack idea={idea} torn={!!done} />
                  {pack.locked && (
                    <span className="seal-stamp" aria-hidden="true">
                      <LockKeyhole size={15} /> Sealed
                    </span>
                  )}
                  <span className="pack-label">
                    <b>{quests[idea.id].task}</b>
                    <span className={done ? "pulled" : ""}>
                      {done
                        ? `Pulled · ${glyphs[evaluate(idea, draft).tier]} ${evaluate(idea, draft).tier}`
                        : pack.locked
                          ? `Opens ${pack.opensLabel}`
                          : draft?.story.trim()
                            ? "Draft in progress"
                            : pack.moment}
                    </span>
                  </span>
                </button>
                {pack.locked && (
                  <button className="remind" onClick={() => remind(idea)}>
                    <CalendarPlus size={15} /> Remind me
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {scheduled.length > 0 && (
          <p className="schedule-note">
            Sealed packs open at their moment in the event. Add a reminder and your calendar will nudge you.
          </p>
        )}
      </div>
    </section>
  );
}

function Rarity({ research }: { research: () => void }) {
  return (
    <section className="rarity" id="rarity">
      <div className="league-bounds rarity-layout">
        <div className="section-head">
          <span className="dymo small">02</span>
          <h2>How to pull a Legendary</h2>
          <p>
            Rarity isn’t random. Every trait you add upgrades your card, and makes your post easier to read
            and reply to.
          </p>
          <button className="text-link" onClick={research}>
            Read the research behind it <ArrowRight size={17} />
          </button>
        </div>
        <ol className="index-cards">
          {traits.map((trait, i) => (
            <li key={trait.id}>
              <span className="index-no">0{i + 1}</span>
              <h3>{trait.name}</h3>
              <p className="goal">{trait.goal}</p>
              <p>{trait.why}</p>
            </li>
          ))}
        </ol>
        <div className="tier-row">
          {tiers.map((tier, i) => (
            <div key={tier} className={`tier-chip mat-${tier.toLowerCase()}`}>
              <b>
                {glyphs[tier]} {tier}
              </b>
              <span>{i === 0 ? "0–1 traits" : `${i + 1} traits`}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Binder({
  finale,
  open,
  start,
  season,
}: {
  open: (idea: Idea) => void;
  start: () => void;
  finale: (tab: "kit" | "movie") => void;
  season: () => void;
}) {
  const { completed, pulls: drafts, handle, art, before } = useSession();
  const entries = useSeasonEntries();
  const owned = entries.length;
  const full = owned === board.length;
  return (
    <section className="binder" id="binder">
      <div className="league-bounds binder-layout">
        <div className="section-head">
          <span className="dymo small">03</span>
          <h2>Your binder</h2>
          <p className="tally">
            <b>{owned}</b>/8 cards
          </p>
          <span className="tally-bar" aria-hidden="true">
            {board.map((idea) => (
              <i key={idea.id} className={completed.includes(idea.id) ? "on" : ""} />
            ))}
          </span>
          <p>
            {full
              ? "Full set. Every moment of your build, collected, plus a holo Season card."
              : owned
                ? "Keep going. Fill every pocket to unlock the holo Season card."
                : "Your pulls land here and stay saved in this browser."}
          </p>
          {full ? (
            <button className="tomato" onClick={season}>
              See your Season card <ArrowRight size={19} />
            </button>
          ) : (
            <button className="tomato" onClick={start}>
              {owned ? "Open next pack" : "Open your first pack"} <ArrowRight size={19} />
            </button>
          )}
          {owned > 0 && <FinaleLinks open={finale} />}
          <TestShelf />
          <TeamPanel />
        </div>
        <div className="binder-cover">
          <span className="rings" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <div className="pockets">
            {board.map((idea) => {
              const draft = drafts[idea.id];
              const title = quests[idea.id].title;
              return (
                <div className="pocket" data-pack-id={idea.id} key={idea.id}>
                  {completed.includes(idea.id) && draft ? (
                    <>
                      <TradingCard
                        idea={idea}
                        draft={draft}
                        handle={handle}
                        art={art[idea.id]}
                        before={before[idea.id]}
                        interactive={false}
                      />
                      <button
                        className="pocket-hit"
                        aria-label={`View your ${title} card`}
                        onClick={() => open(idea)}
                      />
                    </>
                  ) : (
                    <button
                      className="pocket-empty"
                      onClick={() => open(idea)}
                      aria-label={`Open the ${title} pack`}
                    >
                      <PromptSketch id={idea.id} />
                      <span>{cardNumber(idea.id)}</span>
                      {title}
                    </button>
                  )}
                </div>
              );
            })}
            {full ? (
              <div className="pocket">
                <SeasonCard entries={entries} handle={handle} />
                <button className="pocket-hit" aria-label="View your Season card" onClick={season} />
              </div>
            ) : (
              <div className="pocket bonus">
                <span>?</span>
                Season card
                <small>Collect all 8</small>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function League({ season, renderedAt }: { season: Season | null; renderedAt: number }) {
  const { current, setCurrent, drafts, completed, track } = useSession();
  const [panel, setPanel] = useState<Panel>(null);
  const { sound, toggle, play } = useSounds();
  const { now, local } = useClock(renderedAt);
  const packs = packStates(season?.packs ?? [], now, local);
  const next = (except?: Idea) =>
    board.find((idea) => idea !== except && !completed.includes(idea.id) && !packs[idea.id].locked);

  const sealed = packs[current.id].locked;
  const opened = useRef<Idea["id"] | null>(null);
  useEffect(() => {
    if (panel !== "studio" || sealed) {
      opened.current = null;
    } else if (opened.current !== current.id && !completed.includes(current.id)) {
      opened.current = current.id;
      track("pack_opened", { quest: current.id });
    }
  }, [panel, sealed, completed, current.id, track]);

  function open(idea: Idea) {
    play([523, 784]);
    setCurrent(idea);
    setPanel("studio");
  }

  function start() {
    const inProgress = board.find(
      (idea) => !completed.includes(idea.id) && !packs[idea.id].locked && drafts[idea.id]?.story.trim(),
    );
    const upcoming = board
      .filter((idea) => !completed.includes(idea.id) && packs[idea.id].locked)
      .sort((a, b) => packs[a.id].opensAt! - packs[b.id].opensAt!)[0];
    open(inProgress ?? next() ?? upcoming ?? current);
  }

  function remind(idea: Idea) {
    const pack = packs[idea.id];
    if (!pack.opensAt) return;
    const title = quests[idea.id].title;
    const url = reminderFile({
      title: `Open the ${title} pack on PostQuest`,
      start: new Date(pack.opensAt),
      description: `${pack.cue ? `${pack.cue}: ` : ""}${quests[idea.id].task}. ${window.location.origin}`,
      url: window.location.origin,
    });
    download(url, `postquest-${title.toLowerCase().replaceAll(" ", "-")}.ics`);
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  return (
    <div className="league">
      <Header start={start} sound={sound} toggle={toggle} />
      <main>
        <Hero start={start} open={open} name={season?.name} />
        <Workshop
          judge={() => {
            setCurrent(board.find((idea) => idea.id === "demo" && !packs.demo.locked) ?? next() ?? current);
            setPanel("judge");
          }}
        />
        <PackGrid open={open} packs={packs} remind={remind} now={now} />
        <Rarity research={() => setPanel("research")} />
        <Binder finale={setPanel} open={open} start={start} season={() => setPanel("season")} />
      </main>
      <footer className="league-footer">
        <div className="league-bounds footer-row">
          <a href="#top" className="brand" aria-label="PostQuest home">
            <Mark />
            PostQuest
          </a>
          <Link href="/organizer" prefetch={false}>
            Organizer
          </Link>
          <button onClick={() => setPanel("guide")}>How it works</button>
          <button onClick={() => setPanel("research")}>Research</button>
          <a href="#top">
            Back to top <ArrowUp size={16} />
          </a>
        </div>
      </footer>
      {panel && (
        <Overlay
          key={panel}
          className={
            panel === "movie" || panel === "kit"
              ? "overlay finale"
              : panel === "studio" || panel === "judge" || panel === "season"
                ? "overlay league-studio"
                : "overlay"
          }
          close={() => setPanel(null)}
        >
          {panel === "studio" || panel === "judge" ? (
            <LeagueStudio
              judge={panel === "judge"}
              key={current.id}
              idea={current}
              select={open}
              packs={packs}
              remind={remind}
              play={play}
              openNext={() => {
                const upcoming = next(current);
                if (upcoming) open(upcoming);
              }}
              showBinder={() => {
                setPanel(null);
                requestAnimationFrame(() =>
                  document.getElementById("binder")?.scrollIntoView({ behavior: "smooth" }),
                );
              }}
              showSeason={() => setPanel("season")}
            />
          ) : panel === "season" ? (
            <SeasonReward open={setPanel} />
          ) : panel === "movie" || panel === "kit" ? (
            <Finale tab={panel} />
          ) : (
            <Guide showResearch={panel === "research"} learn={() => setPanel("research")} start={start} />
          )}
        </Overlay>
      )}
    </div>
  );
}
