"use client";

import { useEffect, useState } from "react";
import type { Season } from "../server/data";
import type { IdeaId } from "../domain/ideas";
import { board, quests } from "../domain/quests";

export type PackState = {
  moment: string;
  cue: string | null;
  opensAt: number | null;
  locked: boolean;
  opensLabel: string;
};

function label(time: number, local: boolean) {
  // Before hydration both server and browser format in UTC so the markup matches.
  return new Intl.DateTimeFormat(local ? undefined : "en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    ...(local ? {} : { timeZone: "UTC", timeZoneName: "short" }),
  }).format(time);
}

/** The current time, starting from the server render so the first paint matches. */
export function useClock(renderedAt: number) {
  const [clock, setClock] = useState({ now: renderedAt, local: false });
  useEffect(() => {
    const tick = () => setClock({ now: Date.now(), local: true });
    tick();
    const timer = window.setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return clock;
}

export function packStates(packs: Season["packs"], now: number, local: boolean) {
  const states = {} as Record<IdeaId, PackState>;
  for (const idea of board) {
    const pack = packs.find((entry) => entry.quest === idea.id);
    const opensAt = pack?.opensAt ? Date.parse(pack.opensAt) : null;
    states[idea.id] = {
      moment: pack?.moment ?? quests[idea.id].title,
      cue: pack?.cue ?? null,
      opensAt,
      locked: opensAt !== null && opensAt > now,
      opensLabel: opensAt ? label(opensAt, local) : "",
    };
  }
  return states;
}
