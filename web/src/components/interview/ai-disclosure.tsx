import { SnoutAvatar } from "../brand";

/** Bacon says it's an AI before anything else, with its snout next to the words (AI Act art. 50). */
export function AiDisclosure({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-surface-050 p-4 shadow-ring-1">
      <SnoutAvatar size={36} />
      <p className="text-small font-medium leading-snug text-ink-strong md:text-body">{children}</p>
    </div>
  );
}
