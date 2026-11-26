"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatHours } from "@/lib/interview/week-map";
import { answerLink, forgetAnswerKey, readAnswerKey } from "@/lib/mapping/my-answer";
import type { CaptureCard, MyAnswer, PublicRound } from "@/lib/mapping/types";
import { copyFor } from "@/lib/interview/copy";
import { DEFAULT_QUESTION, defaultQuestion } from "@/lib/mapping/types";
import { questionFor } from "@/lib/interview/purposes";
import { Mascot, Wordmark } from "../brand";
import { CopyButton } from "../copy-button";
import { Button, Chip, EditIcon } from "../ui";
import { AiDisclosure } from "./ai-disclosure";
import { HoursStepper } from "./hours-stepper";

type Stage = "write" | "answered" | "review" | "done";

const longDate = (iso: string, locale: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "long", timeZone: "UTC" });

export function QuickCapture({ token, round, preview }: { token: string; round: PublicRound; preview: boolean }) {
  const [stage, setStage] = useState<Stage>("write");
  // Until we know whether this browser already answered, show nothing to tap, so nobody starts twice.
  const [checking, setChecking] = useState(!preview && round.open);
  const [team, setTeam] = useState<string | null>(round.teams.length === 1 ? round.teams[0] : null);
  const [cards, setCards] = useState<CaptureCard[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mine, setMine] = useState<MyAnswer | null>(null);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const router = useRouter();

  // The answer is a conversation now: picking a team goes straight into the chat.
  const startChat = (name: string) =>
    router.push(`/i/${encodeURIComponent(token)}/interview?team=${encodeURIComponent(name)}${preview ? `&purpose=${round.purpose}${round.minutes ? `&minutes=${round.minutes}` : ""}` : ""}`);

  // The organisation's language setting decides everything on this page.
  const voiceCopy = copyFor(round.language, round.purpose);
  const t = voiceCopy.capture;
  // Bacon's own default question is shown in the employee's language; one the AI lead wrote, as written.
  const question =
    round.question === DEFAULT_QUESTION ? defaultQuestion(round.language) : round.question === questionFor(round.purpose, "en") ? questionFor(round.purpose, round.language) : round.question;


  // Coming back to the link: pick up the answer this browser or personal link belongs to.
  useEffect(() => {
    if (preview || !round.open) return;
    const key = readAnswerKey(token);
    if (!key) return setChecking(false);
    void answerRequest("read", key).then((answer) => {
      if (answer) {
        setEditKey(key);
        setMine(answer as MyAnswer);
        setTeam((answer as MyAnswer).team);
        setStage("answered");
      }
      setChecking(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function answerRequest(action: "read" | "update" | "delete", key: string, list?: CaptureCard[]) {
    const res = await fetch("/api/interview/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, token, key, cards: list }),
    }).catch(() => null);
    return res?.ok ? ((await res.json()) as unknown) : null;
  }

  async function removeAnswer() {
    if (!editKey) return;
    setBusy(true);
    const ok = await answerRequest("delete", editKey);
    setBusy(false);
    setConfirmingDelete(false);
    if (!ok) {
      setError(t.sendError);
      return;
    }
    forgetAnswerKey(token);
    setEditKey(null);
    setMine(null);
    setCards([]);
    setNotice(t.deleted);
    setStage("write");
  }


  // Only edits come through here: the review stage is reached from "Edit answer", and a new answer is the chat.
  async function send() {
    if (!editKey) return;
    setBusy(true);
    setError(null);
    const ok = await answerRequest("update", editKey, cards);
    setBusy(false);
    if (!ok) {
      setError(t.sendError);
      return;
    }
    setEditing(false);
    setMine((m) => (m ? { ...m, cards } : m));
    setNotice(t.saved);
    setStage("done");
  }

  return (
    <div className="dots-md flex min-h-dvh flex-col bg-surface-000 text-ink md:bg-surface-100">
      <header className="mx-auto flex w-full max-w-[560px] items-center justify-between gap-3 px-4 pt-5">
        <Wordmark className="text-2xl" />
        <span className="truncate text-meta text-ink-muted">{round.orgName}</span>
      </header>

      {!round.open && (
        <main className="mx-auto flex w-full max-w-[560px] flex-col gap-3 px-4 py-10 md:my-10 md:flex-none md:rounded-3xl md:bg-surface-000 md:px-10 md:py-10 md:shadow-ring-1">
          <h1 className="text-[30px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong md:text-[36px]">{t.closedTitle}</h1>
          <p className="text-body text-ink-muted">{t.closedLead}</p>
        </main>
      )}

      {round.open && stage === "answered" && mine && (
        <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-5 px-4 py-6 md:my-10 md:flex-none md:rounded-3xl md:bg-surface-000 md:px-10 md:py-10 md:shadow-ring-1">
          <div className="flex flex-col gap-2">
            <h1 className="text-[30px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong md:text-[36px]">{t.answeredTitle}</h1>
            <p className="text-body text-ink-muted">{t.answeredLead(longDate(round.deadline, t.dateLocale))}</p>
          </div>
          <ul className="flex flex-col gap-2">
            {mine.cards.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface-000 px-4 py-3 text-body font-medium shadow-ring-2">
                <span className="min-w-0">{c.title}</span>
                <span className="flex-none text-meta text-ink-muted">
                  {formatHours(c.minutesPerWeek / 60)} {voiceCopy.perWeek}
                </span>
              </li>
            ))}
          </ul>
          {error && (
            <p role="alert" className="rounded-lg bg-signal-danger-bg px-4 py-3 text-body text-signal-danger">
              {error}
            </p>
          )}
          <Button
            onClick={() => {
              setCards(mine.cards);
              setEditing(true);
              setStage("review");
            }}
            size="lg" className="w-full sm:w-auto sm:self-start sm:px-8"
          >
            {t.editAnswer}
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            {confirmingDelete ? (
              <>
                <Button variant="secondary" disabled={busy} onClick={removeAnswer}>
                  {t.confirmDelete}
                </Button>
                <button type="button" onClick={() => setConfirmingDelete(false)} className="min-h-control cursor-pointer text-small font-medium underline">
                  {t.keepAnswer}
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setConfirmingDelete(true)} className="min-h-control cursor-pointer text-small font-medium underline">
                  {t.deleteAnswer}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditKey(null);
                    setMine(null);
                    setTeam(null);
                    setStage("write");
                  }}
                  className="min-h-control cursor-pointer text-small font-medium underline"
                >
                  {t.answerAgain}
                </button>
              </>
            )}
          </div>
        </main>
      )}

      {round.open && checking && (
        <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-4 py-10 md:my-10 md:flex-none md:rounded-3xl md:bg-surface-000 md:px-10 md:py-10 md:shadow-ring-1" aria-busy="true">
          <p role="status" className="text-body text-ink-muted">
            {t.checking}
          </p>
        </main>
      )}

      {round.open && !checking && stage === "write" && (
        <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-6 px-4 py-6 md:my-10 md:flex-none md:rounded-3xl md:bg-surface-000 md:px-10 md:py-10 md:shadow-ring-1">
          {notice && (
            <p role="status" className="rounded-lg bg-fill-active px-4 py-3 text-body font-medium text-ink-soft">
              {notice}
            </p>
          )}
          <AiDisclosure>{t.disclosure}</AiDisclosure>
          <h1 className="text-[30px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong md:text-[36px]">{question}</h1>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-small font-semibold">{t.whereWork}</h2>
            <div className="flex flex-wrap gap-2">
              {round.teams.map((t) => (
                <Chip key={t} on={team === t} onClick={() => startChat(t)}>
                  {t}
                </Chip>
              ))}
            </div>
          </section>

          {/* One team: nothing to choose, so the chat is one tap away. */}
          {round.teams.length === 1 && (
            <Button onClick={() => startChat(round.teams[0])} size="lg" className="w-full sm:w-auto sm:self-start sm:px-8">
              {t.startChat}
            </Button>
          )}
        </main>
      )}

      {round.open && stage === "review" && (
        <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-5 px-4 py-6 md:my-10 md:flex-none md:rounded-3xl md:bg-surface-000 md:px-10 md:py-10 md:shadow-ring-1">
          <div className="flex flex-col gap-2">
            <h1 className="text-[30px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong md:text-[36px]">{t.reviewTitle}</h1>
            <p className="text-body text-ink-muted">{t.reviewLead}</p>
          </div>
          <ul className="flex flex-col gap-2">
            {cards.map((c) => (
              <li key={c.id} className="flex flex-col gap-2.5 rounded-lg border border-line bg-surface-100 p-4">
                <div className="flex items-end gap-2">
                  <label className="flex min-w-0 flex-1 flex-col gap-1 text-caption font-medium text-ink-muted">
                    {t.takesTime}
                    <span className="relative block">
                      <input
                        value={c.title}
                        maxLength={80}
                        onChange={(e) => setCards((list) => list.map((x) => (x.id === c.id ? { ...x, title: e.target.value } : x)))}
                        className="h-11 w-full rounded-md border border-line-strong bg-surface-100 pl-3 pr-10 text-body font-semibold text-ink outline-none focus:border-ink"
                      />
                      <EditIcon />
                    </span>
                  </label>
                  <div className="flex flex-none flex-col gap-1 text-caption font-medium text-ink-muted">
                    <span aria-hidden="true">{voiceCopy.hoursLabel}</span>
                    <HoursStepper
                      hours={c.minutesPerWeek / 60}
                      label={voiceCopy.hoursLabel}
                      onChange={(hours) => setCards((list) => list.map((x) => (x.id === c.id ? { ...x, minutesPerWeek: Math.round(hours * 60) } : x)))}
                    />
                  </div>
                </div>
                {c.aiIdea && <p className="text-small leading-snug text-ink-muted">{c.aiIdea.text}</p>}
                <button
                  type="button"
                  onClick={() => setCards((list) => list.filter((x) => x.id !== c.id))}
                  aria-label={`${voiceCopy.remove}: ${c.title}`}
                  className="min-h-[32px] cursor-pointer self-start text-meta font-medium underline"
                >
                  {voiceCopy.remove}
                </button>
              </li>
            ))}
          </ul>
          {error && (
            <p role="alert" className="rounded-lg bg-signal-danger-bg px-4 py-3 text-body text-signal-danger">
              {error}
            </p>
          )}
          <Button onClick={send} disabled={busy || !cards.length || cards.some((c) => !c.title.trim())} size="lg" className="w-full sm:w-auto sm:self-start sm:px-8">
            {busy ? t.sending : editing ? t.saveChanges : voiceCopy.send}
          </Button>
          <button type="button" onClick={() => setStage(editing ? "answered" : "write")} className="min-h-[32px] cursor-pointer self-start text-small font-medium underline">
            {t.back}
          </button>
        </main>
      )}

      {stage === "done" && (
        <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-5 px-4 py-8 md:my-10 md:flex-none md:rounded-3xl md:bg-surface-000 md:px-10 md:py-10 md:shadow-ring-1">
          <Mascot scene="scenes/scene-6-hammock" width={140} />
          <h1 className="text-[30px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong md:text-[36px]">{t.thanks}</h1>
          {notice && <p className="text-body font-medium">{notice}</p>}
          <p className="text-body text-ink-muted">{preview ? t.previewDone : `${t.editUntil(longDate(round.deadline, t.dateLocale))} ${t.resultsAfter(longDate(round.deadline, t.dateLocale))}`}</p>
          {editKey && (
            <div className="flex flex-col gap-3">
              <Button
                variant="secondary"
                onClick={() => {
                  setNotice(null);
                  setStage("answered");
                }}
                className="self-start"
              >
                {t.editAnswer}
              </Button>
              <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface-100 p-5">
                <p className="text-body">{t.yourLink}</p>
                <CopyButton text={answerLink(token, editKey)} label={t.copyLink} copiedLabel={t.copied} failedLabel={t.copyFailed} className="self-start" />
                <p className="text-meta text-ink-muted">{t.lostLink}</p>
              </div>
            </div>
          )}
        </main>
      )}
    </div>
  );
}
