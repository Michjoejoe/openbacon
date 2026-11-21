// Every source Bacon reads from is a connector with the same shape:
// connect (the customer grants read-only access), sync (read), and return
// normalised findings. Matching findings to AI vendors happens afterwards, in one place.

export type ProviderId = "entra" | "google" | "economic" | "dinero" | "uniconta";

export type ConnectorKind = "Logins" | "Accounting";

// An app people sign in to with their work account.
export type FoundApp = {
  externalId: string;
  name: string;
  publisher: string | null;
  domains: string[];
  userCount: number;
  // People per department. Departments below MIN_GROUP_SIZE are already merged.
  usersByDepartment: Record<string, number>;
  scopes: string[];
  hasDataAccess: boolean;
};

// A payment found in the books.
export type FoundPayment = {
  externalId: string;
  vendorText: string;
  amount: number;
  currency: string;
  date: string;
};

export type DepartmentCount = { name: string; people: number };

export type SyncResult = {
  apps: FoundApp[];
  payments: FoundPayment[];
  departments: DepartmentCount[];
  // True when the connector ran on test data because no keys are configured.
  usedTestData: boolean;
};

// What a connector needs to remember about a customer between syncs.
// For Entra this is only the tenant id; the app's own secret stays in env.
export type ConnectionGrant = { tenantId: string };

export interface Connector {
  id: ProviderId;
  name: string;
  kind: ConnectorKind;
  // Shown to the customer before they grant access.
  permissions: { scope: string; why: string }[];
  // Live when the keys for this connector are set. Otherwise it runs on test data.
  isConfigured(): boolean;
  authorizeUrl(params: { state: string; redirectUri: string }): string;
  // Called each time the provider sends the admin back. Either the grant is complete, or the
  // provider needs one more round trip (Entra: a sign-in that proves which tenant it is).
  completeGrant(query: URLSearchParams, ctx: { redirectUri: string; state: string }): Promise<{ grant: ConnectionGrant } | { redirect: string }>;
  sync(grant: ConnectionGrant | null): Promise<SyncResult>;
}
