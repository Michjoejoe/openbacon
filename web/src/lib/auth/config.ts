// Sign-in is on when Supabase is configured. Without the keys the app runs on demo data
// as the demo user, and every page is open. That is the dev bypass: it never applies
// when the keys are set, so a deployment with Supabase can't fall back to it by accident.
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
}

/** A production deployment on Vercel. Demo mode (every page open) is never allowed there. */
export function isProduction() {
  return process.env.VERCEL_ENV === "production";
}

export function authEnabled() {
  return supabaseEnv() !== null;
}

// SAML SSO is a Growth feature and needs a provider set up per customer in Supabase,
// so the login page only offers it when switched on.
export function ssoEnabled() {
  return authEnabled() && process.env.NEXT_PUBLIC_AUTH_SSO === "on";
}
