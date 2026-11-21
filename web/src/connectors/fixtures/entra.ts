// Test data shaped exactly like Microsoft Graph responses, so the Entra connector
// runs the same parsing code with and without real keys. Fictional company.

import type { GraphGrant, GraphServicePrincipal, GraphUser } from "../entra";

const MICROSOFT_TENANT = "f8cdef31-a31e-4b4a-93e4-5f571e91255a";

const departments: [string, number][] = [
  ["Sales", 24],
  ["Customer service", 18],
  ["Finance", 9],
  ["Marketing", 11],
  ["Management", 7],
  ["Engineering", 42],
  ["IT", 6],
  ["HR", 4],
];

export const users: GraphUser[] = departments.flatMap(([department, n]) =>
  Array.from({ length: n }, (_, i) => ({
    id: `u-${department.toLowerCase().replace(/\s+/g, "-")}-${i}`,
    department,
    accountEnabled: true,
  })),
);
// A few accounts without a department, and one disabled account.
users.push({ id: "u-none-1", department: null, accountEnabled: true }, { id: "u-none-2", department: null, accountEnabled: true });
users.push({ id: "u-old-1", department: "Sales", accountEnabled: false });

const usersIn = (department: string, count: number) => users.filter((u) => u.department === department && u.accountEnabled).slice(0, count).map((u) => u.id);

export const servicePrincipals: GraphServicePrincipal[] = [
  { id: "sp-chatgpt", appId: "a1", displayName: "ChatGPT", publisherName: "OpenAI", homepage: "https://chatgpt.com", replyUrls: ["https://auth.openai.com/callback"], appOwnerOrganizationId: "openai-tenant" },
  { id: "sp-notion", appId: "a2", displayName: "Notion", publisherName: "Notion Labs", homepage: "https://www.notion.so", replyUrls: [], appOwnerOrganizationId: "notion-tenant" },
  { id: "sp-fireflies", appId: "a3", displayName: "Fireflies.ai Notetaker", publisherName: "Fireflies", homepage: "https://app.fireflies.ai", replyUrls: [], appOwnerOrganizationId: "ff-tenant" },
  { id: "sp-claude", appId: "a4", displayName: "Claude", publisherName: "Anthropic", homepage: "https://claude.ai", replyUrls: [], appOwnerOrganizationId: "anthropic-tenant" },
  { id: "sp-teamtailor", appId: "a5", displayName: "Teamtailor", publisherName: "Teamtailor", homepage: "https://www.teamtailor.com", replyUrls: [], appOwnerOrganizationId: "tt-tenant" },
  { id: "sp-deepl", appId: "a6", displayName: "DeepL for Outlook", publisherName: "DeepL SE", homepage: "https://www.deepl.com", replyUrls: [], appOwnerOrganizationId: "deepl-tenant" },
  { id: "sp-zoom", appId: "a7", displayName: "Zoom", publisherName: "Zoom Video Communications", homepage: "https://zoom.us", replyUrls: [], appOwnerOrganizationId: "zoom-tenant" },
  { id: "sp-teams", appId: "a8", displayName: "Microsoft Teams", publisherName: "Microsoft", homepage: null, replyUrls: [], appOwnerOrganizationId: MICROSOFT_TENANT },
];

export const grants: GraphGrant[] = [
  ...usersIn("Sales", 9).concat(usersIn("Marketing", 6), usersIn("Management", 3)).map((principalId, i) => ({
    id: `g-chatgpt-${i}`, clientId: "sp-chatgpt", consentType: "Principal" as const, principalId, scope: "openid profile email User.Read",
  })),
  { id: "g-notion", clientId: "sp-notion", consentType: "AllPrincipals", principalId: null, scope: "openid profile User.Read Files.Read.All" },
  ...usersIn("Sales", 11).map((principalId, i) => ({
    id: `g-ff-${i}`, clientId: "sp-fireflies", consentType: "Principal" as const, principalId, scope: "openid User.Read Calendars.Read OnlineMeetings.Read",
  })),
  ...usersIn("Engineering", 6).map((principalId, i) => ({
    id: `g-claude-${i}`, clientId: "sp-claude", consentType: "Principal" as const, principalId, scope: "openid profile email",
  })),
  ...usersIn("HR", 3).map((principalId, i) => ({
    id: `g-tt-${i}`, clientId: "sp-teamtailor", consentType: "Principal" as const, principalId, scope: "openid User.Read Mail.Send Calendars.ReadWrite",
  })),
  ...usersIn("Customer service", 7).map((principalId, i) => ({
    id: `g-deepl-${i}`, clientId: "sp-deepl", consentType: "Principal" as const, principalId, scope: "openid User.Read Mail.Read",
  })),
  { id: "g-zoom", clientId: "sp-zoom", consentType: "AllPrincipals", principalId: null, scope: "openid User.Read Calendars.ReadWrite" },
  { id: "g-teams", clientId: "sp-teams", consentType: "AllPrincipals", principalId: null, scope: "User.Read" },
];
