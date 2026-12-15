import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor } from "@/lib/store";
import { INSTRUMENTS } from "@/lib/market";
import { TipChecker } from "@/components/client/actions";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

export default async function TipCheckerPage() {
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const instruments = INSTRUMENTS.map((i) => ({ id: i.id, symbol: i.symbol }));

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Check a trade idea</h1>
            <ModeBadge />
            <span className="badge badge-gray">{ent.tipCheckerDailyLimit} checks / day</span>
          </div>
          <p>Validate your levels, see the risk-to-reward ratio and read the rule evidence before you act.</p>
        </div>
        <div className="head-actions">
          <Link href="/app/ai" className="btn btn-ghost">Explain a setup</Link>
        </div>
      </div>

      <TipChecker instruments={instruments} limit={ent.tipCheckerDailyLimit} />

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <h3 style={{ fontSize: 13, marginBottom: 8 }}>Rules this checker enforces</h3>
        <div className="grid g3" style={{ gap: 12 }}>
          <div><div className="xs strong">Level order</div><p className="small muted">For a BUY, stop below entry and target above. For a SELL, the reverse. Inverted or zero-risk levels are rejected.</p></div>
          <div><div className="xs strong">Position risk</div><p className="small muted">Risk is the entry-to-stop distance. The ratio uses the stated target and does not model slippage or costs.</p></div>
          <div><div className="xs strong">Quota</div><p className="small muted">Counted per user, per IST day, atomically. A refresh cannot reset the count.</p></div>
        </div>
      </div>
    </div>
  );
}
