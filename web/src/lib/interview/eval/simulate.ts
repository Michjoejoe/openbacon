import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { CLAUDE_MODEL } from "../../claude";
import { runTurn } from "../agent";
import { languageName, openingMessage } from "../copy";
import type { Coverage, Insight } from "../notes";
import type { InterviewConfig, ToolUse, WeekTask } from "../types";
import { hardStopTurns } from "../week-map";
import type { Persona } from "./personas";
import { scoreRun, type Score, type TestRun } from "./score";

// One test interview: Claude plays the persona, the real interviewer asks. Runs the same code
// path as a real employee (runTurn), so what it shows is what people will get.

async function personaReply(client: Anthropic, persona: Persona, config: InterviewConfig, transcript: TestRun["transcript"]) {
  const response = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 400,
    output_config: { effort: "low" },
    system: `You are role-playing an employee in ${persona.team} at ${config.orgName}, being interviewed by an AI. Stay in character and answer in ${languageName[config.language]}, in plain text, usually one to three sentences.
${persona.brief}
When the interviewer sums up or says goodbye, thank them in a few words. Never mention that you are role-playing.`,
    // The interviewer's lines are the "user" here; the persona's own lines are the "assistant".
    messages: transcript.map((l) => ({ role: l.from === "bacon" ? ("user" as const) : ("assistant" as const), content: l.text })),
  });
  return response.content.flatMap((b) => (b.type === "text" ? [b.text.trim()] : [])).join(" ") || "…";
}

export async function simulate(persona: Persona, base: InterviewConfig, client = new Anthropic()): Promise<TestRun & { score: Score }> {
  const config: InterviewConfig = { ...base, team: persona.team };
  const transcript: TestRun["transcript"] = [{ from: "bacon", text: openingMessage(config.language, config.orgName, config.intro, config.questions[0] ?? "") }];
  let messages: unknown[] = [];
  let tasks: WeekTask[] = [];
  let tools: ToolUse[] = [];
  let insights: Insight[] = [];
  let coverage: Coverage = {};
  let turns = 0;
  const limit = hardStopTurns(config.minutes) + 2;

  while (turns < limit) {
    const said = await personaReply(client, persona, config, transcript);
    transcript.push({ from: "employee", text: said });
    turns += 1;
    const turn = await runTurn({ config, messages, tasks, tools, insights, coverage, userText: said }, client);
    ({ messages, tasks, tools, insights, coverage } = turn);
    if (turn.reply) transcript.push({ from: "bacon", text: turn.reply });
    if (turn.finished) break;
  }

  const run: TestRun = { persona, turns, minutes: config.minutes, tasks, insights, coverage, points: config.questions.length, transcript };
  return { ...run, score: scoreRun(run) };
}
