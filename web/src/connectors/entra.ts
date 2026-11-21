import { MIN_GROUP_SIZE } from "../lib/privacy";
import type { Connector, DepartmentCount, FoundApp, SyncResult } from "./types";

// Microsoft Entra ID (Azure AD) via Microsoft Graph, read-only.
//
// How access works: Bacon has one multi-tenant app registration. A customer's admin
// grants it read-only application permissions once (admin consent). After that Bacon
// signs in as itself to that tenant with the client credentials flow. The only thing
// stored per customer is their tenant id. See docs/connectors.md.

const GRAPH = "https://graph.microsoft.com/v1.0";
const LOGIN = "https://login.microsoftonline.com";
const MICROSOFT_TENANT = "f8cdef31-a31e-4b4a-93e4-5f571e91255a";

// Scopes that let an app read company data, not just who the user is.
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Swaps the sign-in code for an id token, server to server, and returns its tenant. */
async function signedInTenant(code: string, redirectUri: string): Promise<string> {
  const res = await fetch(`${LOGIN}/organizations/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.ENTRA_CLIENT_ID ?? "",
      client_secret: process.env.ENTRA_CLIENT_SECRET ?? "",
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      scope: "openid",
    }),
  });
  const data = (await res.json().catch(() => null)) as { id_token?: string } | null;
  if (!res.ok || !data?.id_token) throw new Error("The sign-in didn't finish. Try again.");
  // The token came straight from Microsoft over TLS with Bacon's secret, so its claims can be
  // read without a separate signature check. Still make sure it was issued to this app.
  const claims = JSON.parse(Buffer.from(data.id_token.split(".")[1] ?? "", "base64url").toString()) as { tid?: string; aud?: string };
  if (!claims.tid || !GUID.test(claims.tid) || claims.aud !== process.env.ENTRA_CLIENT_ID) throw new Error("The sign-in didn't finish. Try again.");
  return claims.tid;
}

const DATA_SCOPE = /^(Mail|Files|Sites|Calendars|Contacts|Notes|Chat|ChannelMessage|OnlineMeetings|Directory|User\.Read\.All|Team)/i;

export type GraphServicePrincipal = {
  id: string;
  appId: string;
  displayName: string;
  publisherName: string | null;
  homepage: string | null;
  replyUrls: string[];
  appOwnerOrganizationId: string | null;
};

export type GraphGrant = {
  id: string;
  clientId: string; // the service principal that was granted access
  consentType: "AllPrincipals" | "Principal";
  principalId: string | null; // the user, for consentType Principal
  scope: string;
};

export type GraphUser = { id: string; department: string | null; accountEnabled: boolean };

const NO_DEPARTMENT = "No department";
const SMALL_GROUPS = "Other departments";

/**
 * Turns raw Graph data into apps and departments. Pure, so it is tested directly.
 * User ids are only used here, in memory, to count. They are never returned.
 */
export function analyseTenant(input: {
  servicePrincipals: GraphServicePrincipal[];
  grants: GraphGrant[];
  users: GraphUser[];
}): { apps: FoundApp[]; departments: DepartmentCount[] } {
  const active = input.users.filter((u) => u.accountEnabled);
  const departmentOf = new Map(active.map((u) => [u.id, u.department?.trim() || NO_DEPARTMENT]));

  const departmentCounts = new Map<string, number>();
  for (const dep of departmentOf.values()) departmentCounts.set(dep, (departmentCounts.get(dep) ?? 0) + 1);

  const departments = [...departmentCounts.entries()]
    .filter(([name]) => name !== NO_DEPARTMENT)
    .map(([name, people]) => ({ name, people }))
    .sort((a, b) => b.people - a.people);

  const grantsByApp = new Map<string, GraphGrant[]>();
  for (const g of input.grants) grantsByApp.set(g.clientId, [...(grantsByApp.get(g.clientId) ?? []), g]);

  const apps: FoundApp[] = [];
  for (const sp of input.servicePrincipals) {
    const grants = grantsByApp.get(sp.id);
    // Only third-party apps that someone has actually consented to.
    if (!grants?.length || sp.appOwnerOrganizationId === MICROSOFT_TENANT) continue;

    const everyone = grants.some((g) => g.consentType === "AllPrincipals");
    const userIds = everyone
      ? active.map((u) => u.id)
      : [...new Set(grants.map((g) => g.principalId).filter((id): id is string => !!id && departmentOf.has(id)))];

    const perDepartment: Record<string, number> = {};
    for (const id of userIds) {
      const dep = departmentOf.get(id) ?? NO_DEPARTMENT;
      perDepartment[dep] = (perDepartment[dep] ?? 0) + 1;
    }

    const scopes = [...new Set(grants.flatMap((g) => g.scope.split(/\s+/).filter(Boolean)))];
    apps.push({
      externalId: sp.appId,
      name: sp.displayName,
      publisher: sp.publisherName,
      domains: [sp.homepage, ...sp.replyUrls].filter((d): d is string => !!d),
      userCount: userIds.length,
      usersByDepartment: groupSmall(perDepartment),
      scopes,
      hasDataAccess: scopes.some((s) => DATA_SCOPE.test(s)),
    });
  }

  return { apps: apps.sort((a, b) => b.userCount - a.userCount), departments };
}

/** Merges groups under the minimum size so no one can be identified; drops the rest if still too small. */
export function groupSmall(counts: Record<string, number>, min = MIN_GROUP_SIZE): Record<string, number> {
  const out: Record<string, number> = {};
  let small = 0;
  for (const [name, n] of Object.entries(counts)) {
    if (n >= min && name !== NO_DEPARTMENT) out[name] = n;
    else small += n;
  }
  if (small >= min) out[SMALL_GROUPS] = small;
  return out;
}

async function graphGetAll<T>(path: string, token: string): Promise<T[]> {
  const items: T[] = [];
  let url: string | null = `${GRAPH}${path}`;
  while (url) {
    const res: Response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    if (!res.ok) throw new Error(`Microsoft Graph ${res.status} on ${path}`);
    const body = (await res.json()) as { value: T[]; "@odata.nextLink"?: string };
    items.push(...body.value);
    url = body["@odata.nextLink"] ?? null;
  }
  return items;
}

async function appToken(tenantId: string): Promise<string> {
  const res = await fetch(`${LOGIN}/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.ENTRA_CLIENT_ID ?? "",
      client_secret: process.env.ENTRA_CLIENT_SECRET ?? "",
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials",
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Microsoft sign-in failed (${res.status})`);
  return ((await res.json()) as { access_token: string }).access_token;
}

export const entra: Connector = {
  id: "entra",
  name: "Microsoft Entra",
  kind: "Logins",
  permissions: [
    { scope: "Application.Read.All", why: "See which apps exist in your tenant" },
    { scope: "DelegatedPermissionGrant.Read.All", why: "See which apps people have given access" },
    { scope: "User.Read.All", why: "Count people per department. Names are never stored" },
  ],

  isConfigured: () => !!process.env.ENTRA_CLIENT_ID && !!process.env.ENTRA_CLIENT_SECRET,

  authorizeUrl({ state, redirectUri }) {
    const q = new URLSearchParams({
      client_id: process.env.ENTRA_CLIENT_ID ?? "",
      scope: "https://graph.microsoft.com/.default",
      redirect_uri: redirectUri,
      state,
    });
    return `${LOGIN}/organizations/v2.0/adminconsent?${q}`;
  },

  async completeGrant(query, { redirectUri, state }) {
    if (query.get("error")) throw new Error(query.get("error_description") ?? "Access was not granted");
    // Second visit: the admin signed in. The tenant comes from Microsoft's own token.
    const code = query.get("code");
    if (code) return { grant: { tenantId: await signedInTenant(code, redirectUri) } };
    // First visit: consent was given. The "tenant" in this URL is just a query parameter
    // anyone could change, so it is never used. Instead the admin signs in once, and the
    // tenant is read from the token Microsoft returns to Bacon's server.
    if (query.get("admin_consent")?.toLowerCase() !== "true") throw new Error("Access was not granted");
    const q = new URLSearchParams({
      client_id: process.env.ENTRA_CLIENT_ID ?? "",
      response_type: "code",
      response_mode: "query",
      redirect_uri: redirectUri,
      scope: "openid",
      state,
      prompt: "select_account",
    });
    return { redirect: `${LOGIN}/organizations/oauth2/v2.0/authorize?${q}` };
  },

  async sync(grant): Promise<SyncResult> {
    if (!this.isConfigured() || !grant) {
      const fixtures = await import("./fixtures/entra");
      return { ...analyseTenant(fixtures), payments: [], usedTestData: true };
    }
    const token = await appToken(grant.tenantId);
    const [servicePrincipals, grants, users] = await Promise.all([
      graphGetAll<GraphServicePrincipal>(
        "/servicePrincipals?$select=id,appId,displayName,publisherName,homepage,replyUrls,appOwnerOrganizationId&$top=999",
        token,
      ),
      graphGetAll<GraphGrant>("/oauth2PermissionGrants?$top=999", token),
      graphGetAll<GraphUser>("/users?$select=id,department,accountEnabled&$top=999", token),
    ]);
    return { ...analyseTenant({ servicePrincipals, grants, users }), payments: [], usedTestData: false };
  },
};
