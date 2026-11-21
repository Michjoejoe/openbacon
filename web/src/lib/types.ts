// Types that mirror the data model in docs/prd.md (section 6).
// Note: nothing here links a finding to a single employee. Team level only.

export type RiskClass = "prohibited" | "high_risk" | "art50" | "minimal";

export type ToolSource = "accounting" | "login" | "manual";

export type Tool = {
  id: string;
  name: string;
  vendor: string;
  team: string;
  ownerName: string | null;
  sources: ToolSource[];
  monthlyCost: number; // DKK
  paymentCount: number;
  userCount: number;
  hasDataAccess: boolean;
  personalData: boolean;
  riskClass: RiskClass;
  riskReason: string;
  hrFlag?: boolean;
  // First month the tool showed up in the books or logins (YYYY-MM).
  firstSeen: string;
};

export type UseCaseStatus = "new" | "pilot" | "rolled_out" | "stopped" | "rejected";

export type UseCase = {
  id: string;
  title: string;
  description: string;
  team: string;
  estHoursPerYear: number;
  mentions: number;
  interviewsInTeam: number;
  status: UseCaseStatus;
  ownerName: string | null;
  // When the idea was first collected (YYYY-MM-DD).
  createdAt: string;
  // Where the idea came from. Interviews and typed cards give evidence; library ideas are suggestions to test.
  origin?: "interview" | "library" | "typed";
  riskClass?: RiskClass | null;
  // Shown when a library suggestion sits close to an AI Act line.
  riskNote?: string;
  // People who chose to help test it. Only for admins, and never linked to what they said.
  volunteers?: { name: string; team: string | null }[];
  // True once Bacon has written its brief.
  hasBrief?: boolean;
};

export type Module = "ideas" | "spend" | "govern" | "discover";

export type Decision = {
  id: string;
  kind: "use_case" | "spend" | "owner" | "compliance";
  module: Module;
  tag: string;
  title: string;
  evidence: string;
  valueLabel: string;
  action: string;
};

// Mirrors decision_state in the database: done means the AI lead said yes, dismissed means no.
export type DecisionState = "open" | "done" | "dismissed";

export type Organization = {
  name: string;
  size: number;
  weekLabel: string;
  interviewsSent: number;
  interviewsCompleted: number;
};

export type Member = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "viewer";
};

export type Connection = {
  provider: "economic" | "dinero" | "uniconta" | "entra" | "google";
  name: string;
  kind: "Accounting" | "Logins";
  status: "not_connected" | "connected" | "error";
  scopes: string;
};

export type Billing = {
  plan: "Community" | "Start" | "Growth" | "Enterprise";
  period: "monthly" | "yearly";
  pricePerMonthEur: number;
  interviewsIncluded: number;
  interviewsUsed: number;
  renewsOn: string;
};
