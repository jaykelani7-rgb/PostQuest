"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowRight, Check, Copy, Users } from "lucide-react";
import { startTeam } from "../server/actions";
import { useSession, type TeamRef } from "../client/session";

function useInvite(team: TeamRef | null) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (!team) return;
    const url = `${window.location.origin}/team/${team.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      window.prompt("Copy your invite link", url);
    }
  }
  return { copied, copy };
}

/** Start a team deck, or show the one this browser has joined. */
export function TeamPanel() {
  const { team, setTeam, hydrated } = useSession();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const invite = useInvite(team);

  if (!hydrated) return <div className="team-panel" aria-hidden="true" />;

  if (team) {
    return (
      <div className="team-panel">
        <span className="team-label">
          <Users size={16} /> Team deck
        </span>
        <p>
          You’re playing with <b>{team.name}</b>. Card links you create join the team deck.
        </p>
        <div className="team-actions">
          <Link className="line-button" href={`/team/${team.slug}`}>
            View deck <ArrowRight size={16} />
          </Link>
          <button className="line-button" onClick={invite.copy}>
            {invite.copied ? <Check size={16} /> : <Copy size={16} />}
            {invite.copied ? "Copied" : "Copy invite link"}
          </button>
          <button className="text-link small" onClick={() => setTeam(null)}>
            Leave team
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="team-panel"
      onSubmit={(event) => {
        event.preventDefault();
        setError("");
        start(async () => {
          const outcome = await startTeam(name).catch(() => ({
            ok: false as const,
            error: "Couldn’t connect. Try again.",
          }));
          if (outcome.ok) setTeam(outcome.team);
          else setError(outcome.error);
        });
      }}
    >
      <span className="team-label">
        <Users size={16} /> Team deck
      </span>
      <p>
        Playing with a team? Start a public deck and send teammates the invite link. Anyone can view it and
        join.
      </p>
      <div className="team-actions">
        <input
          aria-label="Team name"
          placeholder="Team name"
          value={name}
          maxLength={48}
          required
          onChange={(event) => setName(event.target.value)}
        />
        <button className="line-button" disabled={pending || name.trim().length < 2}>
          {pending ? "Starting…" : "Start deck"}
        </button>
      </div>
      {error && (
        <small className="field-error" role="alert">
          {error}
        </small>
      )}
    </form>
  );
}

/** Join button on a team's public deck page. */
export function JoinTeam({ team }: { team: TeamRef }) {
  const session = useSession();
  const invite = useInvite(team);
  const joined = session.team?.slug === team.slug;
  return (
    <div className="team-actions">
      {joined ? (
        <span className="joined">
          <Check size={17} /> You’re on this team
        </span>
      ) : (
        <button className="tomato" onClick={() => session.setTeam(team)} disabled={!session.hydrated}>
          Join {team.name} <ArrowRight size={18} />
        </button>
      )}
      <button className="line-button" onClick={invite.copy}>
        {invite.copied ? <Check size={16} /> : <Copy size={16} />}
        {invite.copied ? "Copied" : "Copy invite link"}
      </button>
      {joined && (
        <Link className="line-button" href="/#packs">
          Open a pack <ArrowRight size={16} />
        </Link>
      )}
    </div>
  );
}
