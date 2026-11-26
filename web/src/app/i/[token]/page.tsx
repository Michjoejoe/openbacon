import type { Metadata } from "next";
import { Wordmark } from "@/components/brand";
import { PublicCatalogueView } from "@/components/interview/public-catalogue";
import { QuickCapture } from "@/components/interview/quick-capture";
import { headers } from "next/headers";
import { copyFor } from "@/lib/interview/copy";
import { isPurpose, PURPOSES, questionFor } from "@/lib/interview/purposes";
import { getPublicCatalogue, getPublicRound, PREVIEW_TOKEN } from "@/lib/mapping/public";

// The tab shows the round's own question, in the organisation's language.
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const round = await roundFor(params, searchParams);
  return { title: round ? `${round.question} · Bacon` : "Bacon" };
}

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ purpose?: string; minutes?: string }> };

/**
 * The round behind a link. The AI lead's preview can ask for either purpose. Bacon's own default
 * questions are shown in the organisation's language; one the AI lead wrote, as written.
 * A real link always follows its round.
 */
async function roundFor(params: Props["params"], searchParams: Props["searchParams"]) {
  const [{ token }, { purpose: asked, minutes }] = await Promise.all([params, searchParams]);
  const found = await getPublicRound(token);
  if (!found) return null;
  const purpose = token === PREVIEW_TOKEN && isPurpose(asked) ? asked : found.purpose;
  const isDefault = PURPOSES.some((p) => found.question === questionFor(p, "en") || found.question === questionFor(p, "da"));
  const question = isDefault || purpose !== found.purpose ? questionFor(purpose, found.language) : found.question;
  // The preview shows the length the AI lead is choosing.
  return { ...found, purpose, question, ...(token === PREVIEW_TOKEN && minutes ? { minutes: Number(minutes) } : {}) };
}

// The link employees open on their phone. No login, and the same link for the whole company.
export default async function CapturePage({ params, searchParams }: Props) {
  const { token } = await params;
  const round = await roundFor(params, searchParams);

  if (!round) {
    // No round, so no organisation language: follow the visitor's browser instead.
    const lang = ((await headers()).get("accept-language") ?? "").toLowerCase().startsWith("da") ? "da" : "en";
    const t = copyFor(lang).capture;
    return (
      <div className="dots-md flex min-h-dvh flex-col bg-surface-000 md:bg-surface-100">
        <main className="mx-auto flex w-full max-w-[560px] flex-col gap-4 px-4 py-10 md:my-16 md:rounded-3xl md:bg-surface-000 md:px-10 md:shadow-ring-1">
          <Wordmark className="text-2xl" />
          <h1 className="text-[30px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong md:text-[36px]">{t.brokenTitle}</h1>
          <p className="text-body text-ink-muted">{t.brokenLead}</p>
        </main>
      </div>
    );
  }
  if (round.published) {
    const catalogue = await getPublicCatalogue(token);
    if (catalogue) return <PublicCatalogueView orgName={round.orgName} language={round.language} catalogue={catalogue} />;
  }

  const preview = token === PREVIEW_TOKEN;
  return <QuickCapture token={token} round={round} preview={preview} />;
}
