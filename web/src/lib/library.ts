import { DEPARTMENT_LIBRARY, departmentKey } from "./library-departments";
import type { UseCase } from "./types";

// Bacon's starter library: use cases that companies of a given industry commonly start with.
// Used before any interviews, so a new customer sees relevant ideas on day one. Interviews
// then confirm or reject them. Time ranges are Bacon's own estimates, and say so.

export const INDUSTRIES = [
  { id: "manufacturing", label: "Manufacturing", words: ["manufactur", "produc", "factory", "fabrik", "machin", "maskin", "industri"] },
  { id: "wholesale", label: "Wholesale and distribution", words: ["wholesale", "engros", "distribut", "grossist", "b2b shop", "dealer", "forhandler"] },
  { id: "retail", label: "Retail and e-commerce", words: ["webshop", "shop", "store", "butik", "e-commerce", "checkout", "kurv", "cart"] },
  { id: "professional", label: "Professional services", words: ["consult", "rådgiv", "advokat", "law firm", "accounting", "revision", "agency", "bureau"] },
  { id: "software", label: "IT and software", words: ["software", "saas", "platform", "api", "cloud", "developer", "it-"] },
  { id: "construction", label: "Construction and engineering", words: ["construct", "byggeri", "entrepren", "engineering", "ingeniør", "installation", "vvs", "el-"] },
  { id: "logistics", label: "Transport and logistics", words: ["logistic", "transport", "freight", "fragt", "shipping", "spedition", "warehouse", "lager"] },
  { id: "health", label: "Healthcare and life science", words: ["health", "clinic", "klinik", "patient", "pharma", "medical", "sundhed"] },
  { id: "finance", label: "Finance and insurance", words: ["bank", "insurance", "forsikring", "pension", "finance", "lending", "invest"] },
  { id: "energy", label: "Energy and utilities", words: ["energy", "energi", "utility", "forsyning", "solar", "wind", "vind", "heating"] },
  { id: "hospitality", label: "Hospitality and travel", words: ["hotel", "restaurant", "travel", "rejse", "booking", "guest", "conference"] },
  { id: "public", label: "Public sector and non-profit", words: ["kommune", "municipal", "forening", "association", "non-profit", "public sector", "region"] },
] as const;

export type IndustryId = (typeof INDUSTRIES)[number]["id"];

export const industryLabel = (id: IndustryId | string | undefined) => INDUSTRIES.find((i) => i.id === id)?.label ?? "Your industry";

export type LibraryUseCase = {
  id: string;
  title: string;
  problem: string;
  fix: string;
  departments: string[];
  industries: IndustryId[] | "all";
  // In the employee's own words, for the tap cards. Falls back to the problem.
  pain?: string;
  // Bacon's estimate of time spent per person in the department, hours a week.
  hoursPerPerson: [number, number];
  // Shown when the use case sits close to an AI Act line.
  riskNote?: string;
};

const STARTER: LibraryUseCase[] = [
  { id: "call-notes", title: "Calls turn into notes", problem: "Sellers write up every customer call by hand.", fix: "Calls are transcribed and summarised into the CRM for the seller to approve.", departments: ["Sales"], industries: "all", hoursPerPerson: [1, 2] },
  { id: "quote-drafts", title: "Quotes from price lists in minutes", problem: "Quotes are built from scratch with prices from several sheets.", fix: "A quote draft is built from the request and the current price lists.", departments: ["Sales"], industries: ["manufacturing", "wholesale", "construction", "professional"], hoursPerPerson: [1, 3] },
  { id: "email-drafts", title: "Customer emails get a draft", problem: "The same questions are answered by hand every day.", fix: "Each email gets a draft from approved answers, ready to edit and send.", departments: ["Customer service"], industries: "all", hoursPerPerson: [2, 4] },
  { id: "order-entry", title: "Orders from email into the ERP", problem: "Orders arrive as emails and PDFs and are typed into the ERP.", fix: "Order lines are read from the email and prepared in the ERP for approval.", departments: ["Customer service", "Operations"], industries: ["wholesale", "manufacturing"], hoursPerPerson: [2, 4] },
  { id: "invoice-coding", title: "Invoices book themselves", problem: "The same supplier invoices are booked by hand every month.", fix: "Invoices get a suggested account and VAT code to approve in one click.", departments: ["Finance"], industries: "all", hoursPerPerson: [1, 3] },
  { id: "month-end", title: "Month-end comments drafted", problem: "Explaining the monthly numbers takes a day of writing.", fix: "A first draft of the variance comments is written from the figures.", departments: ["Finance"], industries: "all", hoursPerPerson: [0.5, 1] },
  { id: "job-ads", title: "Job ads drafted from the role", problem: "Each job ad is written from a blank page.", fix: "A job ad and interview questions are drafted from the role description.", departments: ["HR"], industries: "all", hoursPerPerson: [0.5, 1], riskNote: "Drafting only. Ranking or screening applicants is high-risk under the AI Act." },
  { id: "handbook-answers", title: "Answers from the staff handbook", problem: "HR and IT answer the same policy questions again and again.", fix: "Staff ask a chat that answers from the handbook and links the source.", departments: ["HR", "IT"], industries: "all", hoursPerPerson: [0.5, 1] },
  { id: "it-tickets", title: "IT tickets sorted and answered", problem: "Simple IT requests wait in the queue with the hard ones.", fix: "Tickets are sorted, and common ones get an answer straight away.", departments: ["IT"], industries: "all", hoursPerPerson: [1, 2] },
  { id: "product-copy", title: "Product texts in two languages", problem: "Every product needs texts written by hand, often in two languages.", fix: "Drafts are written from product data, for marketing to edit.", departments: ["Marketing"], industries: ["retail", "wholesale", "manufacturing"], hoursPerPerson: [1, 2] },
  { id: "social-posts", title: "Posts drafted from news and cases", problem: "Content plans slip because writing takes time.", fix: "Posts are drafted from news, cases and earlier content.", departments: ["Marketing"], industries: "all", hoursPerPerson: [1, 2] },
  { id: "tender-answers", title: "Tender answers from earlier bids", problem: "Tenders are answered from scratch under time pressure.", fix: "Answers are drafted from earlier bids and the requirements.", departments: ["Sales", "Management"], industries: ["construction", "professional", "software"], hoursPerPerson: [2, 4] },
  { id: "meeting-minutes", title: "Meetings get minutes", problem: "Minutes and task lists are late or missing.", fix: "Minutes and tasks are written from the meeting, and the chair checks them.", departments: ["Management"], industries: "all", hoursPerPerson: [0.5, 1] },
  { id: "code-review", title: "Code reviews and tests drafted", problem: "Reviews and tests queue up behind feature work.", fix: "A first review and test suggestions are drafted for each change.", departments: ["Engineering"], industries: ["software"], hoursPerPerson: [2, 4] },
  { id: "work-instructions", title: "Work instructions from notes", problem: "Instructions for the floor are slow to write and update.", fix: "Instructions are drafted from drawings, notes and earlier versions.", departments: ["Production", "Engineering"], industries: ["manufacturing", "construction"], hoursPerPerson: [1, 2] },
  { id: "delivery-status", title: "Where is my order, answered", problem: "Customer service looks up delivery status by hand.", fix: "Status questions are answered from the tracking data automatically.", departments: ["Customer service", "Logistics"], industries: ["logistics", "wholesale", "retail"], hoursPerPerson: [1, 3] },
  { id: "delay-notes", title: "Delay notes written for customers", problem: "Every delay means writing to each affected customer.", fix: "Delay messages are drafted per customer from the route data.", departments: ["Logistics"], industries: ["logistics"], hoursPerPerson: [1, 2] },
  { id: "contract-check", title: "Contracts checked against a list", problem: "Contracts are read line by line for the same risks.", fix: "Each contract is checked against your checklist, with the clauses to look at.", departments: ["Management"], industries: ["professional", "finance", "construction"], hoursPerPerson: [1, 2] },
  { id: "claims-intake", title: "Claims summarised from emails", problem: "Claims arrive as long emails that are read and retyped.", fix: "Each claim is summarised into the case system for a person to assess.", departments: ["Customer service"], industries: ["finance"], hoursPerPerson: [2, 3], riskNote: "Summaries only. Pricing or eligibility for life and health insurance is high-risk." },
  { id: "guest-questions", title: "Guest questions in their language", problem: "Booking questions arrive in many languages around the clock.", fix: "Questions get a draft answer in the guest's language from your policies.", departments: ["Customer service"], industries: ["hospitality"], hoursPerPerson: [1, 3] },
  { id: "case-summaries", title: "Case summaries for caseworkers", problem: "Caseworkers read long files before every meeting.", fix: "A summary of the file is prepared, with links to the source pages.", departments: ["Operations"], industries: ["public", "health"], hoursPerPerson: [1, 2], riskNote: "Summaries only. Decisions about benefits or care are high-risk." },
  { id: "energy-reports", title: "Customer reports from meter data", problem: "Usage reports are put together by hand for each customer.", fix: "Reports with a plain-language summary are generated from the meter data.", departments: ["Customer service", "Operations"], industries: ["energy"], hoursPerPerson: [1, 2] },
];

export const LIBRARY: LibraryUseCase[] = [...STARTER, ...DEPARTMENT_LIBRARY];

export const libraryById = (id: string) => LIBRARY.find((u) => u.id === id);

/* Matching --------------------------------------------------------------------- */

export type Department = { name: string; people: number | null };
export type Pick = { id: string; why: string };

export type Suggestion = {
  entry: LibraryUseCase;
  why: string;
  department: string;
  people: number | null;
  hoursPerYear: [number, number] | null;
};

const fits = (entry: LibraryUseCase, industry: string | undefined) => entry.industries === "all" || (!!industry && entry.industries.includes(industry as IndustryId));

/**
 * The ideas to suggest: the ones picked from the website first, then the rest that fit the
 * industry and the departments the company has. Never ones already added or dismissed.
 */
export function suggestFor(opts: {
  industry?: string;
  departments: Department[];
  picks?: Pick[];
  exclude?: string[];
  limit?: number;
}): Suggestion[] {
  const { industry, departments, picks = [], exclude = [], limit = 6 } = opts;
  const deptNames = new Set(departments.map((d) => departmentKey(d.name)));
  const hasDept = (e: LibraryUseCase) => deptNames.size === 0 || e.departments.some((d) => deptNames.has(departmentKey(d)));
  const industryName = industry ? industryLabel(industry).toLowerCase() : null;

  const ordered: { entry: LibraryUseCase; why: string }[] = [];
  for (const p of picks) {
    const entry = libraryById(p.id);
    if (entry && hasDept(entry)) ordered.push({ entry, why: p.why });
  }
  const specific = LIBRARY.filter((e) => e.industries !== "all" && fits(e, industry) && hasDept(e));
  const general = LIBRARY.filter((e) => e.industries === "all" && hasDept(e));
  for (const entry of [...specific, ...general]) {
    ordered.push({ entry, why: entry.industries === "all" ? "Common in most companies your size" : `Common in ${industryName}` });
  }

  const seen = new Set(exclude);
  const out: Suggestion[] = [];
  for (const { entry, why } of ordered) {
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    const dept = departments.find((d) => entry.departments.some((x) => departmentKey(x) === departmentKey(d.name)));
    const people = dept?.people ?? null;
    out.push({
      entry,
      why,
      department: dept?.name ?? entry.departments[0],
      people,
      hoursPerYear: people ? [Math.round(entry.hoursPerPerson[0] * people * 46), Math.round(entry.hoursPerPerson[1] * people * 46)] : null,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** A best guess at the industry from words on the website, for when Claude isn't available. */
export function guessIndustry(text: string): IndustryId | null {
  const t = text.toLowerCase();
  let best: { id: IndustryId; score: number } | null = null;
  for (const ind of INDUSTRIES) {
    const score = ind.words.reduce((n, w) => n + (t.split(w).length - 1), 0);
    if (score > 0 && (!best || score > best.score)) best = { id: ind.id, score };
  }
  return best?.id ?? null;
}

/** Share of the time spent that a library idea is assumed to save, until interviews say otherwise. */
export const LIBRARY_SAVED_SHARE = 0.5;

/** An idea the AI lead added from the library, shown alongside the ones from interviews. */
export function ideaFromLibrary(id: string, departments: Department[], createdAt: string): UseCase | null {
  const entry = libraryById(id);
  if (!entry) return null;
  const dept = departments.find((d) => entry.departments.some((x) => departmentKey(x) === departmentKey(d.name)));
  const people = dept?.people ?? 0;
  const mid = (entry.hoursPerPerson[0] + entry.hoursPerPerson[1]) / 2;
  return {
    id: `lib-${entry.id}`,
    title: entry.title,
    description: entry.problem,
    team: dept?.name ?? entry.departments[0],
    estHoursPerYear: Math.round(mid * people * 46 * LIBRARY_SAVED_SHARE),
    mentions: 0,
    interviewsInTeam: 0,
    status: "new",
    ownerName: null,
    createdAt,
    origin: "library",
    ...(entry.riskNote ? { riskNote: entry.riskNote } : {}),
  };
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Library ideas the company already has, found by title, so they aren't suggested twice. */
export const alreadyHave = (useCases: { title: string }[]) => {
  const titles = new Set(useCases.map((u) => norm(u.title)));
  return LIBRARY.filter((e) => titles.has(norm(e.title))).map((e) => e.id);
};
