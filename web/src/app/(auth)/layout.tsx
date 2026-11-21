import Link from "next/link";
import { Mascot, Wordmark } from "@/components/brand";
import { getT } from "@/lib/i18n/server";

// Sign-in, and later the OAuth consent page for assistants (docs/plan-mcp.md).
// Two halves on a computer: Bacon's side with the pig and what it promises, and the task.
// On a phone only the task, so signing in stays quick.
export default async function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const t = (await getT()).auth;
  return (
    <div className="grid min-h-screen bg-surface-000 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="auth-dots relative hidden flex-col justify-between overflow-hidden border-r border-line bg-surface-100 p-10 lg:flex">
        <Link href="/" aria-label={t.homeLabel} className="self-start rounded-md text-ink-strong no-underline">
          <Wordmark className="text-[26px]" />
        </Link>
        <div className="flex flex-col items-center gap-10">
          <Mascot scene="mascot/hero-pig-amber-shades" width={230} className="bacon-roll" />
          <p className="max-w-[420px] text-center text-[34px] font-light leading-tight tracking-[-0.02em] text-ink-strong">
            {t.promise} <span className="text-ink-subtle">{t.promiseNext}</span>
          </p>
        </div>
        <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-meta text-ink-muted">
          {t.trust.map((point) => (
            <li key={point} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-pill bg-signal-live" aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="px-4 pt-6 md:px-10 lg:hidden">
          <Link href="/" aria-label={t.homeLabel} className="rounded-md text-ink-strong no-underline">
            <Wordmark />
          </Link>
        </header>
        <main id="content" className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center px-4 py-12">
          {children}
        </main>
        <footer className="px-4 pb-6 text-center text-meta text-ink-muted md:px-10 lg:hidden">{t.footer}</footer>
      </div>
    </div>
  );
}
