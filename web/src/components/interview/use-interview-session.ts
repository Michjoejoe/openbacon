import { useState } from "react";
import { openingMessage } from "@/lib/interview/copy";
import type { Coverage, Insight } from "@/lib/interview/notes";
import type { InterviewConfig, ToolUse, TurnResponse, WeekTask } from "@/lib/interview/types";
import { saveAnswerKey } from "@/lib/mapping/my-answer";
import type { SubmitResult } from "@/lib/mapping/types";

export type Stage = "consent" | "chat" | "summary" | "done" | "deleted";
export type Line = { from: "bacon" | "you"; text: string };
// Opt-in: a name for the use cases someone wants to help test. Null titles means all of them.
export type Volunteer = { contact: string; titles: string[] | null };

/** The conversation with Bacon, from consent to a saved answer. */
export function useInterviewSession({ token, linkedTeam, config }: { token: string; linkedTeam: string | null; config: InterviewConfig }) {
  // From the link with a department picked: straight into the chat. The opening says it's an AI.
  const [stage, setStage] = useState<Stage>(linkedTeam ? "chat" : "consent");
  const [lines, setLines] = useState<Line[]>(() =>
    linkedTeam ? [{ from: "bacon", text: openingMessage(config.language, config.orgName, config.intro, config.questions[0] ?? "") }] : [],
  );
  const [apiMessages, setApiMessages] = useState<unknown[]>([]);
  const [tasks, setTasks] = useState<WeekTask[]>([]);
  // Only filled in a programme method that asks about the AI tools people use.
  const [tools, setTools] = useState<ToolUse[]>([]);
  // Only in a round with a plan: what Bacon noticed besides cards, and which points it covered.
  const [insights, setInsights] = useState<Insight[]>([]);
  const [coverage, setCoverage] = useState<Coverage>({});
  const [busy, setBusy] = useState(false);
  const [failedText, setFailedText] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [usedExample, setUsedExample] = useState(false);
  const [choices, setChoices] = useState<string[]>([]);
  const [team, setTeam] = useState<string | null>(linkedTeam);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [volunteer, setVolunteer] = useState<Volunteer>({ contact: "", titles: null });

  // "Thank you" only shows once the answer is really saved.
  async function submit() {
    if (!team) return;
    setSaving(true);
    setSaveFailed(false);
    const res = await fetch("/api/interview/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, team, mode: "interview", cards: tasks.map((t) => ({ ...t, libraryId: null })), tools, insights, coverage }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      setSaveFailed(true);
      return;
    }
    const data = (await res.json()) as SubmitResult;
    if (data.editKey) {
      saveAnswerKey(token, data.editKey);
      setEditKey(data.editKey);
      // The answer is saved either way; the volunteer note is a small extra on top.
      if (volunteer.contact.trim()) {
        const titles = (volunteer.titles ?? tasks.map((t) => t.title)).filter((title) => tasks.some((t) => t.title === title));
        await fetch("/api/interview/answer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "volunteer", token, key: data.editKey, contact: volunteer.contact.trim(), titles }),
        }).catch(() => null);
      }
    }
    setStage("done");
  }

  function start() {
    // Coming back from the intro continues the same conversation.
    if (lines.length) return setStage("chat");
    setLines([{ from: "bacon", text: openingMessage(config.language, config.orgName, config.intro, config.questions[0] ?? "") }]);
    setStage("chat");
  }

  async function send(text: string) {
    setBusy(true);
    setFailedText(null);
    setLines((l) => [...l, { from: "you", text }]);
    setChoices([]);
    try {
      const res = await fetch("/api/interview/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, config: { ...config, team }, messages: apiMessages, tasks, tools, insights, coverage, userText: text }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const turn = (await res.json()) as TurnResponse;
      setApiMessages(turn.messages);
      setTasks(turn.tasks);
      setTools(turn.tools ?? []);
      setInsights(turn.insights ?? []);
      setCoverage(turn.coverage ?? {});
      setUsedExample(turn.usedExample);
      setChoices(turn.choices ?? []);
      if (turn.reply) setLines((l) => [...l, { from: "bacon", text: turn.reply }]);
      if (turn.finished) setFinished(true);
    } catch {
      // Take the message back out so "Try again" doesn't show it twice.
      setLines((l) => l.slice(0, -1));
      setFailedText(text);
    } finally {
      setBusy(false);
    }
  }

  function deleteAll() {
    setLines([]);
    setApiMessages([]);
    setTasks([]);
    setTools([]);
    setInsights([]);
    setCoverage({});
    setStage("deleted");
  }

  return {
    stage,
    setStage,
    lines,
    tasks,
    setTasks,
    tools,
    setTools,
    insights,
    setInsights,
    busy,
    failedText,
    finished,
    usedExample,
    choices,
    team,
    setTeam,
    saving,
    saveFailed,
    editKey,
    volunteer,
    setVolunteer,
    start,
    send,
    submit,
    deleteAll,
  };
}
