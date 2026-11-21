import Anthropic from "@anthropic-ai/sdk";
import { NextResponse, type NextRequest } from "next/server";
import { adminOnly } from "@/lib/auth/guard";
import { exampleProfile } from "@/lib/company-profile";
import { profileWithClaude } from "@/lib/company-profile-agent";
import { getAccount } from "@/lib/account";
import type { InterviewLanguage } from "@/lib/interview/types";
import { fetchSite, SiteError } from "@/lib/fetch-site";

// Reads a company's public website and returns what Bacon understood, with starter use cases.
export async function POST(req: NextRequest) {
  const denied = await adminOnly();
  if (denied) return denied;
  let body: { url?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (typeof body.url !== "string" || !body.url.trim() || body.url.length > 300) {
    return NextResponse.json({ error: "Enter your company's web address." }, { status: 400 });
  }

  let site;
  try {
    site = await fetchSite(body.url);
  } catch (error) {
    const message = error instanceof SiteError ? error.message : "Bacon couldn't read that website.";
    return NextResponse.json({ error: message }, { status: 422 });
  }

  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json(exampleProfile(site));

  try {
    // Written in the organisation's language, like everything people there read.
    const language = ((await getAccount())?.org.locale ?? "en") as InterviewLanguage;
    return NextResponse.json(await profileWithClaude(site, undefined, language));
  } catch (error) {
    if (error instanceof Anthropic.APIError) console.error(`[company] Claude API error ${error.status}:`, error.message);
    else console.error("[company]", error);
    // Reading the site worked, so fall back to the simple guess rather than failing.
    return NextResponse.json(exampleProfile(site));
  }
}
