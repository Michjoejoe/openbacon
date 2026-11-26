import { copyFor } from "@/lib/interview/copy";
import type { InterviewLanguage } from "@/lib/interview/types";
import type { PublicCatalogue } from "@/lib/mapping/types";
import { Wordmark } from "../brand";
import { Badge } from "../ui";

// The result everyone sees on the mapping link, once the AI lead has shared it.
export function PublicCatalogueView({ orgName, language, catalogue }: { orgName: string; language: InterviewLanguage; catalogue: PublicCatalogue }) {
  const t = copyFor(language).capture;
  return (
    <div className="flex min-h-dvh flex-col bg-surface-100 text-ink">
      <header className="mx-auto flex w-full max-w-[720px] items-center justify-between gap-3 px-4 pt-5">
        <Wordmark className="text-2xl" />
        <span className="truncate text-meta text-ink-muted">{orgName}</span>
      </header>
      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col gap-6 px-4 py-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-[30px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong md:text-[36px]">{t.catalogueTitle}</h1>
          <p className="text-body text-ink-muted">{t.catalogueLead(catalogue.responses)}</p>
        </div>
        {catalogue.ideas.length === 0 ? (
          <p className="rounded-lg border border-line bg-surface-050 px-4 py-3 text-body">{t.catalogueEmpty}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {catalogue.ideas.map((idea) => (
              <li key={idea.title} className="flex flex-col gap-2 rounded-lg border border-line bg-surface-100 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="min-w-0 text-card-title font-semibold leading-snug">{idea.title}</h2>
                  <Badge>{t.mentioned(idea.mentions)}</Badge>
                </div>
                {idea.description && <p className="text-body leading-snug text-ink-muted">{idea.description}</p>}
                <span className="text-meta font-medium">{idea.team ?? t.acrossCompany}</span>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
