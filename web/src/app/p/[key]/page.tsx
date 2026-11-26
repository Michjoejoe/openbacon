import type { Metadata } from "next";
import { headers } from "next/headers";
import { Wordmark } from "@/components/brand";
import { PulseForm } from "@/components/programmes/pulse-form";
import { ButtonLink } from "@/components/ui";
import { programmeCopy } from "@/lib/programmes/copy";
import { getPublicProgramme } from "@/lib/programmes/store";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ key: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPublicProgramme((await params).key);
  return { title: p ? `${p.programme} · Bacon` : "Bacon", robots: { index: false, follow: false } };
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="theme-light dots-md flex min-h-dvh flex-col bg-surface-000 md:bg-surface-100">
      <main className="mx-auto flex w-full max-w-[560px] flex-col gap-6 px-4 py-8 md:my-16 md:rounded-3xl md:bg-surface-000 md:px-10 md:py-10 md:shadow-ring-1">{children}</main>
    </div>
  );
}

// The respondent's standing page: the conversation that is open now, if any, and this week's
// pulse. Light, phone first, no login. The link is the only key and stays the same for the whole programme.
export default async function ProgrammeRespondentPage({ params }: Props) {
  const { key } = await params;
  const p = await getPublicProgramme(key);

  if (!p) {
    const lang = ((await headers()).get("accept-language") ?? "").toLowerCase().startsWith("da") ? "da" : "en";
    return (
      <Shell>
        <Wordmark className="text-2xl" />
        <p className="text-body text-ink-muted">{programmeCopy(lang).broken}</p>
      </Shell>
    );
  }

  const copy = programmeCopy(p.language);
  const interviewUrl = p.stage ? `/i/${p.stage.token}/interview${p.team ? `?team=${encodeURIComponent(p.team)}` : ""}` : null;

  return (
    <Shell>
      <div className="flex flex-col gap-2">
        <Wordmark className="text-2xl" />
        <p className="text-meta font-medium text-ink-subtle">{p.programme}</p>
      </div>

      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong">{p.team && p.respondentMode === "employees" ? `${p.team} · ${p.orgName}` : p.orgName}</h1>
        <p className="text-body text-ink-muted">{copy.intro}</p>
      </div>

      {p.stage && interviewUrl ? (
        <section className="flex flex-col gap-3 rounded-2xl bg-surface-100 p-5 shadow-ring-1">
          <h2 className="text-card-title text-ink-strong">{copy.stageTitle[p.stage.stage]}</h2>
          <p className="text-body text-ink-muted">{copy.stageText[p.stage.stage]}</p>
          <ButtonLink href={interviewUrl} size="lg" className="self-start">
            {copy.stageStart}
          </ButtonLink>
        </section>
      ) : null}

      {p.running && p.week ? (
        <section className="flex flex-col gap-4 border-t border-line pt-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-[26px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong">{copy.pulseTitle}</h2>
            <p className="text-body text-ink-muted">{copy.pulseLead}</p>
          </div>
          <PulseForm programmeKey={key} language={p.language} mode={p.respondentMode} baselineTools={p.baselineTools} already={p.answered} />
        </section>
      ) : (
        !p.stage && <p className="rounded-2xl bg-surface-100 p-5 text-body text-ink-muted shadow-ring-1">{p.running ? copy.nothingOpen : copy.notRunning}</p>
      )}

      <p className="text-meta text-ink-subtle">{copy.aiNote}</p>
    </Shell>
  );
}
