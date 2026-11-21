import { NextResponse, type NextRequest } from "next/server";
import { adminOnly } from "@/lib/auth/guard";
import { getConnector } from "@/connectors";
import { matchApp } from "@/connectors/ai-vendors";
import { readGrant } from "@/connectors/grant-cookie";

// Reads from the source and returns what Bacon found, matched against known AI vendors.
export async function POST(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const denied = await adminOnly();
  if (denied) return denied;
  const { provider } = await params;
  const connector = getConnector(provider);
  if (!connector) return NextResponse.json({ error: "Unknown connector" }, { status: 404 });

  // Signed and tied to this organisation; an edited or borrowed cookie reads as not connected.
  const grant = await readGrant(req, connector.id);
  if (connector.isConfigured() && !grant) {
    return NextResponse.json({ error: "Not connected yet" }, { status: 409 });
  }

  try {
    const result = await connector.sync(grant);
    const matched = result.apps.map((app) => ({ ...app, vendor: matchApp(app)?.name ?? null }));
    return NextResponse.json({
      connector: { id: connector.id, name: connector.name },
      usedTestData: result.usedTestData,
      aiApps: matched.filter((a) => a.vendor),
      otherAppsWithDataAccess: matched.filter((a) => !a.vendor && a.hasDataAccess).length,
      departments: result.departments,
    });
  } catch (e) {
    console.error(`[sync:${connector.id}]`, e);
    return NextResponse.json({ error: "Bacon could not read from the source. Try again in a minute." }, { status: 502 });
  }
}
