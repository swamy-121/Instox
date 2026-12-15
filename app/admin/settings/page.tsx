import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/store";
import { FlagsForm } from "@/components/client/admin";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AdminSettings() {
  const me = (await getSessionUser())!;
  const db = await readDb();

  if (me.role !== "superadmin") {
    return (
      <div className="card card-pad" style={{ padding: 36, textAlign: "center" }}>
        <span className="badge badge-gray">Restricted</span>
        <h2 style={{ fontSize: 16, margin: "10px 0 6px" }}>System settings need the superadmin role</h2>
        <p className="small muted">Critical switches require re-authentication in production and are audited.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>System settings</h1>
          <p>Feature flags, legal versions, market schedule and backup policy.</p>
        </div>
      </div>

      <div className="split">
        <div className="card">
          <div className="card-head"><h3>Feature flags</h3><span className="hint">superadmin</span></div>
          <div className="card-body">
            <FlagsForm flags={db.settings.flags} />
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Brand and legal</h3></div>
            <div className="card-body">
              <div className="kv">
                <div><dt>Brand</dt><b>{db.settings.brand}</b></div>
                <div><dt>Risk disclosure</dt><b>{db.settings.legalVersions.risk}</b></div>
                <div><dt>Terms</dt><b>{db.settings.legalVersions.terms}</b></div>
                <div><dt>Privacy</dt><b>{db.settings.legalVersions.privacy}</b></div>
                <div><dt>Data mode</dt><b>{db.settings.marketDataMode}</b></div>
                <div><dt>Payment mode</dt><b>{db.settings.paymentMode}</b></div>
              </div>
              <div className="divider" />
              <div className="row wrap">
                <Link href="/legal/risk" className="btn btn-ghost btn-sm">Preview legal page</Link>
                <Link href="/" className="btn btn-ghost btn-sm">Preview landing</Link>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Schedule and security</h3></div>
            <div className="card-body">
              <div className="kv">
                <div><dt>Equity session</dt><b>09:15 – 15:30 IST</b></div>
                <div><dt>Timezone</dt><b>Asia/Kolkata</b></div>
                <div><dt>Holidays</dt><b>Calendar not loaded</b></div>
                <div><dt>Backups</dt><b>Not scheduled (sandbox)</b></div>
                <div><dt>Restore drill</dt><b>Not run</b></div>
              </div>
              <div className="alertbar warn" style={{ marginTop: 12 }}>
                Launch is blocked until a backup restore drill, security scan and SEO crawl are recorded with real output.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
