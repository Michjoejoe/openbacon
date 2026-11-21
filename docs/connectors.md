# Connectors

How Bacon reads from customers' systems. Every connector is read-only and asks for the smallest scopes that work (see CLAUDE.md, "Hårde regler").

## How a connector works

Each connector lives in `web/src/connectors/<id>.ts` and implements the `Connector` interface in `types.ts`:

1. **Connect.** `/api/connect/<id>/start` sends the customer's admin to the provider to grant read-only access. The provider sends them back to `/api/connect/<id>/callback`.
2. **Sync.** `/api/connectors/<id>/sync` reads apps, payments and departments and returns them in one shape.
3. **Match.** `ai-vendors.ts` matches findings against the AI vendor list (domains for apps, card text for payments).

Without keys in `.env.local`, a connector runs the same code on test data (`fixtures/`). The app shows "Example data until keys are added".

Privacy is enforced in the connector, not in the UI: user ids are only used in memory to count, and no group under 5 people is ever returned (`groupSmall`). Tests in `entra.test.ts` check both.

## Status

| Connector | Kind | Status |
|---|---|---|
| Microsoft Entra | Logins, departments | Built. Needs an app registration |
| e-conomic | Accounting | Next. Check which grant role is the smallest that can read vouchers |
| Google Workspace | Logins | Later. Google must verify the app first, which can take weeks, so apply early |
| Dinero, Uniconta | Accounting | Later. Partner agreements needed |

## Set up Microsoft Entra

Done once, by us, for all customers.

1. In the Azure portal (Microsoft Entra ID → App registrations), create **New registration**.
   - Name: Bacon
   - Supported account types: **Accounts in any organizational directory (Multitenant)**
   - Redirect URI (Web): `http://localhost:3000/api/connect/entra/callback`, and later the production URL
2. Under **API permissions**, add Microsoft Graph **application** permissions (not delegated):
   - `Application.Read.All`: which apps exist
   - `DelegatedPermissionGrant.Read.All`: which apps people have given access
   - `User.Read.All`: the department field, to count people per department
3. Under **Certificates & secrets**, create a client secret.
4. Put the values in `web/.env.local`:

   ```
   ENTRA_CLIENT_ID=<Application (client) ID>
   ENTRA_CLIENT_SECRET=<the secret value>
   ```

5. Restart the dev server. "Connect Microsoft Entra" in the start plan now goes to Microsoft.

**What the customer sees:** their admin signs in and approves the three read-only permissions once. Bacon then reads with its own app identity. The only thing stored per customer is their tenant id.

**Before production:** move the grant from the cookie to the `connections` table, run sync as a nightly Supabase job, and publish the app with a verified publisher domain so admins see a verified name.
