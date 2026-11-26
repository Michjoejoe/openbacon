import { NextResponse } from "next/server";
import { adminOnly } from "@/lib/auth/guard";
import { getT } from "@/lib/i18n/server";
import { programmeSheets } from "@/lib/programmes/export";
import { getProgramme } from "@/lib/programmes/store";
import { xlsx } from "@/lib/xlsx";

// The programme page as an Excel file. Admins only; getProgramme runs under the member's RLS,
// so a programme they can't see is a 404, and the numbers are the ones already past the floor.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await adminOnly();
  if (denied) return denied;
  const { id } = await params;
  const [p, t] = await Promise.all([getProgramme(id), getT()]);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const today = new Date().toISOString().slice(0, 10);
  const bytes = xlsx(programmeSheets(p, t.programmes, today));
  const slug = p.name.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase().slice(0, 60) || "programme";
  return new NextResponse(new Blob([bytes as BlobPart]), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="bacon-${slug}-${today}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
