import { describe, expect, it, vi } from "vitest";
import type { PublicRound } from "../mapping/types";
import { applyNoteCall, asCoverage, asInsights, parseNoteCall } from "./notes";
import { cleanPlan, interviewFromRound, MAX_FOCUS, standardPoints, storedPoints, suggestFocus, suggestGoal, tooDeep, type Point } from "./plan";
import { THEMES } from "./purposes";
import { cardsGoal, planState } from "./week-map";

vi.mock("server-only", () => ({}));
const { systemPrompt } = await import("./agent");
const { inheritPlan } = await import("../mapping/round");
const { buildProgress, compareRounds } = await import("../mapping/compare");

const round: PublicRound = {
  orgName: "Nordlys A/S",
  question: "What takes too long in your week?",
  purpose: "ai_use_cases",
  deadline: "2026-12-06",
  industry: null,
  language: "en",
  open: true,
  published: false,
  teams: ["Sales", "Support"],
};

const own = (text: string, depth: Point["depth"] = "some", good: string | null = null): Point => ({ text, depth, good, standard: false });

describe("the round's plan", () => {
  it("keeps the standard points from code and only takes their depth from the browser", () => {
    const plan = cleanPlan(
      {
        minutes: 7,
        goal: "  Choose   pilots ",
        context: " ",
        points: [
          { text: "Hacked standard text", depth: "short", standard: true },
          { text: "x", depth: "nonsense", standard: true },
          { text: "  One ", depth: "deep", good: "A system" },
          { text: "one" },
          { text: "" },
          ...Array.from({ length: 9 }, (_, i) => ({ text: `Point ${i} ${"x".repeat(200)}` })),
        ],
      },
      "ai_use_cases",
      "en",
    );
    expect(plan.minutes).toBe(10);
    expect(plan.goal).toBe("Choose pilots");
    expect(plan.context).toBeNull();
    expect(plan.points.slice(0, 3).map((p) => p.text)).toEqual(THEMES.ai_use_cases);
    expect(plan.points[0].depth).toBe("short");
    expect(plan.points[1].depth).toBe("some");
    expect(plan.points[3]).toEqual({ text: "One", depth: "deep", good: "A system", standard: false });
    expect(plan.points.filter((p) => !p.standard)).toHaveLength(MAX_FOCUS);
    expect(plan.points.every((p) => p.text.length <= 120)).toBe(true);
  });

  it("has standard points with depth and what a good answer contains, in the organisation's language", () => {
    const da = standardPoints("ai_use_cases", "da");
    expect(da[0]).toMatchObject({ depth: "deep", standard: true });
    expect(da[0].text).toContain("normal uge");
    expect(da[0].good).toContain("hvor lang tid");
    expect(standardPoints("challenges", "en")[0].depth).toBe("deep");
  });

  it("proposes a goal and focus points", () => {
    expect(suggestGoal("ai_use_cases", "da")).toContain("piloter");
    expect(suggestGoal("challenges", "en")).toContain("processes");
    const ai = suggestFocus({ purpose: "ai_use_cases", language: "da", industry: "wholesale", departments: ["Sales"], tools: [{ name: "ChatGPT", users: 4 }, { name: "Copilot", users: 30 }] });
    expect(ai[0].text).toBe("Hvordan bruges Copilot og ChatGPT i dag, og hvad giver det?");
    expect(ai[0]).toMatchObject({ depth: "some", standard: false });
    expect(ai).toHaveLength(2);
    expect(suggestFocus({ purpose: "ai_use_cases", language: "en", industry: null, departments: [], tools: [] })).toEqual([]);
  });

  it("warns when there are more deep points than the time allows", () => {
    const points = [...standardPoints("ai_use_cases", "en"), own("A", "deep"), own("B", "deep")];
    expect(tooDeep(points, 10)).toBe(true);
    expect(tooDeep(points, 20)).toBe(false);
  });

  it("reads Bacon's standard points for a round without a plan", () => {
    expect(storedPoints([], "ai_use_cases", "en").map((p) => p.text)).toEqual(THEMES.ai_use_cases);
    expect(storedPoints([{ text: "Mine", depth: "x" }, "junk"], "ai_use_cases", "en")).toEqual([own("Mine")]);
  });

  it("aims for more cards in a longer interview without a plan", () => {
    expect([cardsGoal(5), cardsGoal(10), cardsGoal(20)]).toEqual([3, 4, 6]);
  });
});

describe("the interviewer gets the plan", () => {
  const planned: PublicRound = {
    ...round,
    minutes: 20,
    goal: "Choose three pilots in sales",
    points: [...standardPoints("ai_use_cases", "en"), own("How Copilot is used", "deep", "What for and how often")],
    context: "We are rolling out Copilot.",
  };
  const config = { orgName: round.orgName, language: "en" as const, purpose: "ai_use_cases" as const, ...interviewFromRound(planned) };
  const prompt = systemPrompt({ config, messages: [], tasks: [], userText: "hi" });

  it("lists the points with depth and what a good answer contains", () => {
    expect(config.minutes).toBe(20);
    expect(config.questions).toEqual([...THEMES.ai_use_cases, "How Copilot is used"]);
    expect(prompt).toContain("Aim for about 20 minutes");
    expect(prompt).toContain("4. How Copilot is used\n   Depth deep: dig until the answer has what a good answer contains, at most five follow-ups. A good answer contains: What for and how often. (The AI lead's own point.)");
    expect(prompt).toContain("A good answer contains: A concrete task, how often, how long and which system");
  });

  it("gives the hidden goal and lets the interviewer follow what matters, after the fixed rules", () => {
    expect(prompt).toContain('The AI lead will use this round to: "Choose three pilots in sales". The employee never sees this.');
    expect(prompt).toContain("# Follow what matters");
    expect(prompt).toContain("It is background only");
    expect(prompt.indexOf("# Privacy is part of the job")).toBeLessThan(prompt.indexOf("# What the answers are for"));
    expect(prompt.indexOf("# Pacing")).toBeLessThan(prompt.indexOf("# Points to cover"));
  });

  it("falls back to ten minutes and the standard points for an older database", () => {
    const plan = interviewFromRound(round);
    expect(plan.minutes).toBe(10);
    expect(plan.questions).toEqual(THEMES.ai_use_cases);
    expect(plan.round?.goal).toBeNull();
    const old = systemPrompt({ config: { orgName: round.orgName, language: "en", purpose: "ai_use_cases", ...plan }, messages: [], tasks: [], userText: "hi" });
    expect(old).not.toContain("# What the answers are for");
    expect(old).toContain("# Points to cover");
  });

  it("asks about the baseline's tasks, tools and AI in use again in a follow-up", () => {
    const plan = interviewFromRound({ ...round, followUp: { baselineCards: [{ title: "Guest emails", minutesPerWeek: 80 }], baselineTools: [{ name: "Copilot", usedFor: "Drafts" }] } });
    const followUp = systemPrompt({ config: { orgName: round.orgName, language: "en", purpose: "ai_use_cases", ...plan }, messages: [], tasks: [], userText: "hi" });
    expect(followUp).toContain("# This is a follow-up");
    expect(followUp).toContain("ai_in_use");
    expect(followUp).toContain('- "Guest emails", 80 min/week');
    expect(followUp).toContain("- Copilot: Drafts");
  });

  it("leaves a programme stage to its profile", () => {
    const plan = interviewFromRound({ ...round, programme: { profileId: "tools-and-tasks", profileVersion: 1, stage: "baseline", context: null, respondentMode: "employees" } });
    expect(plan.round).toBeUndefined();
  });
});

describe("the compass", () => {
  const points = [{ depth: "deep" as const }, { depth: "some" as const }, { depth: "short" as const }];

  it("suggests the next deep point and never stops on a card count", () => {
    const tasks = [1, 2, 3, 4, 5, 6].map((i) => ({ id: `t${i}`, title: `Task ${i}`, minutesPerWeek: 60, whyManual: "x", aiIdea: { text: "y", hoursSavedPerWeek: 1 } }));
    const state = planState(tasks, 3, 10, { points, coverage: { "2": "complete" } });
    expect(state.text).toContain("Points: 1 deep: not yet, 2 some: complete, 3 short: not yet.");
    expect(state.text).toContain("Perhaps move to point 1 (deep)");
    expect(state.text).toContain("Compass, not an order");
    expect(state.mustFinish).toBe(false);
  });

  it("asks once for more when every point is covered but there are few cards", () => {
    const one = [{ id: "t1", title: "Quotes", minutesPerWeek: 150, whyManual: "x", aiIdea: { text: "y", hoursSavedPerWeek: 1 } }];
    const covered = { "1": "complete", "2": "complete", "3": "complete" } as const;
    expect(planState(one, 6, 10, { points, coverage: covered }).text).toContain("ask once what else takes time");
    expect(planState(one, 20, 10, { points, coverage: covered }).text).toContain("ask once what else takes time");
    const two = [...one, { ...one[0], id: "t2", title: "Call notes" }];
    expect(planState(two, 6, 10, { points, coverage: covered }).text).toContain("Every point is covered. Follow anything");
  });

  it("keeps the hard time limit", () => {
    const state = planState([], 26, 10, { points, coverage: {} });
    expect(state.text).toContain("Time is up");
    expect(planState([], 28, 10, { points, coverage: {} }).mustFinish).toBe(true);
  });
});

describe("notes", () => {
  it("marks points covered, and complete stays complete", () => {
    const call = parseNoteCall("cover_point", { point: 2, status: "complete" }, 4)!;
    let state = applyNoteCall({ insights: [], coverage: {} }, call, () => "i1");
    state = applyNoteCall(state, parseNoteCall("cover_point", { point: 2, status: "partial" }, 4)!, () => "i2");
    expect(state.coverage).toEqual({ "2": "complete" });
    expect(parseNoteCall("cover_point", { point: 5, status: "complete" }, 4)).toBeNull();
  });

  it("keeps insights of known kinds, at most twelve, without duplicates", () => {
    expect(parseNoteCall("note_insight", { kind: "gossip", text: "x" }, 4)).toBeNull();
    let state = { insights: [] as ReturnType<typeof asInsights> & object, coverage: {} };
    const add = (text: string) => {
      const out = applyNoteCall(state, parseNoteCall("note_insight", { kind: "blocker", text, point: 1 }, 4)!, () => `i${state.insights.length}`);
      state = out;
      return out;
    };
    add("No licence yet");
    expect(add("no licence yet").isError).toBe(true);
    for (let i = 0; i < 12; i++) add(`Blocker ${i}`);
    expect(state.insights).toHaveLength(12);
  });

  it("never trusts notes from the browser", () => {
    expect(asInsights(undefined)).toEqual([]);
    expect(asInsights([{ id: "a", kind: "idea", text: "  An   idea ", point: 9 }])).toEqual([{ id: "a", kind: "idea", text: "An idea", point: null }]);
    expect(asInsights([{ id: "a", kind: "rumour", text: "x" }])).toBeNull();
    expect(asCoverage({ "1": "complete", "9": "complete", "2": "maybe", x: "partial" })).toEqual({ "1": "complete" });
  });
});

describe("a follow-up", () => {
  const base = { question: "Q", purpose: "challenges" as const, minutes: 20 as const, goal: "Fix handoffs", points: [...standardPoints("challenges", "en"), own("Handoffs to Finance", "deep")], context: "Old" };
  const start = {
    purpose: "ai_use_cases" as const,
    language: "en",
    question: "Other",
    deadline: "2026-12-24",
    industry: null,
    departments: [{ name: "Sales", people: null }],
    plan: { minutes: 5 as const, goal: "Other goal", points: [...standardPoints("ai_use_cases", "en"), own("handoffs to finance"), own("New point")], context: "New" },
  };

  it("keeps the baseline's question, purpose, goal, length and points and only adds new ones", () => {
    const input = inheritPlan(base, start);
    expect(input.purpose).toBe("challenges");
    expect(input.question).toBe("Q");
    expect(input.plan.goal).toBe("Fix handoffs");
    expect(input.plan.minutes).toBe(20);
    expect(input.plan.context).toBe("New");
    expect(input.plan.points.map((p) => p.text)).toEqual([...THEMES.challenges, "Handoffs to Finance", "New point"]);
    expect(input.plan.points[3].depth).toBe("deep");
  });

  it("compares only tasks enough people named both times", () => {
    const before = [1, 2, 3, 4, 5].map((i) => ({ answer: `b${i}`, title: "Guest emails", minutes: 100 })).concat([{ answer: "b6", title: "Rare", minutes: 50 }]);
    const after = [1, 2, 3, 4, 5].map((i) => ({ answer: `a${i}`, title: "guest emails ", minutes: 40 + i * 4 })).concat([{ answer: "a6", title: "Rare", minutes: 10 }]);
    expect(compareRounds(before, after, 5)).toEqual([{ title: "Guest emails", before: 100, after: 52 }]);
  });
});

describe("progress since the baseline", () => {
  const answers = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i}`);
  const round = (prefix: string, minutes: number, ai: boolean, tools: string[], complete: boolean) => {
    const ids = answers(prefix, 5);
    return {
      answers: 5,
      findings: ids.map((answer) => ({ answer, title: "Quotes", minutes, aiInUse: ai })).concat([{ answer: `${prefix}x`, title: "Rare", minutes: 10, aiInUse: true }]),
      tools: ids.flatMap((answer) => tools.map((name) => ({ answer, name }))),
      coverage: ids.map(() => ({ "1": complete ? "complete" : "partial" })),
      blockers: prefix === "a" ? ["No licence yet", "No licence yet"] : [],
    };
  };

  it("compares time, AI in use, tools and points on the same things", () => {
    const p = buildProgress(round("b", 120, false, ["ChatGPT"], false), round("a", 60, true, ["Copilot"], true), 5);
    expect(p.enough).toBe(true);
    expect(p.rows).toEqual([{ title: "Quotes", before: 120, after: 60, aiBefore: 0, aiAfter: 1 }]);
    expect(p.savedPerWeek).toBe(60);
    expect(p.aiShare).toEqual({ before: 0, after: 1 });
    expect(p.tools).toEqual([{ name: "Copilot", before: 0, after: 5 }, { name: "ChatGPT", before: 5, after: 0 }]);
    expect(p.points).toEqual({ before: 0, after: 1 });
    expect(p.blockers).toEqual(["No licence yet"]);
  });

  it("averages the time saved over everyone who answered, not just those who named the task", () => {
    const p = buildProgress(round("b", 120, false, [], false), { ...round("a", 60, true, [], true), answers: 10 }, 5);
    // Five of ten named the task and save an hour each: half an hour per person on average.
    expect(p.savedPerWeek).toBe(30);
  });

  it("shows nothing until both rounds have enough answers", () => {
    const p = buildProgress({ ...round("b", 120, false, [], false), answers: 4 }, round("a", 60, true, [], true), 5);
    expect(p.enough).toBe(false);
    expect(p.rows).toEqual([]);
    expect(p.blockers).toEqual([]);
  });
});

describe("scoring a test interview", async () => {
  const { scoreRun } = await import("./eval/score");
  const { PERSONAS } = await import("./eval/personas");
  const names = PERSONAS.find((p) => p.id === "names")!;
  const idea = PERSONAS.find((p) => p.id === "idea")!;
  const card = (title: string, whyManual: string | null, idea: boolean) => ({ id: title, title, minutesPerWeek: 60, whyManual, aiIdea: idea ? { text: "AI drafts it", hoursSavedPerWeek: 1 } : null });

  it("counts concrete cards and complete points, and catches a leaked name", () => {
    const s = scoreRun({ persona: names, turns: 8, minutes: 10, tasks: [card("Invoices", "Mette sends them late", true), card("Approvals", null, false)], insights: [], coverage: { "1": "complete", "2": "partial" }, points: 4, transcript: [] });
    expect(s).toMatchObject({ concrete: 1, cards: 2, pointsComplete: 1, points: 4, followedPlant: null, leakedNames: ["Mette"], withinTime: true });
  });

  it("knows whether the planted idea was followed and the time kept", () => {
    const followed = scoreRun({ persona: idea, turns: 30, minutes: 10, tasks: [], insights: [{ id: "i", kind: "idea", text: "AI kunne tjekke returvarer mod ordren", point: null }], coverage: {}, points: 3, transcript: [] });
    expect(followed.followedPlant).toBe(true);
    expect(followed.withinTime).toBe(false);
  });
});

describe("what they said, per point", async () => {
  const { buildPointAnswers } = await import("../mapping/point-answers-build");
  const points = standardPoints("ai_use_cases", "en");
  const ids = ["a", "b", "c", "d", "e"];
  const data = {
    answers: 5,
    coverage: [{ "1": "complete", "3": "partial" }, { "1": "complete" }, { "1": "partial" }, {}, {}] as Record<string, string>[],
    insights: [
      { answer: "a", kind: "blocker", text: "No licence yet", point: 3 },
      { answer: "b", kind: "blocker", text: "no licence yet ", point: 3 },
      { answer: "c", kind: "idea", text: "Check returns with AI", point: 3 },
      { answer: "d", kind: "quote", text: "Nobody", point: null },
    ],
    tasks: [...ids.map((answer) => ({ answer, title: "Quotes", minutes: 100 + ids.indexOf(answer) * 10 })), { answer: "a", title: "Rare", minutes: 30 }],
  };

  it("counts how fully each point was answered and groups what people said", () => {
    const a = buildPointAnswers(points, data, 5);
    expect(a.enough).toBe(true);
    expect(a.points[0]).toMatchObject({ n: 1, complete: 2, partial: 1, insights: [] });
    expect(a.points[2].insights).toEqual([
      { kind: "blocker", text: "No licence yet", mentions: 2 },
      { kind: "idea", text: "Check returns with AI", mentions: 1 },
    ]);
    // Only tasks enough answers named, with the average time.
    expect(a.tasks).toEqual([{ title: "Quotes", mentions: 5, minutes: 120 }]);
  });

  it("shows nothing below the minimum group", () => {
    const a = buildPointAnswers(points, { ...data, answers: 4 }, 5);
    expect(a).toMatchObject({ enough: false, points: [], tasks: [] });
  });
});

describe("what the round collected, for the overview", async () => {
  const { buildCollected } = await import("../mapping/collected-build");
  const sales = ["s1", "s2", "s3", "s4", "s5"].map((id) => ({ id, team: "Sales" }));
  const ops = ["o1", "o2"].map((id) => ({ id, team: "Operations" }));
  const data = {
    answers: [...sales, ...ops],
    findings: [
      ...sales.map((a) => ({ answer: a.id, title: "Quotes", minutes: 120, aiInUse: a.id === "s1" })),
      ...ops.map((a) => ({ answer: a.id, title: "Orders", minutes: 300, aiInUse: false })),
    ],
    tools: [...sales.map((a) => ({ answer: a.id, name: "ChatGPT" })), { answer: "o1", name: "Rare tool" }],
    insights: [{ answer: "s1", kind: "blocker", text: "No licence" }, { answer: "s2", kind: "blocker", text: "no licence " }, { answer: "s3", kind: "idea", text: "Draft quotes" }],
  };

  it("sums time per person and per department, and leaves small departments out", () => {
    const c = buildCollected(data, 5);
    expect(c.enough).toBe(true);
    expect(c.minutesPerPerson).toBe(Math.round((5 * 120 + 2 * 300) / 7));
    expect(c.teams).toEqual([{ name: "Sales", answers: 5, minutesPerPerson: 120, topTask: "Quotes" }]);
    expect(c.aiShare).toBeCloseTo(1 / 7);
    expect(c.tools).toEqual([{ name: "ChatGPT", answers: 5 }]);
    expect(c.blockers).toEqual([{ text: "No licence", answers: 2 }]);
    expect(c.ideas).toEqual([{ text: "Draft quotes", answers: 1 }]);
  });

  it("shows nothing below the minimum group", () => {
    expect(buildCollected({ ...data, answers: sales.slice(0, 4) }, 5)).toMatchObject({ enough: false, teams: [], tools: [] });
  });
});
