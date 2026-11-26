"use client";

import { useEffect, useState } from "react";

// In-page menu for long pages. Sticks to the top and marks the section you're reading.
export function SectionNav({ sections, label }: { sections: { id: string; label: string }[]; label: string }) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
        const best = sections.find((s) => (visible.get(s.id) ?? 0) > 0);
        if (best) setActive(best.id);
      },
      { rootMargin: "-120px 0px -55% 0px", threshold: [0, 0.01, 0.5] },
    );
    for (const s of sections) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav aria-label={label} className="glass-bar sticky top-[61px] z-10 -mx-4 overflow-x-auto bg-surface-000/95 px-4 py-2 backdrop-blur lg:top-[66px] lg:-mx-0 lg:px-0">
      <ul className="flex gap-1">
        {sections.map((s) => {
          const on = s.id === active;
          return (
            <li key={s.id} className="flex-none">
              <a
                href={`#${s.id}`}
                aria-current={on ? "location" : undefined}
                onClick={() => setActive(s.id)}
                className={`inline-flex min-h-control items-center rounded-pill px-4 text-small font-medium no-underline ${
                  on ? "border border-ink bg-primary text-primary-ink" : "border border-line-strong bg-surface-100 text-ink hover:border-ink"
                }`}
              >
                {s.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
