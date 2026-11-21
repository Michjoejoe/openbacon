// Work email domains. Used to suggest the organisation a new user probably belongs to.

// Consumer mail providers common in the Nordics. A domain on this list never points to an
// organisation, so two strangers with gmail.com never see each other's company.
const publicDomains = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "outlook.dk", "hotmail.com", "hotmail.dk", "live.com", "live.dk",
  "msn.com", "icloud.com", "me.com", "mac.com", "yahoo.com", "yahoo.dk", "proton.me", "protonmail.com",
  "mail.dk", "jubii.dk", "ofir.dk", "get2net.dk", "stofanet.dk", "youmail.dk", "telia.com", "online.no",
  "hotmail.se", "live.se", "outlook.se", "yahoo.se", "hotmail.no", "live.no", "outlook.com.no", "hotmail.fi", "suomi24.fi",
]);

export function emailDomain(email: string | null | undefined) {
  const domain = email?.trim().toLowerCase().split("@")[1];
  return domain && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain) ? domain : null;
}

export function isPublicDomain(domain: string) {
  return publicDomains.has(domain.toLowerCase());
}

// The domain an organisation can claim, or null for consumer mail.
export function workDomain(email: string | null | undefined) {
  const domain = emailDomain(email);
  return domain && !isPublicDomain(domain) ? domain : null;
}

// "nordlys.dk" → "Nordlys". A starting point for the company name, nothing more.
export function nameFromDomain(domain: string) {
  const label = domain.split(".").slice(-2, -1)[0] ?? domain;
  return label
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
