import "server-only";
import { getOrganization, getTeams } from "../data";
import { MIN_GROUP_SIZE } from "../privacy";
import { createClient } from "../supabase/server";
import { isFix, isKind, purposeOr } from "../interview/purposes";
import { countDemoMentions, memory } from "./demo";
import { demoProgress } from "./progress";
import type { CaptureCard, MyAnswer, PublicCatalogue, PublicRound, SubmitResult } from "./types";

// The employee side. Employees have no account, so with Supabase every call goes through a
// database function that only takes the round's token (and their own answer's key).

export const PREVIEW_TOKEN = "preview";

export async function getPublicRound(token: string): Promise<PublicRound | null> {
  const supabase = await createClient();
  if (token === PREVIEW_TOKEN || !supabase) {
    const [org, teams] = await Promise.all([getOrganization(), getTeams()]);
    const round = memory.baconRound;
    if (token !== PREVIEW_TOKEN && round?.token !== token) return null;
    return {
      orgName: org.name,
      question: round?.question ?? "What takes too long in your week?",
      purpose: purposeOr(round?.purpose),
      deadline: round?.deadline ?? new Date().toISOString().slice(0, 10),
      industry: round?.industry ?? null,
      language: "da",
      open: !round?.published,
      published: round?.published ?? false,
      teams: round?.departments.map((d) => d.name) ?? teams,
    };
  }
  const { data } = await supabase.rpc("mapping_public", { p_token: token });
  if (!data) return null;
  // Older databases don't send a purpose yet: those rounds are AI use cases.
  return { ...(data as PublicRound), purpose: purposeOr((data as { purpose?: unknown }).purpose) };
}

const toPayload = (cards: CaptureCard[]) =>
  cards.map((c) => ({ title: c.title, minutesPerWeek: Math.round(c.minutesPerWeek), idea: c.aiIdea?.text ?? null, libraryId: c.libraryId, kind: c.kind ?? "task", otherTeams: c.otherTeams ?? [], fix: c.fix ?? null }));

export async function submitCards(token: string, team: string, cards: CaptureCard[], mode: "quick" | "interview" = "quick"): Promise<SubmitResult | null> {
  if (token === PREVIEW_TOKEN) return { teamResponses: 0, minGroupSize: MIN_GROUP_SIZE, same: {}, editKey: null };
  const payload = toPayload(cards);

  const supabase = await createClient();
  if (supabase) {
    const { data, error } = await supabase.rpc("mapping_submit", { p_token: token, p_team: team, p_cards: payload, p_mode: mode });
    if (error) return null;
    return data as SubmitResult;
  }

  const round = memory.baconRound;
  if (round?.token !== token || !round.departments.some((d) => d.name === team)) return null;
  const key = crypto.randomUUID().replaceAll("-", "");
  round.answers.push({ key, team, cards });
  const inTeam = round.answers.filter((a) => a.team === team);
  const same: Record<string, number> = {};
  if (inTeam.length >= MIN_GROUP_SIZE) {
    for (const c of inTeam.flatMap((a) => a.cards)) if (c.libraryId) same[c.libraryId] = (same[c.libraryId] ?? -1) + 1;
  }
  countDemoMentions(round, cards, 1);
  return { teamResponses: inTeam.length, minGroupSize: MIN_GROUP_SIZE, same, editKey: key };
}

/* Someone's own answer ------------------------------------------------------- */

export async function getAnswer(token: string, key: string): Promise<MyAnswer | null> {
  const supabase = await createClient();
  if (!supabase) {
    const answer = memory.baconRound?.token === token ? memory.baconRound.answers.find((a) => a.key === key) : null;
    return answer ? { team: answer.team, cards: answer.cards } : null;
  }
  const { data } = await supabase.rpc("mapping_mine", { p_token: token, p_key: key });
  if (!data) return null;
  const answer = data as { team: string; cards: { id: string; title: string; minutesPerWeek: number; idea: string | null; libraryId: string | null; kind?: unknown; otherTeams?: unknown; fix?: unknown }[] };
  return {
    team: answer.team,
    cards: answer.cards.map((c) => ({
      id: c.id,
      title: c.title,
      minutesPerWeek: c.minutesPerWeek,
      whyManual: null,
      aiIdea: c.idea ? { text: c.idea, hoursSavedPerWeek: 0 } : null,
      libraryId: c.libraryId,
      kind: isKind(c.kind) ? c.kind : "task",
      otherTeams: Array.isArray(c.otherTeams) ? c.otherTeams.filter((t): t is string => typeof t === "string") : [],
      fix: isFix(c.fix) ? c.fix : null,
    })),
  };
}

export async function updateAnswer(token: string, key: string, cards: CaptureCard[]): Promise<boolean> {
  const supabase = await createClient();
  if (!supabase) {
    const round = memory.baconRound;
    const answer = round?.token === token ? round.answers.find((a) => a.key === key) : null;
    if (!round || !answer) return false;
    countDemoMentions(round, answer.cards, -1);
    answer.cards = cards;
    countDemoMentions(round, cards, 1);
    return true;
  }
  const { data } = await supabase.rpc("mapping_update", { p_token: token, p_key: key, p_cards: toPayload(cards) });
  return data === true;
}

/** Opt-in: a name next to the use cases someone picked, kept apart from their answer. Empty clears it. */
export async function saveVolunteer(token: string, key: string, contact: string, titles: string[]): Promise<boolean> {
  const supabase = await createClient();
  if (!supabase) return true;
  const { data } = await supabase.rpc("mapping_volunteer", { p_token: token, p_key: key, p_contact: contact, p_titles: titles });
  return data === true;
}

export async function deleteAnswer(token: string, key: string): Promise<boolean> {
  const supabase = await createClient();
  if (!supabase) {
    const round = memory.baconRound;
    const answer = round?.token === token ? round.answers.find((a) => a.key === key) : null;
    if (!round || !answer) return false;
    countDemoMentions(round, answer.cards, -1);
    round.answers = round.answers.filter((a) => a !== answer);
    return true;
  }
  const { data } = await supabase.rpc("mapping_delete", { p_token: token, p_key: key });
  return data === true;
}

/** The shared result. Null until the AI lead has published it. */
export async function getPublicCatalogue(token: string): Promise<PublicCatalogue | null> {
  const supabase = await createClient();
  if (!supabase) {
    const round = memory.baconRound;
    if (round?.token !== token || !round.published) return null;
    const progress = demoProgress(round);
    const big = new Set(progress.teams.filter((t) => t.responses >= MIN_GROUP_SIZE).map((t) => t.name));
    const ideas = progress.responses < MIN_GROUP_SIZE ? [] : round.ideas.filter((u) => u.mentions > 0).map((u) => ({ title: u.title, description: u.description, mentions: u.mentions, team: big.has(u.team) ? u.team : null }));
    return { responses: progress.responses, ideas };
  }
  const { data } = await supabase.rpc("mapping_catalogue", { p_token: token });
  return (data as PublicCatalogue | null) ?? null;
}
