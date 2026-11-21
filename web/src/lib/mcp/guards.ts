import type { Brief } from "../use-case-brief";
import type { UseCase } from "../types";
import type { McpCaller } from "./auth";

// What leaves Bacon through MCP goes to the customer's own assistant (Claude, ChatGPT, Copilot).
// Team level only: no interview quotes, and no counts for groups too small to stay anonymous.

import { MIN_GROUP_SIZE } from "../privacy";

export { MIN_GROUP_SIZE };

/** Hides interview counts when the team is so small that they could point to a person. */
export function teamLevelUseCase(u: UseCase) {
  const { mentions, interviewsInTeam, ...rest } = u;
  return interviewsInTeam >= MIN_GROUP_SIZE ? { ...rest, mentions, interviewsInTeam } : { ...rest, evidence: "Too few interviews in this team to show counts" };
}

/** A brief without the interview quote, which is the closest thing to a person's own words. */
export function shareableBrief(brief: Brief) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { quote, ...pain } = brief.pain;
  return { ...brief, pain };
}

export class ForbiddenError extends Error {}

export function assertAdmin(caller: McpCaller) {
  if (caller.role !== "admin") throw new ForbiddenError("Only admins can do this. Ask an admin in your organisation.");
}
