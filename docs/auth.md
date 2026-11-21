# Login i Bacon

## Hvilke login-metoder og hvorfor

| Metode | Til hvem | Status |
|---|---|---|
| **Microsoft (Entra, multi-tenant, kun arbejdskonti)** | AI-lead/CIO, bestyrelse, DPO hos M365-kunder (de fleste) | Primær knap |
| **Google Workspace** | Kunder på Google Workspace | Sekundær knap |
| **Login-link på e-mail** | Partnere, bureauer, ekstern DPO, revisor: folk uden konto i kundens tenant | Fallback |
| **Adgangskode** | Dem, der selv har sat en under Settings, fx admin | Tilvalg |
| **SAML SSO** | Større kunder med Okta, Entra Enterprise-app eller andet IdP (Growth) | Bag `NEXT_PUBLIC_AUTH_SSO=on` |

Adgangskode er et tilvalg, ikke standard: den er svagere end de andre metoder, og kunder bør bruge Microsoft eller Google.

Ikke tilbudt: Apple/Facebook/LinkedIn (private konti, intet med arbejdspladsen at gøre), MitID/BankID (identificerer personen, ikke medarbejderen i virksomheden; dyrt og unødvendigt for B2B). Medarbejdere logger aldrig ind: de får et interview-link.

## Opsætning i Supabase
- **Microsoft:** provider `azure`, Azure Tenant URL `https://login.microsoftonline.com/organizations/v2.0` (kun arbejds- og skolekonti). App-registrering med `openid email profile`, intet andet. Slå "verified email" (`xms_edov`) til, så domænet i e-mailen kan stoles på.
- **Google:** OAuth-klient med `openid email profile`.
- **E-mail:** magic link, OTP-udløb 1 time. Redirect URL: `<site>/auth/callback`.
- **SAML:** `supabase sso add` pr. kunde med deres domæne.
- Alle tre redirecter til `/auth/callback`, som sender folk uden organisation til `/onboarding`.

## Ruter
- `/login`, `/auth/callback`, `/auth/logout` (POST) ligger i `web/src/app/(auth)/`.
- `/oauth/consent` (MCP, se `docs/plan-mcp.md`) skal ligge i samme route-gruppe. Den er beskyttet: middleware sender til `/login?next=/oauth/consent?...` og tilbage igen med query-strengen intakt.
- Offentlige stier: `/i/*`, `/share/*`, `/api/mcp` (egen bearer-auth), `/login`, `/auth/*`, `/.well-known/*`. Se `web/src/lib/auth/routes.ts`.

## Organisation ved første login
Domænet i arbejdsmailen foreslår organisationen (`suggested_organization()`), men en admin godkender altid (`join_requests`). Forbrugerdomæner som gmail.com foreslår aldrig noget. Se `supabase/migrations/20261103000000_auth_onboarding.sql`.

## Demo-tilstand
Uden `NEXT_PUBLIC_SUPABASE_URL` og `NEXT_PUBLIC_SUPABASE_ANON_KEY` gør middleware ingenting, alle er demobrugeren, og `/login` viser et "Demo mode"-kort.
