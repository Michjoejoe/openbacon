import type { Brief, SectionId } from "./use-case-brief";
import type { Billing, Connection, Decision, Member, Organization, Tool, UseCase } from "./types";

// Test data for phase 1, step 1. Replaced by Supabase in step 2.
// The same data is in supabase/seed.sql.

export const organization: Organization = {
  name: "Nordlys A/S",
  size: 180,
  weekLabel: "Week 45 · Monday 2 November",
  interviewsSent: 52,
  interviewsCompleted: 41,
};

export const tools: Tool[] = [
  { id: "t1", name: "ChatGPT Plus", vendor: "OpenAI", team: "Several teams", ownerName: null, sources: ["accounting"], monthlyCost: 1620, paymentCount: 9, userCount: 9, hasDataAccess: false, personalData: false, riskClass: "minimal", riskReason: "General assistant with no access to company data.", firstSeen: "2026-06" },
  { id: "t2", name: "Microsoft 365 Copilot", vendor: "Microsoft", team: "IT", ownerName: "Jonas K.", sources: ["accounting", "login"], monthlyCost: 4560, paymentCount: 1, userCount: 20, hasDataAccess: true, personalData: true, riskClass: "minimal", riskReason: "Reads mail and documents. Needs guidelines, not high-risk.", firstSeen: "2026-06" },
  { id: "t3", name: "Claude Team", vendor: "Anthropic", team: "Engineering", ownerName: "Sofie M.", sources: ["accounting", "login"], monthlyCost: 1350, paymentCount: 1, userCount: 6, hasDataAccess: false, personalData: false, riskClass: "minimal", riskReason: "Assistant for code and writing.", firstSeen: "2026-08" },
  { id: "t4", name: "Notion AI", vendor: "Notion", team: "Management", ownerName: null, sources: ["login"], monthlyCost: 600, paymentCount: 1, userCount: 15, hasDataAccess: true, personalData: false, riskClass: "minimal", riskReason: "Summarises internal notes.", firstSeen: "2026-06" },
  { id: "t5", name: "Midjourney", vendor: "Midjourney", team: "Marketing", ownerName: null, sources: ["accounting"], monthlyCost: 220, paymentCount: 2, userCount: 2, hasDataAccess: false, personalData: false, riskClass: "art50", riskReason: "Generated images must be labelled when used externally.", firstSeen: "2026-07" },
  { id: "t6", name: "ElevenLabs", vendor: "ElevenLabs", team: "Marketing", ownerName: "Line H.", sources: ["accounting"], monthlyCost: 160, paymentCount: 1, userCount: 1, hasDataAccess: false, personalData: false, riskClass: "art50", riskReason: "Synthetic voices must be disclosed.", firstSeen: "2026-09" },
  { id: "t7", name: "Fireflies.ai", vendor: "Fireflies", team: "Sales", ownerName: null, sources: ["login"], monthlyCost: 0, paymentCount: 0, userCount: 11, hasDataAccess: true, personalData: true, riskClass: "minimal", riskReason: "Records customer calls. Needs consent and a data processing agreement.", firstSeen: "2026-09" },
  { id: "t8", name: "Intercom Fin", vendor: "Intercom", team: "Customer service", ownerName: "Mads P.", sources: ["accounting", "login"], monthlyCost: 2900, paymentCount: 1, userCount: 5, hasDataAccess: true, personalData: false, riskClass: "art50", riskReason: "A customer-facing chatbot must say it's an AI.", firstSeen: "2026-06" },
  { id: "t9", name: "Teamtailor AI", vendor: "Teamtailor", team: "HR", ownerName: null, sources: ["login"], monthlyCost: 0, paymentCount: 0, userCount: 3, hasDataAccess: true, personalData: true, riskClass: "high_risk", riskReason: "Used to screen applicants. Recruitment is high-risk (Annex III).", hrFlag: true, firstSeen: "2026-08" },
  { id: "t10", name: "Grammarly", vendor: "Grammarly", team: "Sales", ownerName: null, sources: ["accounting"], monthlyCost: 450, paymentCount: 3, userCount: 3, hasDataAccess: false, personalData: false, riskClass: "minimal", riskReason: "Spelling and grammar.", firstSeen: "2026-06" },
  { id: "t11", name: "GitHub Copilot", vendor: "GitHub", team: "Engineering", ownerName: "Sofie M.", sources: ["accounting", "login"], monthlyCost: 760, paymentCount: 1, userCount: 8, hasDataAccess: true, personalData: false, riskClass: "minimal", riskReason: "Code suggestions in our own repos.", firstSeen: "2026-09" },
  { id: "t12", name: "Perplexity Pro", vendor: "Perplexity", team: "Management", ownerName: null, sources: ["accounting"], monthlyCost: 150, paymentCount: 1, userCount: 1, hasDataAccess: false, personalData: false, riskClass: "minimal", riskReason: "Search and research.", firstSeen: "2026-10" },
];

export const useCases: UseCase[] = [
  { id: "u1", title: "Calls turn into notes", description: "Sellers write a summary after every customer call and paste it into the CRM.", team: "Sales", estHoursPerYear: 280, mentions: 9, interviewsInTeam: 11, status: "new", ownerName: null, createdAt: "2026-10-14" },
  { id: "u2", title: "Quotes in 10 minutes", description: "Quotes are built from scratch in Word with prices from three different sheets.", team: "Sales", estHoursPerYear: 190, mentions: 6, interviewsInTeam: 11, status: "new", ownerName: null, createdAt: "2026-10-15" },
  { id: "u3", title: "Invoices book themselves", description: "Finance books the same supplier invoices by hand every month.", team: "Finance", estHoursPerYear: 160, mentions: 4, interviewsInTeam: 5, status: "new", ownerName: null, createdAt: "2026-10-21" },
  { id: "u4", title: "Customer emails get a draft", description: "Customer service answers the same 20 questions with text from a shared document.", team: "Customer service", estHoursPerYear: 420, mentions: 7, interviewsInTeam: 8, status: "pilot", ownerName: "Mads P.", createdAt: "2026-09-08" },
  { id: "u5", title: "Meetings get minutes", description: "Management meetings get automatic minutes and a task list in Teams.", team: "Management", estHoursPerYear: 120, mentions: 5, interviewsInTeam: 6, status: "rolled_out", ownerName: "Jonas K.", createdAt: "2026-07-01" },
  { id: "u6", title: "Product copy for the webshop", description: "AI copy needed too much editing to save time.", team: "Marketing", estHoursPerYear: 90, mentions: 3, interviewsInTeam: 7, status: "stopped", ownerName: "Line H.", createdAt: "2026-08-18" },
];

export const decisions: Decision[] = [
  { id: "d1", kind: "use_case", module: "ideas", tag: "New use case · Sales", title: "Calls turn into notes", evidence: "Sellers spend 6 hours a week on call notes. 9 of 11 mentioned it in their interview.", valueLabel: "≈ 280 h a year", action: "Start pilot" },
  { id: "d2", kind: "spend", module: "spend", tag: "Spend", title: "Nine cards, one deal", evidence: "ChatGPT Plus is paid for in nine places. One Team plan also gets your data under control.", valueLabel: "−DKK 14,000 a year", action: "See proposal" },
  { id: "d3", kind: "compliance", module: "govern", tag: "AI Act · art. 50", title: "The chatbot must say hi", evidence: "The chat on your website doesn't say it's an AI. Bacon has written the text.", valueLabel: "Takes 2 minutes", action: "Insert text" },
];

// The signed-in user. Real accounts arrive with Supabase Auth in step 2.
export const currentUser: Member = { id: "m1", name: "Sofie M.", email: "sofie@nordlys.example", role: "admin" };

export const members: Member[] = [
  currentUser,
  { id: "m2", name: "Jonas K.", email: "jonas@nordlys.example", role: "viewer" },
  { id: "m3", name: "Mads P.", email: "mads@nordlys.example", role: "viewer" },
  { id: "m4", name: "Line H.", email: "line@nordlys.example", role: "viewer" },
];

// All integrations are read-only with the smallest scopes that work.
export const connections: Connection[] = [
  { provider: "economic", name: "e-conomic", kind: "Accounting", status: "not_connected", scopes: "Read vouchers and suppliers" },
  { provider: "dinero", name: "Dinero", kind: "Accounting", status: "not_connected", scopes: "Read vouchers and suppliers" },
  { provider: "uniconta", name: "Uniconta", kind: "Accounting", status: "not_connected", scopes: "Read vouchers and suppliers" },
  { provider: "entra", name: "Microsoft Entra", kind: "Logins", status: "not_connected", scopes: "Read enterprise apps and consents" },
  { provider: "google", name: "Google Workspace", kind: "Logins", status: "not_connected", scopes: "Read third-party app access" },
];

export const billing: Billing = {
  plan: "Growth",
  period: "yearly",
  pricePerMonthEur: 712,
  interviewsIncluded: 300,
  interviewsUsed: 52,
  renewsOn: "2 November 2027",
};

export const teams = ["Sales", "Customer service", "Finance", "Marketing", "Management", "Engineering", "IT", "HR"];

// Bacon's first draft of each use case brief, and which sections the AI lead has confirmed.
// Hours here add up to each use case's estHoursPerYear (hours a week x 46 weeks x share saved).
export const briefs: Record<string, { brief: Brief; confirmed: SectionId[] }> = {
  u1: {
    confirmed: ["pain"],
    brief: {
      pain: {
        who: "Sales, 11 sellers",
        task: "After every customer call, the seller writes a summary and copies it into the CRM by hand.",
        hoursPerWeek: 7.5,
        people: 11,
        whyManual: "Calls happen in Teams, the CRM is separate, and nobody has connected them.",
        quote: "My Friday afternoons go on writing up calls I already had.",
      },
      fix: {
        summary: "Teams calls are transcribed, and a summary lands in the CRM for the seller to approve.",
        steps: "The call ends in Teams\nThe transcript is summarised into the CRM fields\nThe seller checks it and clicks approve",
        humanCheck: "The seller, before it is saved",
        mustNotTouch: "Prices or contract terms in the CRM",
      },
      build: { builder: "Power Automate", systems: "Microsoft Teams, HubSpot CRM", model: "claude-sonnet-5-5", dataLocation: "EU", buildDays: 4 },
      cost: { runsPerMonth: 360, inputTokens: 8000, outputTokens: 700, customInputUsd: 0, customOutputUsd: 0, otherMonthlyDkk: 0, hourlyCostDkk: 400, hoursSavedShare: 80 },
      risk: { riskClass: "minimal", personalData: "yes", disclosure: "Customers are told the call is recorded and summarised" },
      pilot: { start: "", evaluate: "", successMetric: "Call notes take under 2 minutes, and 8 of 10 need no edits", result: "" },
    },
  },
  u2: {
    confirmed: [],
    brief: {
      pain: {
        who: "Sales, 11 sellers",
        task: "Quotes are built from scratch in Word, with prices copied from three spreadsheets.",
        hoursPerWeek: 5,
        people: 11,
        whyManual: "The price lists live in different sheets that change every quarter.",
        quote: "Half the time goes on finding the right price, not writing the quote.",
      },
      fix: {
        summary: "A quote draft is built from the customer's request and the current price lists.",
        steps: "The seller pastes the customer's request\nBacon's quote tool looks up prices and writes a draft\nThe seller adjusts and sends",
        humanCheck: "The seller, before it is sent",
        mustNotTouch: "Discounts above 10%, which need a manager",
      },
      build: { builder: "Claude Code", systems: "Price sheets in SharePoint, Word template", model: "claude-sonnet-5-5", dataLocation: "EU", buildDays: 5 },
      cost: { runsPerMonth: 22, inputTokens: 12000, outputTokens: 2000, customInputUsd: 0, customOutputUsd: 0, otherMonthlyDkk: 0, hourlyCostDkk: 400, hoursSavedShare: 80 },
      risk: { riskClass: "minimal", personalData: "no", disclosure: "Nobody: a person sends every quote" },
      pilot: { start: "", evaluate: "", successMetric: "A quote takes under 10 minutes", result: "" },
    },
  },
  u3: {
    confirmed: [],
    brief: {
      pain: {
        who: "Finance, 5 people",
        task: "The same supplier invoices are booked by hand every month.",
        hoursPerWeek: 4.5,
        people: 5,
        whyManual: "The accounting system suggests nothing, so every line is typed.",
        quote: "It's the same 40 suppliers every month, and I type them all in.",
      },
      fix: {
        summary: "Incoming invoices get a suggested account and VAT code that finance approves in one click.",
        steps: "An invoice arrives in e-conomic\nBacon suggests account and VAT code from earlier bookings\nFinance approves or corrects",
        humanCheck: "Finance, on every invoice",
        mustNotTouch: "Posting or paying without approval",
      },
      build: { builder: "n8n", systems: "e-conomic", model: "claude-haiku-5-5", dataLocation: "EU", buildDays: 3 },
      cost: { runsPerMonth: 400, inputTokens: 1500, outputTokens: 150, customInputUsd: 0, customOutputUsd: 0, otherMonthlyDkk: 150, hourlyCostDkk: 400, hoursSavedShare: 75 },
      risk: { riskClass: "minimal", personalData: "no", disclosure: "Nobody: internal only" },
      pilot: { start: "", evaluate: "", successMetric: "9 of 10 suggestions are right", result: "" },
    },
  },
  u4: {
    confirmed: ["pain", "fix", "build", "risk", "pilot"],
    brief: {
      pain: {
        who: "Customer service, 8 people",
        task: "The same 20 questions are answered with text copied from a shared document.",
        hoursPerWeek: 12,
        people: 8,
        whyManual: "The answers live in a Word document that nobody can search quickly.",
        quote: "I write the same delivery answer ten times a day.",
      },
      fix: {
        summary: "Each customer email gets a draft answer from the approved answer bank, ready to edit and send.",
        steps: "An email arrives in the shared mailbox\nA draft is written from the answer bank\nAn agent edits and sends it",
        humanCheck: "The agent, before sending",
        mustNotTouch: "Refunds and complaints, which always go to a person",
      },
      build: { builder: "Power Automate", systems: "Outlook shared mailbox, answer bank in SharePoint", model: "claude-sonnet-5-5", dataLocation: "EU", buildDays: 3 },
      cost: { runsPerMonth: 900, inputTokens: 3000, outputTokens: 400, customInputUsd: 0, customOutputUsd: 0, otherMonthlyDkk: 0, hourlyCostDkk: 400, hoursSavedShare: 75 },
      risk: { riskClass: "art50", personalData: "yes", disclosure: "Customers, if a reply is sent without a person editing it" },
      pilot: {
        start: "2026-10-06",
        evaluate: "2026-11-03",
        successMetric: "Handling time per email goes from 6 to under 2 minutes, and 9 of 10 drafts are usable",
        result: "",
      },
    },
  },
  u5: {
    confirmed: ["pain", "fix", "build", "cost", "risk", "pilot"],
    brief: {
      pain: {
        who: "Management, 6 people",
        task: "Someone writes minutes and a task list after every management meeting.",
        hoursPerWeek: 3.5,
        people: 6,
        whyManual: "Nobody wanted to take minutes, so they were often late or missing.",
        quote: "We agreed things and then nobody remembered who would do them.",
      },
      fix: {
        summary: "Teams writes the minutes and task list itself, and the chair checks them the same day.",
        steps: "The meeting is held in Teams\nCopilot writes minutes and tasks\nThe chair checks and shares them",
        humanCheck: "The chair of the meeting",
        mustNotTouch: "Board meetings, which keep a human secretary",
      },
      build: { builder: "Bought tool", systems: "Microsoft Teams", model: "licence", dataLocation: "EU (Microsoft 365)", buildDays: 0.5 },
      cost: { runsPerMonth: 16, inputTokens: 0, outputTokens: 0, customInputUsd: 0, customOutputUsd: 0, otherMonthlyDkk: 1370, hourlyCostDkk: 400, hoursSavedShare: 75 },
      risk: { riskClass: "minimal", personalData: "yes", disclosure: "Meeting participants, at the start of each meeting" },
      pilot: {
        start: "2026-08-04",
        evaluate: "2026-09-01",
        successMetric: "Minutes are shared the same day, every time",
        result: "Minutes went out the same day in 15 of 16 meetings. The team estimates 2.5 h a week saved. Rolled out 8 September.",
      },
    },
  },
  u6: {
    confirmed: ["pain", "fix", "build", "cost", "risk", "pilot"],
    brief: {
      pain: {
        who: "Marketing, 7 people",
        task: "Product descriptions for the webshop are written one by one.",
        hoursPerWeek: 2.5,
        people: 7,
        whyManual: "Each product needs a description in two languages.",
        quote: "New products pile up because the texts aren't ready.",
      },
      fix: {
        summary: "Drafts of product copy from the product data, for marketing to edit.",
        steps: "A product is added\nA draft is written in Danish and English\nMarketing edits and publishes",
        humanCheck: "Marketing, before publishing",
        mustNotTouch: "Prices and stock",
      },
      build: { builder: "Make", systems: "Shopify", model: "claude-sonnet-5-5", dataLocation: "EU", buildDays: 2 },
      cost: { runsPerMonth: 120, inputTokens: 1500, outputTokens: 600, customInputUsd: 0, customOutputUsd: 0, otherMonthlyDkk: 0, hourlyCostDkk: 400, hoursSavedShare: 80 },
      risk: { riskClass: "art50", personalData: "no", disclosure: "Webshop visitors, if texts are published unedited" },
      pilot: {
        start: "2026-09-01",
        evaluate: "2026-10-13",
        successMetric: "A product text takes under 5 minutes",
        result: "The drafts needed so much editing that it saved under 20 minutes a week. Stopped 14 October.",
      },
    },
  },
};

// Completed interviews per month and department. Adds up to the organisation's 41. Test data.
export const interviewsByMonth: { month: string; team: string; count: number }[] = [
  { month: "2026-09", team: "Sales", count: 6 },
  { month: "2026-09", team: "Customer service", count: 4 },
  { month: "2026-10", team: "Sales", count: 5 },
  { month: "2026-10", team: "Finance", count: 5 },
  { month: "2026-10", team: "Marketing", count: 7 },
  { month: "2026-10", team: "Customer service", count: 4 },
  { month: "2026-11", team: "Management", count: 6 },
  { month: "2026-11", team: "Engineering", count: 4 },
];

// The month the test data runs up to. Periods count back from here.
export const currentMonth = "2026-11";
