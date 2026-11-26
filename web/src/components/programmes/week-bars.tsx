// Hours saved per week as thin bars: one series, so no legend; the title names it. Each bar has
// a tooltip on hover and keyboard focus, and only the latest week carries a direct label. The
// weekly table next to it is the table view. Plain HTML, so it renders on the server.

export type WeekBar = { period: string; label: string; value: string; amount: number };

export function WeekBars({ bars, title }: { bars: WeekBar[]; title: string }) {
  const max = Math.max(1, ...bars.map((b) => b.amount));
  const last = bars.length - 1;
  return (
    <figure className="flex flex-col gap-2" aria-label={title}>
      <figcaption className="text-meta text-ink-muted">{title}</figcaption>
      <div className="relative flex h-[140px] items-end gap-1.5 border-b border-line pt-5" role="list">
        {bars.map((b, i) => (
          <div key={b.period} role="listitem" tabIndex={0} aria-label={`${b.label}: ${b.value}`} className="group relative flex h-full min-w-0 flex-1 cursor-default flex-col justify-end outline-none">
            {/* Only the latest week is labelled directly; the rest show on hover or focus. */}
            {i === last && b.amount > 0 && <span className="absolute inset-x-0 -top-[18px] text-center text-caption font-medium tabular-nums text-ink-strong">{b.value}</span>}
            <span
              className="mx-auto block w-full max-w-[28px] rounded-t-[4px] transition-opacity group-hover:opacity-80"
              style={{ height: `${Math.max(b.amount > 0 ? 3 : 0, (b.amount / max) * 100)}%`, background: "var(--viz-value)" }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-surface-300 px-2 py-1 text-caption text-ink-strong shadow-float group-hover:block group-focus-visible:block">
              {b.label}: {b.value}
            </span>
          </div>
        ))}
      </div>
      <div className="flex gap-1.5" aria-hidden="true">
        {bars.map((b, i) => (
          <span key={b.period} className="min-w-0 flex-1 truncate text-center text-caption text-ink-subtle">
            {i === 0 || i === last || bars.length <= 8 ? b.label : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}
