import Link from "next/link";
import { readDb } from "@/lib/store";
import { toPickerRows } from "@/lib/instruments";
import { TipForm } from "@/components/client/admin";

export const dynamic = "force-dynamic";

export default async function NewTip() {
  const db = await readDb();
  const instruments = toPickerRows(db.instruments);
  return (
    <div>
      <div className="breadcrumb"><Link href="/admin/tips">Research</Link> / New idea</div>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: 19 }}>Create research idea</h1>
          <p>Draft first. Open Preview to check the exact contract, levels and audience, then Publish now. No approval step.</p>
        </div>
      </div>
      <div className="split-l">
        <TipForm instruments={instruments} />
        <div className="card card-pad">
          <h3 style={{ fontSize: 13, marginBottom: 8 }}>Validation rules</h3>
          <ul className="small muted" style={{ display: "grid", gap: 8, paddingLeft: 16, listStyle: "disc", lineHeight: 1.65 }}>
            <li>BUY: stop strictly below entry, targets strictly above.</li>
            <li>SELL: stop strictly above entry, targets strictly below.</li>
            <li>One to three targets. A fourth is rejected.</li>
            <li>Futures and options use an exact contract from the instrument master.</li>
            <li>Levels must sit on the contract tick size.</li>
            <li>Rationale must state the evidence, not a promise.</li>
          </ul>
          <div className="alertbar warn" style={{ marginTop: 12 }}>
            Entry, stop and targets are the contract price or option premium. No order is placed.
          </div>
        </div>
      </div>
    </div>
  );
}
