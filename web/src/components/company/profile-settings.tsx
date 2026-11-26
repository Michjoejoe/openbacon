"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { isIndustry } from "@/lib/company-profile";
import { updatePlan, useStartPlan } from "@/lib/start-plan";
import { Button } from "../ui";
import { WebsiteProfile, type ProfileValue } from "./website-profile";

const EMPTY: ProfileValue = { website: "", industry: "", summary: "", customers: null, picks: [] };

// Website and industry in Settings › Organisation. Same component as in onboarding.
export function ProfileSettings({ orgName }: { orgName: string }) {
  const plan = useStartPlan();
  const t = useT();
  const w = t.onboarding.website;
  const industry = plan.company?.industry;
  const [value, setValue] = useState<ProfileValue>(EMPTY);
  const [saved, setSaved] = useState(false);

  // Load what was saved once the browser state is available, but never over unsaved edits.
  const edited = useRef(false);
  useEffect(() => {
    if (edited.current) return;
    setValue({
      website: plan.company?.website ?? "",
      industry: plan.company?.industry ?? "",
      summary: plan.profile?.summary ?? "",
      customers: plan.profile?.customers ?? null,
      picks: plan.profile?.picks ?? [],
    });
  }, [plan.company?.website, plan.company?.industry, plan.profile]);

  function save() {
    updatePlan((s) => ({
      ...s,
      company: {
        name: s.company?.name || orgName,
        country: s.company?.country ?? "Denmark",
        language: s.company?.language ?? "Danish",
        ...s.company,
        ...(s.company?.name ? {} : { name: orgName }),
        website: value.website || undefined,
        industry: value.industry || undefined,
      },
      profile: { summary: value.summary, customers: value.customers, picks: value.picks },
    }));
    setSaved(true);
  }

  return (
    <div className="mt-6 flex flex-col gap-4 border-t border-line pt-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-card-title">{w.title}</h3>
        <p className="text-small text-ink-muted">{isIndustry(industry) ? w.suggestsFor(t.onboarding.industries[industry]) : w.tellBacon}</p>
      </div>
      <WebsiteProfile
        value={value}
        onChange={(v) => {
          edited.current = true;
          setValue(v);
          setSaved(false);
        }}
      />
      <div className="flex items-center justify-end gap-3">
        {saved && (
          <span role="status" className="text-small text-ink-muted">
            {t.common.saved}
          </span>
        )}
        <Button onClick={save} disabled={!value.industry}>
          {t.common.save}
        </Button>
      </div>
    </div>
  );
}
