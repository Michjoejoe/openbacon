"use server";

import { headers } from "next/headers";
import { cleanPulse } from "@/lib/programmes/pulse";
import { getPublicProgramme, savePulse } from "@/lib/programmes/store";
import { allowed, clientKey } from "@/lib/rate-limit";

// One weekly pulse from the respondent's page. Only the pulse's own fields are kept, each in its
// own shape; in employees mode "learned" is only yes or no, so no free text from one person.
export async function sendPulse(key: string, raw: unknown): Promise<boolean> {
  if (!allowed(`pulse:${clientKey(await headers())}`, 10, 60_000)) return false;
  const programme = await getPublicProgramme(key);
  if (!programme?.running || !programme.week) return false;
  const answers = cleanPulse(raw, programme.respondentMode);
  if (!answers) return false;
  return savePulse(key, programme.week, answers);
}
