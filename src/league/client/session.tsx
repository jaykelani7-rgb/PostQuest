"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Idea, IdeaId } from "../domain/ideas";
import { board } from "../domain/quests";
import type { Draft, Tier } from "../domain/rarity";
import type { FunnelStep } from "../domain/funnel";
import { trackStep } from "../server/actions";

export type TeamRef = { slug: string; name: string };

type Saved = {
  drafts: Partial<Record<IdeaId, Draft>>;
  pulls: Partial<Record<IdeaId, Draft>>;
  completed: IdeaId[];
  handle: string;
  team: TeamRef | null;
  links: Partial<Record<IdeaId, string>>;
  visitor: string;
  lastVisit: number | null;
  seasonCounted: boolean;
};

const key = "postquest:v1";
const artKey = (id: IdeaId, before = false) => `postquest:${before ? "before" : "art"}:${id}`;

function randomId() {
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(12)), (byte) =>
    byte.toString(36).padStart(2, "0"),
  ).join("");
}

function readSaved(): Saved | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

function useLeagueState() {
  const [current, setCurrent] = useState<Idea>(board[0]);
  const [drafts, setDrafts] = useState<Saved["drafts"]>({});
  const [pulls, setPulls] = useState<Saved["pulls"]>({});
  const [storageWarning, setStorageWarning] = useState(false);
  const [completed, setCompleted] = useState<IdeaId[]>([]);
  const [handle, changeHandle] = useState("");
  const [team, changeTeam] = useState<TeamRef | null>(null);
  const [links, setLinks] = useState<Saved["links"]>({});
  const [art, setArtState] = useState<Partial<Record<IdeaId, string>>>({});
  const [before, setBefore] = useState<Partial<Record<IdeaId, string>>>({});
  const [artWarning, setArtWarning] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  // Time of the previous visit, used to say which packs opened while someone was away.
  const [previousVisit, setPreviousVisit] = useState<number | null>(null);
  const visitor = useRef("");
  const seasonCounted = useRef(false);

  useEffect(() => {
    const saved = readSaved();
    visitor.current = saved?.visitor || randomId();
    if (saved) {
      setDrafts(saved.drafts ?? {});
      const collected = saved.pulls ?? saved.drafts ?? {};
      setPulls(collected);
      setCompleted(
        board
          .filter(({ id }) => saved.completed?.includes(id) && collected[id]?.story?.trim())
          .map(({ id }) => id),
      );
      changeHandle(saved.handle ?? "");
      changeTeam(saved.team ?? null);
      setLinks(saved.links ?? {});
      setPreviousVisit(saved.lastVisit ?? Date.now());
      seasonCounted.current = !!saved.seasonCounted;
    }
    if (!saved) setPreviousVisit(Date.now());
    const images: Partial<Record<IdeaId, string>> = {};
    const originals: typeof images = {};
    for (const idea of board) {
      try {
        const image = localStorage.getItem(artKey(idea.id));
        if (image) {
          images[idea.id] = image;
          const first = localStorage.getItem(artKey(idea.id, true));
          if (first) originals[idea.id] = first;
        }
      } catch {}
    }
    setArtState(images);
    setBefore(originals);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const saved: Saved = {
      drafts,
      pulls,
      completed,
      handle,
      team,
      links,
      visitor: visitor.current,
      lastVisit: Date.now(),
      seasonCounted: seasonCounted.current,
    };
    try {
      localStorage.setItem(key, JSON.stringify(saved));
      setStorageWarning(false);
    } catch {
      setStorageWarning(true);
    }
  }, [hydrated, drafts, pulls, completed, handle, team, links]);

  const track = useCallback(
    (step: FunnelStep, extra: { quest?: IdeaId; tier?: Tier } = {}) => {
      if (!visitor.current) return;
      void trackStep({ step, visitor: visitor.current, team: team?.slug, ...extra }).catch(() => {});
    },
    [team],
  );

  function update(next: Draft, id: IdeaId = current.id) {
    setDrafts((all) => ({ ...all, [id]: next }));
  }

  function complete(id: IdeaId) {
    // A half-written upgrade should never replace the pull in a binder.
    setPulls((previous) => ({ ...previous, [id]: drafts[id] }));
    if (completed.includes(id)) return;
    const next = [...completed, id];
    if (next.length === board.length && !seasonCounted.current) {
      seasonCounted.current = true;
      track("season_unlocked");
    }
    setCompleted(next);
  }

  function setHandle(name: string) {
    changeHandle(name);
    setLinks({});
  }

  function setTeam(next: TeamRef | null) {
    changeTeam(next);
    setLinks({});
  }

  function setLink(id: IdeaId, slug: string) {
    setLinks((all) => ({ ...all, [id]: slug }));
  }

  function setArt(id: IdeaId, image: string | null, first = false) {
    if (!first && !image) setArt(id, null, true);
    const save = first ? setBefore : setArtState;
    save((all) => {
      const next = { ...all };
      if (image) next[id] = image;
      else delete next[id];
      return next;
    });
    // A changed picture means an existing public link no longer matches the card.
    setLinks((all) => {
      const next = { ...all };
      delete next[id];
      return next;
    });
    try {
      if (image) localStorage.setItem(artKey(id, first), image);
      else localStorage.removeItem(artKey(id, first));
      setArtWarning(false);
    } catch {
      try {
        localStorage.removeItem(artKey(id, first));
      } catch {}
      setArtWarning(true);
    }
  }

  return {
    hydrated,
    current,
    setCurrent,
    drafts,
    pulls,
    storageWarning,
    draft: drafts[current.id],
    update,
    completed,
    complete,
    handle,
    setHandle,
    team,
    setTeam,
    links,
    setLink,
    art,
    before,
    setArt,
    artWarning,
    previousVisit,
    track,
  };
}

const Session = createContext<ReturnType<typeof useLeagueState> | null>(null);

/** Keeps drafts, pulls, pictures and team choice in this browser across refreshes. */
export function LeagueSession({ children }: { children: ReactNode }) {
  const state = useLeagueState();
  return <Session.Provider value={state}>{children}</Session.Provider>;
}

export function useSession() {
  const session = useContext(Session);
  if (!session) throw new Error("useSession must be used inside <LeagueSession>");
  return session;
}
