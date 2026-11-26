import * as core from "./messages/core";
import * as overview from "./messages/overview";
import * as ideas from "./messages/ideas";
import * as register from "./messages/register";
import * as mapping from "./messages/mapping";
import * as settings from "./messages/settings";
import * as onboarding from "./messages/onboarding";
import * as connections from "./messages/connections";
import * as auth from "./messages/auth";
import * as share from "./messages/share";
import * as programmes from "./messages/programmes";

// The admin app's text, in English. Each area lives in messages/<area>.ts with its English
// and Danish side by side; the Danish must have the same shape (typeof en), so the compiler
// catches a missing text. Employee-facing text lives in lib/interview/copy.ts, not here.

export const en = {
  ...core.en,
  overview: overview.en,
  ideas: ideas.en,
  register: register.en,
  mapping: mapping.en,
  settings: settings.en,
  onboarding: onboarding.en,
  connections: connections.en,
  auth: auth.en,
  share: share.en,
  programmes: programmes.en,
};

export type Messages = typeof en;
