import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { getSignals } from "@/lib/market";
import { CustomScanner } from "@/components/client/scanner";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

export default async function CustomScanPage() {
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const rows = getSignals().map(({ rules, ...r }) => r);
  const db = await readDb();
  const saved = (db.scans ?? []).filter((s) => s.userId === user.id && s.kind === "equity");

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="breadcrumb"><Link href="/app/pulse">Pulse</Link> / Custom scan</div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Build your scan</h1>
            <ModeBadge />
            <span className="badge badge-amber">Premium</span>
          </div>
          <p>Typed rule builder with bounded thresholds. Rules run against the latest closed snapshot.</p>
        </div>
      </div>
      <CustomScanner rows={rows} premium={ent.premium} saved={saved} />
      <p className="help" style={{ marginTop: 12 }}>
        Saved scanners keep their rule version so a repeat run is comparable. Invalid thresholds are rejected before the
        scan starts.
      </p>
    </div>
  );
}
