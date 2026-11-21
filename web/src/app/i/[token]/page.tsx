import type { Metadata } from "next";
import { Wordmark } from "@/components/brand";
import { PublicCatalogueView } from "@/components/interview/public-catalogue";
import { QuickCapture } from "@/components/interview/quick-capture";
import { isPurpose, questionFor } from "@/lib/interview/purposes";
import { getPublicCatalogue, getPublicRound, PREVIEW_TOKEN } from "@/lib/mapping/public";

// The tab shows the round's own question, in the organisation's language.
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const round = await roundFor(params, searchParams);
  return { title: round ? `${round.question} · Bacon` : "Bacon" };
}

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ purpose?: string }> };

/**
 * The round behind a link. The AI lead's preview can ask for either purpose, and then also
 * gets that purpose's own question (in English here; the page shows it in the organisation's
 * language). A real link always follows its round.
 */
async function roundFor(params: Props["params"], searchParams: Props["searchParams"]) {
  const [{ token }, { purpose }] = await Promise.all([params, searchParams]);
  const found = await getPublicRound(token);
  if (!found || token !== PREVIEW_TOKEN || !isPurpose(purpose) || purpose === found.purpose) return found;
  return { ...found, purpose, question: questionFor(purpose, "en") };
}

// The link employees open on their phone. No login, and the same link for the whole company.
export default async function CapturePage({ params, searchParams }: Props) {
  const { token } = await params;
  const round = await roundFor(params, searchParams);

  if (!round) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col gap-4 px-4 py-10">
        <Wordmark className="text-2xl" />
        <h1 className="text-page-title font-semibold leading-tight">This link doesn&apos;t work</h1>
        <p className="text-body text-muted">Ask the person who sent it for a new one.</p>
      </main>
    );
  }
  if (round.published) {
    const catalogue = await getPublicCatalogue(token);
    if (catalogue) return <PublicCatalogueView orgName={round.orgName} language={round.language} catalogue={catalogue} />;
  }

  const preview = token === PREVIEW_TOKEN;
  return <QuickCapture token={token} round={round} preview={preview} />;
}
