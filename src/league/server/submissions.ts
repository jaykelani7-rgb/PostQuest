import type { Access } from "payload";

// Only the allowlisted Local API writes below can publish on behalf of guests.
// The REST and GraphQL endpoints never receive this server-side context.
export const submission = { overrideAccess: false, context: { leagueSubmission: true } } as const;
export const canSubmit: Access = ({ req }) =>
  req.user?.collection === "admins" || req.context.leagueSubmission === true;

export function linkCode() {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => alphabet[b % alphabet.length]).join("");
}

export function isSealed(
  packs: { quest: string; opensAt?: string | null }[] | null | undefined,
  quest: string,
) {
  const date = packs?.find((pack) => pack.quest === quest)?.opensAt;
  return !!date && Date.parse(date) > Date.now();
}
