import * as demo from "./demo-data";
import type { DecisionState, RiskClass, ToolSource, UseCase, UseCaseStatus } from "./types";

// One place to fetch data from. In step 2 these functions read from Supabase
// instead of test data, without the pages having to change.

export async function getOrganization() {
  return demo.organization;
}

export async function getTools() {
  return demo.tools;
}

// Changes made from an AI assistant (MCP). Kept in memory until step 2 writes them to Supabase.
const submittedIdeas: UseCase[] = [];
const decisionStates = new Map<string, DecisionState>();

export async function getUseCases() {
  return submittedIdeas.length ? [...demo.useCases, ...submittedIdeas] : demo.useCases;
}

export async function getWeeklyDecisions() {
  return demo.decisions;
}

export async function getDecisionState(decisionId: string): Promise<DecisionState> {
  return decisionStates.get(decisionId) ?? "open";
}

/** Returns false when the decision doesn't exist. */
export async function setDecisionState(decisionId: string, state: DecisionState) {
  if (!demo.decisions.some((d) => d.id === decisionId)) return false;
  decisionStates.set(decisionId, state);
  return true;
}

export async function createUseCase(input: Pick<UseCase, "title" | "description" | "team">): Promise<UseCase> {
  const idea: UseCase = {
    ...input,
    id: `u-new-${submittedIdeas.length + 1}`,
    estHoursPerYear: 0,
    mentions: 0,
    interviewsInTeam: 0,
    status: "new",
    ownerName: null,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  submittedIdeas.push(idea);
  return idea;
}

export async function getDashboard(filters?: import("./dashboard-filters").DashboardFilters) {
  const { dashboard } = await import("./dashboard");
  return dashboard(
    {
      useCases: demo.useCases,
      tools: demo.tools,
      briefs: demo.briefs,
      interviewsByMonth: demo.interviewsByMonth,
      currentMonth: demo.currentMonth,
    },
    filters,
  );
}

export async function getBrief(useCaseId: string) {
  return demo.briefs[useCaseId] ?? null;
}

export async function getTeams() {
  return demo.teams;
}

export async function getCurrentUser() {
  return demo.currentUser;
}

export async function getMembers() {
  return demo.members;
}

export async function getConnections() {
  return demo.connections;
}

export async function getBilling() {
  return demo.billing;
}

export async function getKeyFigures() {
  const [tools, useCases, org] = await Promise.all([getTools(), getUseCases(), getOrganization()]);
  return {
    toolsFound: tools.length,
    withoutOwner: tools.filter((t) => !t.ownerName).length,
    personalData: tools.filter((t) => t.personalData).length,
    interviewsCompleted: org.interviewsCompleted,
    interviewsSent: org.interviewsSent,
    estHoursPerYear: useCases
      .filter((u) => u.status !== "stopped" && u.status !== "rejected")
      .reduce((sum, u) => sum + u.estHoursPerYear, 0),
  };
}

export const riskLabels: Record<RiskClass, string> = {
  prohibited: "Prohibited",
  high_risk: "High-risk",
  art50: "Must say it's AI",
  minimal: "Low risk",
};

export const sourceLabels: Record<ToolSource, string> = {
  accounting: "Accounting",
  login: "Logins",
  manual: "Manual",
};

export const statusLabels: Record<UseCaseStatus, string> = {
  new: "New",
  pilot: "Pilot",
  rolled_out: "Rolled out",
  stopped: "Stopped",
  rejected: "Rejected",
};

const nf = new Intl.NumberFormat("en-GB");
export const formatNumber = (n: number) => nf.format(n);
export const formatDkk = (n: number) => `DKK ${nf.format(n)}`;
