"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { openStageAction } from "@/app/(app)/programmes/actions";
import { useFormat, useT } from "@/lib/i18n/client";
import { inviteMessage, inviteState } from "@/lib/programmes/invite";
import { canOpen, cohorts, eligible, PERSON_STEPS, personStep, type PersonStep } from "@/lib/programmes/steps";
import type { ProgrammeDetail } from "@/lib/programmes/types";
import { xlsx } from "@/lib/xlsx";
import { CopyButton } from "../copy-button";
import { Badge, Button, Card, Chip, Input } from "../ui";
import { download } from "./download";
import { useRenew } from "./renew-invite";

type Stage = "baseline" | "end" | "followup";
type Data = Pick<ProgrammeDetail, "id" | "name" | "locale" | "scope" | "participantList" | "numbers">;

const DOT: Record<PersonStep, string> = {
  consent: "var(--viz-decide)",
  withdrawn: "var(--viz-context)",
  baseline: "var(--viz-decide)",
  pulse: "var(--viz-info)",
  end: "var(--viz-info)",
  completed: "var(--viz-value)",
};

/** Opens conversations for a team (hold) or everyone who is missing them, and for one company in the table. */
function useOpen(programmeId: string) {
  const t = useT();
  const f = t.programmes.flow;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState<{ text: string; failed: boolean } | null>(null);
  const open = (stage: Stage, orgIds: string[]) =>
    start(async () => {
      setNote(null);
      const r = await openStageAction(programmeId, stage, orgIds).catch(() => null);
      if (!r?.ok) return setNote({ text: r?.message ?? t.common.couldNotSave, failed: true });
      setNote({ text: [f.opened(r.opened ?? 0), r.failed ? f.openFailed(r.failed) : ""].filter(Boolean).join(" "), failed: !!r.failed });
      router.refresh();
    });
  return { pending, note, open };
}

const Note = ({ note }: { note: { text: string; failed: boolean } | null }) =>
  note && (
    <p role={note.failed ? "alert" : "status"} className={`text-small ${note.failed ? "text-signal-danger" : "text-ink"}`}>
      {note.text}
    </p>
  );

export function OpenConversations({ p }: { p: Data }) {
  const t = useT().programmes;
  const f = t.flow;
  const teams = cohorts(p.participantList);
  const [team, setTeam] = useState<string | null>(null);
  const { pending, note, open } = useOpen(p.id);
  const options = (["baseline", "end", "followup"] as const).map((stage) => ({ stage, ids: eligible(p, stage, team) }));
  const first = options.find((o) => o.ids.length)?.stage;

  return (
    <Card as="section" aria-labelledby="open-title" className="flex flex-col gap-4 p-5 md:p-6">
      <div className="flex flex-col gap-1">
        <h2 id="open-title" className="text-card-title text-ink-strong">
          {f.stagesTitle}
        </h2>
        <p className="text-meta text-ink-subtle">{f.stagesHelp}</p>
      </div>
      {teams.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Chip on={team === null} onClick={() => setTeam(null)}>
            {f.allTeams}
          </Chip>
          {teams.map((c) => (
            <Chip key={c} on={team === c} onClick={() => setTeam(c)}>
              {c}
            </Chip>
          ))}
        </div>
      )}
      {first ? (
        <div className="flex flex-wrap gap-2">
          {options.map(({ stage, ids }) => (
            <Button key={stage} variant={stage === first ? "primary" : "secondary"} disabled={pending || ids.length === 0} onClick={() => open(stage, ids)}>
              {f.openCount(t.detail.stages[stage], ids.length)}
            </Button>
          ))}
        </div>
      ) : (
        <p className="text-small text-ink-muted">{f.nothingToOpen}</p>
      )}
      <Note note={note} />
    </Card>
  );
}

/** Everyone in the programme: the step they wait on, their links and the next action. */
export function ProgrammePeople({ p, now }: { p: Data; now: string }) {
  const t = useT().programmes;
  const f = t.flow;
  const d = t.detail;
  const format = useFormat();
  const { pending, note, open } = useOpen(p.id);
  const renewal = useRenew(p.id);
  const [step, setStep] = useState<PersonStep | null>(null);
  const [team, setTeam] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const rows = p.participantList.map((person) => {
    const unit = p.numbers.units.find((u) => u.unit === person.orgId);
    return { person, unit, step: personStep(person, unit), invite: inviteState(person, new Date(now)) };
  });
  const expired = rows.filter((r) => r.invite === "expired").map((r) => r.person.orgId);
  const soon = rows.filter((r) => r.invite === "soon").map((r) => r.person.orgId);
  const used = PERSON_STEPS.filter((s) => rows.some((r) => r.step === s));
  const teams = cohorts(p.participantList);
  const q = query.trim().toLowerCase();
  const shown = rows.filter(
    (r) => (!step || r.step === step) && (!team || r.person.cohort === team) && (!q || [r.person.name, r.person.contactName, r.person.contactEmail].some((x) => x?.toLowerCase().includes(q))),
  );

  // Built in the browser from what the page already shows its owner; nothing is stored.
  function invitations() {
    const c = f.invitationsCols;
    const body = rows
      .filter((r) => r.step !== "withdrawn")
      .map(({ person, step: s }) => {
        const link = person.links[0]?.url ?? null;
        return [
          person.name,
          person.contactName,
          person.contactEmail,
          person.cohort,
          person.track,
          f.personStep[s],
          person.inviteUrl,
          person.inviteUrl && person.invite?.expiresAt ? format.date(person.invite.expiresAt.slice(0, 10)) : null,
          link,
          inviteMessage(p.locale, { contact: person.contactName, company: person.name, programme: p.name, inviteUrl: person.inviteUrl, email: person.invite?.email ?? null, link }),
        ];
      });
    download(xlsx([{ name: f.invitationsSheet, rows: [[c.company, c.contact, c.email, c.team, c.level, c.status, c.invite, c.until, c.link, c.message], ...body] }]), `${f.invitationsSheet.toLowerCase()}-${p.name.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.xlsx`);
  }

  return (
    <Card as="section" aria-labelledby="people-title" className="flex flex-col gap-4 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="people-title" className="text-card-title text-ink-strong">
            {f.people}
          </h2>
          <p className="text-meta text-ink-subtle">{f.peopleHelp}</p>
        </div>
        {p.scope === "cluster" && (
          <Button variant="secondary" onClick={invitations}>
            {f.invitations}
          </Button>
        )}
      </div>

      {expired.length + soon.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5 shadow-ring-1">
          <span className="flex items-center gap-2 text-small text-ink">
            <span aria-hidden="true" className="h-2 w-2 flex-none rounded-pill bg-signal-warn" />
            {f.invite.attention(expired.length, soon.length)}
          </span>
          <Button variant="secondary" disabled={renewal.pending} onClick={() => renewal.renew([...expired, ...soon])}>
            {f.invite.renewMany(expired.length + soon.length)}
          </Button>
        </div>
      )}

      {rows.length > 5 && (
        <div className="flex flex-col gap-2">
          <Input type="search" aria-label={f.search} placeholder={f.search} value={query} onChange={(e) => setQuery(e.target.value)} className="md:max-w-xs" />
          <div className="flex flex-wrap gap-2">
            <Chip on={step === null} onClick={() => setStep(null)}>
              {f.all} <span className="tabular-nums opacity-70">{rows.length}</span>
            </Chip>
            {used.map((s) => (
              <Chip key={s} on={step === s} onClick={() => setStep(step === s ? null : s)}>
                {f.personStep[s]} <span className="tabular-nums opacity-70">{rows.filter((r) => r.step === s).length}</span>
              </Chip>
            ))}
          </div>
          {teams.length > 1 && (
            <div className="flex flex-wrap gap-2">
              <Chip on={team === null} onClick={() => setTeam(null)}>
                {f.allTeams}
              </Chip>
              {teams.map((c) => (
                <Chip key={c} on={team === c} onClick={() => setTeam(c)}>
                  {c}
                </Chip>
              ))}
            </div>
          )}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="py-2 text-small text-ink-muted">{f.noMatch}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-small">
            <thead className="text-meta text-ink-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-3 font-medium">{d.company}</th>
                <th scope="col" className="px-3 py-2 font-medium">{d.state}</th>
                <th scope="col" className="py-2 pl-3" />
              </tr>
            </thead>
            <tbody>
              {shown.map(({ person, unit, step: s, invite }) => {
                const openable = (["baseline", "end"] as const).find((x) => canOpen(x, person, unit));
                return (
                  <tr key={person.orgId} className="border-b border-line last:border-b-0">
                    <th scope="row" className="py-2.5 pr-3 font-normal">
                      <Link href={`/programmes/${p.id}/${encodeURIComponent(person.orgId)}`} className="font-medium text-ink-strong no-underline hover:underline">
                        {person.name}
                      </Link>
                      <span className="block text-meta text-ink-subtle">{[person.cohort, person.track, person.contactName ?? person.contactEmail].filter(Boolean).join(" · ")}</span>
                    </th>
                    <td className="px-3 py-2.5">
                      <Badge size="sm" className="gap-1.5">
                        <span aria-hidden="true" className="h-1.5 w-1.5 flex-none rounded-pill" style={{ background: DOT[s] }} />
                        {f.personStep[s]}
                      </Badge>
                      {invite && (
                        <span className={`mt-1 block text-meta ${invite === "expired" || invite === "soon" ? "text-signal-warn" : "text-ink-subtle"}`}>
                          {invite === "expired" || invite === "used" ? f.invite[invite] : f.invite[invite](format.date(person.invite!.expiresAt!.slice(0, 10)))}
                        </span>
                      )}
                      {person.openStage && <span className="mt-1 block text-meta text-ink-subtle">{f.openNow(d.stageNames[person.openStage.stage])}</span>}
                    </td>
                    <td className="py-2.5 pl-3">
                      <div className="flex items-center justify-end gap-2">
                        {person.inviteUrl && <CopyButton quiet text={person.inviteUrl} label={f.copyInvite} copiedLabel={d.copied} failedLabel={d.copyFailed} />}
                        {invite === "expired" && (
                          <Button variant="secondary" disabled={renewal.pending} onClick={() => renewal.renew([person.orgId])}>
                            {f.invite.renew}
                          </Button>
                        )}
                        {person.links.map((l) => (
                          <CopyButton quiet key={l.url} text={l.url} label={l.team ?? f.copyLink} copiedLabel={d.copied} failedLabel={d.copyFailed} />
                        ))}
                        {openable && (
                          <Button variant="secondary" disabled={pending} onClick={() => open(openable, [person.orgId])}>
                            {f.openFor(d.stageNames[openable])}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Note note={note} />
      <Note note={renewal.note} />
      {p.scope === "cluster" && <p className="text-meta text-ink-subtle">{f.invitationsHelp}</p>}
    </Card>
  );
}
