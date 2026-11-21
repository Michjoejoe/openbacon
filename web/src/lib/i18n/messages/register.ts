import { plural } from "../format";

// The register area's text. English first, then Danish with the same shape.
// Generic table words (search, count, clear filters) live in ideas.table.

export const en = {
  title: "AI register",
  intro: (tools: number, missing: number) => `${tools} ${plural(tools, "tool", "tools")} found${missing ? `, ${missing} without an owner` : ""}.`,
  empty: {
    title: "No AI tools found yet",
    body: "Connect your logins and accounting, and Bacon fills in the register for you to approve.",
    connect: "Connect sources",
  },
  // Saved views, shown as tabs
  views: { all: "All tools", owner: "Needs an owner", high: "High risk", art50: "Must say it's AI", personal: "Personal data" },
  summary: (tools: number, withoutOwner: number, monthly: string) =>
    `${tools} ${plural(tools, "tool", "tools")} · ${withoutOwner} without an owner · ${monthly} a month`,
  columns: {
    tool: "Tool",
    vendor: "Vendor",
    risk: "Risk",
    source: "Source",
    foundIn: "Found in",
    users: "Users",
    costMonthDkk: "Cost a month (DKK)",
    aMonth: "A month",
    flags: "Flags",
  },
  search: "Search tools or vendors",
  allRiskClasses: "All risk classes",
  what: "tools",
  free: "Free",
  perMonth: (dkk: string) => `${dkk} / month`,
  users: (n: number, formatted: string) => `${formatted} ${plural(n, "user", "users")}`,
  flags: {
    paidOn: (n: number) => `Paid on ${n} cards`,
    personalData: "Personal data",
    hr: "HR alert",
  },
  owner: {
    current: (owner: string, tool: string) => `Owner: ${owner}. Change owner of ${tool}`,
    assignTo: (tool: string) => `Assign an owner to ${tool}`,
    assign: "Assign",
    of: (tool: string) => `Owner of ${tool}`,
    remove: "Remove owner",
  },
  detail: {
    next: {
      owner: "Give it an owner. Nothing runs in Bacon without one.",
      highRisk: "Check how it is used. High-risk use needs documentation and human oversight.",
      art50: "Make sure people are told when they meet AI-generated content.",
      bundle: "Bundle the payments into one agreement.",
      nothing: "Nothing needs you right now.",
    },
    cost: "Cost",
    aMonthAYear: (yearly: string) => `a month · ${yearly} a year`,
    noPayments: "no payments found",
    foundIn: (sources: string) => `found in ${sources}`,
    whyRisk: "Why this risk class",
    paidOnCards: (n: number) => `Paid for on ${n} different cards`,
    dataAccess: "Has access to company data",
    personalData: "Possibly handles personal data",
    hr: "Used in HR decisions (AI Act Annex III)",
    linkCopied: "Link copied",
    copyLink: "Copy link to this tool",
  },
  // The filters in plain words, for share links and email
  view: {
    foundIn: (source: string) => `Found in ${source}`,
    personal: "Possible personal data",
  },
};

export const da: typeof en = {
  title: "AI-register",
  intro: (tools, missing) => `${tools} ${plural(tools, "værktøj", "værktøjer")} fundet${missing ? `, ${missing} uden ejer` : ""}.`,
  empty: {
    title: "Ingen AI-værktøjer fundet endnu",
    body: "Forbind jeres log-ins og regnskab, så udfylder Bacon registret, og du godkender.",
    connect: "Forbind kilder",
  },
  views: { all: "Alle værktøjer", owner: "Mangler ejer", high: "Høj risiko", art50: "Skal sige, det er AI", personal: "Persondata" },
  summary: (tools, withoutOwner, monthly) => `${tools} ${plural(tools, "værktøj", "værktøjer")} · ${withoutOwner} uden ejer · ${monthly} om måneden`,
  columns: {
    tool: "Værktøj",
    vendor: "Leverandør",
    risk: "Risiko",
    source: "Kilde",
    foundIn: "Fundet i",
    users: "Brugere",
    costMonthDkk: "Pris om måneden (kr.)",
    aMonth: "Pr. måned",
    flags: "Markeringer",
  },
  search: "Søg i værktøjer eller leverandører",
  allRiskClasses: "Alle risikoklasser",
  what: "værktøjer",
  free: "Gratis",
  perMonth: (dkk) => `${dkk} / md.`,
  users: (n, formatted) => `${formatted} ${plural(n, "bruger", "brugere")}`,
  flags: {
    paidOn: (n) => `Betalt med ${n} kort`,
    personalData: "Persondata",
    hr: "HR-advarsel",
  },
  owner: {
    current: (owner, tool) => `Ejer: ${owner}. Skift ejer af ${tool}`,
    assignTo: (tool) => `Giv ${tool} en ejer`,
    assign: "Tildel",
    of: (tool) => `Ejer af ${tool}`,
    remove: "Fjern ejer",
  },
  detail: {
    next: {
      owner: "Giv det en ejer. Intet kører i Bacon uden en.",
      highRisk: "Tjek, hvordan det bruges. Højrisikobrug kræver dokumentation og menneskeligt tilsyn.",
      art50: "Sørg for, at folk får at vide, når de møder AI-genereret indhold.",
      bundle: "Saml betalingerne i én aftale.",
      nothing: "Der er ikke noget, du skal gøre lige nu.",
    },
    cost: "Pris",
    aMonthAYear: (yearly) => `om måneden · ${yearly} om året`,
    noPayments: "ingen betalinger fundet",
    foundIn: (sources) => `fundet i ${sources}`,
    whyRisk: "Hvorfor denne risikoklasse",
    paidOnCards: (n) => `Betalt med ${n} forskellige kort`,
    dataAccess: "Har adgang til virksomhedens data",
    personalData: "Behandler muligvis persondata",
    hr: "Bruges i HR-beslutninger (AI Act bilag III)",
    linkCopied: "Link kopieret",
    copyLink: "Kopiér link til værktøjet",
  },
  view: {
    foundIn: (source) => `Fundet i ${source}`,
    personal: "Mulige persondata",
  },
};
