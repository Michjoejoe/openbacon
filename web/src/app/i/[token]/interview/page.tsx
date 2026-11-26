import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InterviewApp } from "@/components/interview/interview-app";
import { DEFAULT_MINUTES, interviewFromRound, isMinutes } from "@/lib/interview/plan";
import { isPurpose } from "@/lib/interview/purposes";
import { speechConfig } from "@/lib/interview/speech";
import { inLanguage } from "@/lib/library-da";
import { painsFor } from "@/lib/mapping/pains";
import { getPublicRound, PREVIEW_TOKEN } from "@/lib/mapping/public";

export const metadata: Metadata = { title: "Interview · Bacon" };

// The longer interview, offered after someone has sent their cards. No login.
export default async function InterviewPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ team?: string; purpose?: string; minutes?: string }> }) {
  const [{ token }, { team, purpose: asked, minutes }] = await Promise.all([params, searchParams]);
  const round = await getPublicRound(token);
  if (!round) notFound();

  const picked = team && round.teams.includes(team) ? team : null;
  // The AI lead can preview either purpose; a real link always follows its round.
  const preview = token === PREVIEW_TOKEN;
  const purpose = preview && isPurpose(asked) ? asked : round.purpose;
  // The preview shows the length the AI lead is choosing; a real link uses its round's.
  const plan = interviewFromRound(preview ? { ...round, minutes: isMinutes(Number(minutes)) ? Number(minutes) : DEFAULT_MINUTES } : round, purpose);
  // Typical tasks for the department, in the employee's language, for anyone who gets stuck.
  const suggestions = picked && purpose === "ai_use_cases" ? painsFor(picked, round.industry).slice(0, 4).map((p) => { const l = inLanguage(p, round.language); return l.pain ?? l.problem; }) : [];

  return (
    <InterviewApp
      suggestions={suggestions}
      token={token}
      team={picked}
      teams={round.teams}
      deadline={round.deadline}
      preview={token === PREVIEW_TOKEN}
      voiceEnabled={token === PREVIEW_TOKEN || !!speechConfig()}
      defaults={{
        orgName: round.orgName,
        language: round.language,
        intro: plan.intro,
        questions: plan.questions,
        minutes: plan.minutes,
        purpose,
        teams: round.teams,
      }}
    />
  );
}
