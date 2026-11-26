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
import type { Messages } from "./en";

// Admin-appens tekster på dansk, samlet fra messages/<område>.ts.

export const da: Messages = {
  ...core.da,
  overview: overview.da,
  ideas: ideas.da,
  register: register.da,
  mapping: mapping.da,
  settings: settings.da,
  onboarding: onboarding.da,
  connections: connections.da,
  auth: auth.da,
  share: share.da,
  programmes: programmes.da,
};
