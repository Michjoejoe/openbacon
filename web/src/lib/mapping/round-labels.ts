// What a round is called and which state it is in, shared by the Interviews list and a round's page.
import type { RoundSummary } from "./round";

export const roundState = (r: Pick<RoundSummary, "open" | "published">) => (r.open ? "open" : r.published ? "shared" : "closed");

/** Follow-ups are numbered in the order they were started; any other round is an interview round. */
export function roundLabels(rounds: Pick<RoundSummary, "token" | "followUp" | "startedOn">[], names: { round: string; followUpN: (n: number) => string }) {
  const followUps = rounds.filter((r) => r.followUp).sort((a, b) => a.startedOn.localeCompare(b.startedOn));
  return new Map(rounds.map((r) => [r.token, r.followUp ? names.followUpN(followUps.indexOf(r) + 1) : names.round]));
}
