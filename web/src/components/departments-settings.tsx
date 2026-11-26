"use client";

import { useEffect, useRef, useState } from "react";
import { rangeFor } from "@/lib/company-size";
import { useT } from "@/lib/i18n/client";
import { companyRange, markDone, updatePlan, useStartPlan, type Department } from "@/lib/start-plan";
import { saveDepartments } from "@/app/(app)/settings/actions";
import { DepartmentsEditor, departmentsValid } from "./departments-editor";
import { Button } from "./ui";

// Departments in Settings › Organisation. Same editor as onboarding and the start plan.
export function DepartmentsSettings({ companySize }: { companySize: number }) {
  const plan = useStartPlan();
  const t = useT();
  const s = t.settings.departments;
  const [list, setList] = useState<Department[]>([]);
  const [saved, setSaved] = useState(false);

  // Load what was saved once the browser state is available, but never over unsaved edits
  // (the stored plan also changes when a step is ticked elsewhere or in another tab).
  const edited = useRef(false);
  useEffect(() => {
    if (!edited.current) setList(plan.departments ?? []);
  }, [plan.departments]);

  const valid = departmentsValid(list);

  return (
    <div className="mt-6 flex flex-col gap-4 border-t border-line pt-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-card-title">{s.title}</h3>
        <p className="text-small text-ink-muted">{s.body}</p>
      </div>
      <DepartmentsEditor
        value={list}
        onChange={(next) => {
          edited.current = true;
          setList(next);
          setSaved(false);
        }}
        companySizeLabel={t.onboarding.sizes[companyRange(plan.company) ?? rangeFor(companySize).id]}
      />
      <div className="flex items-center justify-end gap-3">
        {saved && (
          <span role="status" className="text-small text-ink-muted">
            {t.common.saved}
          </span>
        )}
        <Button
          disabled={!valid}
          onClick={async () => {
            const departments = list.map((d) => ({ ...d, name: d.name.trim() }));
            updatePlan((s) => ({ ...s, departments }));
            markDone("departments");
            setSaved((await saveDepartments(departments)).status === "saved");
          }}
        >
          {s.save}
        </Button>
      </div>
    </div>
  );
}
