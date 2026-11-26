"use client";

import Link from "next/link";
import { useFormat, useT } from "@/lib/i18n/client";
import { SOURCES, type Source } from "@/lib/nav";
import { useStartPlan } from "@/lib/start-plan";
import { GlyphTile } from "./module-tile";
import { Badge, PageIntro, type Tint } from "./ui";

// The assistants customers will ask Bacon from, through the MCP connector. Not live yet.
const ASSISTANTS: { id: "claude" | "chatgpt"; name: string; tint: Tint }[] = [
  { id: "claude", name: "Claude", tint: "cat" },
  { id: "chatgpt", name: "ChatGPT", tint: "docs" },
];

// Every source Bacon can read from, and where each one stands.
export function ConnectionsOverview() {
  const t = useT().connections.overview;
  const nav = useT().nav;
  const format = useFormat();
  const plan = useStartPlan();
  const chosen = new Set(plan.sources ?? []);
  const connected = SOURCES.filter((s) => chosen.has(s.id)).length;
  const upcoming = SOURCES.filter((s) => !s.live && !chosen.has(s.id));

  return (
    <main className="flex flex-col gap-8">
      <PageIntro title={nav.connections}>
        {connected ? `${t.connected(connected, SOURCES.length)}. ` : `${t.whereBaconLooks}. `}
        {t.readOnly}
      </PageIntro>

      <section aria-labelledby="sources-title" className="flex flex-col gap-3">
        <h2 id="sources-title" className="text-card-title text-ink-strong">
          {t.sourcesTitle}
        </h2>
        <ul className="flex flex-col gap-2">
          {SOURCES.filter((s) => s.live || chosen.has(s.id)).map((source) => (
            <SourceRow key={source.id} source={source} chosen={chosen.has(source.id)} />
          ))}
        </ul>
        {upcoming.length > 0 && <p className="text-meta text-ink-muted">{t.comingSoon(format.list(upcoming.map((s) => s.name)))}</p>}
      </section>

      {/* Customers ask Bacon from their own assistant (lib/mcp), not from a chat in the app. */}
      <section aria-labelledby="assistants-title" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="assistants-title" className="text-card-title text-ink-strong">
            {t.assistantsTitle}
          </h2>
          <p className="max-w-[640px] text-small text-ink-muted">{t.assistantsLead}</p>
        </div>
        <ul className="grid gap-2 md:grid-cols-2">
          {ASSISTANTS.map((a) => (
            <li key={a.id} className="flex items-start gap-4 glass rounded-2xl bg-surface-100 p-5 shadow-ring-1">
              <GlyphTile glyph="ask" tint={a.tint} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-card-title text-ink-strong">{a.name}</span>
                  <Badge size="sm">{t.soonBadge}</Badge>
                </span>
                <span className="text-small text-ink-muted">{t.assistants[a.id]}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function SourceRow({ source, chosen }: { source: Source; chosen: boolean }) {
  const messages = useT().connections;
  const t = messages.overview;
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 glass rounded-2xl bg-surface-100 px-5 py-4 shadow-ring-1">
      <div className="flex min-w-[220px] flex-1 flex-col gap-0.5">
        <span className="text-card-title text-ink-strong">{source.name}</span>
        <span className="text-meta text-ink-muted">{messages.finds[source.id] ?? source.finds}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {source.live && chosen && <Badge>{t.connectedBadge}</Badge>}
        {!source.live && chosen && <Badge>{t.selectedBadge}</Badge>}
        {source.live &&
          (chosen ? (
            <Link
              href={`/connections/${source.id}`}
              className="inline-flex min-h-control items-center rounded-pill border border-line-control bg-surface-200 px-4 text-small font-medium text-ink-strong no-underline hover:bg-surface-300 lg:min-h-10"
            >
              {t.seeFound}
            </Link>
          ) : (
            // A plain link: connecting leaves the app for the provider's sign-in page.
            <a
              href={`/api/connect/${source.id}/start`}
              className="inline-flex min-h-control items-center rounded-pill bg-primary px-4 text-small font-medium text-primary-ink no-underline hover:bg-primary-hover lg:min-h-10"
            >
              {t.connect(source.name)}
            </a>
          ))}
      </div>
    </li>
  );
}
