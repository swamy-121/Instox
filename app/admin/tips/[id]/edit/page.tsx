import Link from "next/link";
import { notFound } from "next/navigation";
import { readDb } from "@/lib/store";
import { toPickerRows } from "@/lib/instruments";
import { getSessionUser } from "@/lib/auth";
import { TipForm } from "@/components/client/admin";
import { TipStatusBadge } from "@/components/tipparts";
import { dateLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

const EDITABLE = ["DRAFT", "PUBLISHED_WAIT_ENTRY", "ACTIVE", "TARGET_1", "TARGET_2"];

export default async function EditTipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = (await getSessionUser())!;
  const db = await readDb();
  const tip = db.tips.find((t) => t.id === id);
  if (!tip) notFound();

  const inst = db.instruments.find((i) => i.id === tip.instrumentId);
  const author = db.users.find((u) => u.id === tip.authorId);
  const isAuthor = tip.authorId === user.id;
  const mayEdit = user.role === "superadmin" || isAuthor;
  const open = EDITABLE.includes(tip.status);
  const published = tip.status !== "DRAFT";
  const instruments = toPickerRows(db.instruments);

  return (
    <div>
      <div className="breadcrumb"><Link href="/admin/tips">Research</Link> / {published ? "Correct idea" : "Edit idea"}</div>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: 19 }}>{published ? "Correct" : "Edit"} {tip.contract?.displaySymbol ?? inst?.symbol ?? "idea"}</h1>
          <p>{tip.side} · {tip.category} · v{tip.version} · <TipStatusBadge status={tip.status} /></p>
        </div>
      </div>

      {!open || !mayEdit ? (
        <div className="card card-pad">
          <div className="alertbar warn">
            {!open
              ? `This idea is ${tip.status} and cannot be edited. Create a new idea instead.`
              : "Staff can edit only their own ideas. The Owner can correct any idea."}
          </div>
          <Link href="/admin/tips" className="btn btn-sm" style={{ marginTop: 12 }}>Back to research</Link>
        </div>
      ) : (
        <div className="split-l">
          <TipForm
            instruments={instruments}
            tip={{
              id: tip.id,
              instrumentId: tip.instrumentId,
              side: tip.side,
              category: tip.category,
              visibility: tip.visibility,
              entryMin: tip.entryMin,
              entryMax: tip.entryMax,
              sl: tip.sl,
              targets: tip.targets,
              rationale: tip.rationale,
              version: tip.version,
              status: tip.status,
            }}
          />
          <div className="card card-pad">
            <h3 style={{ fontSize: 13, marginBottom: 8 }}>Before you save</h3>
            <ul className="small muted" style={{ display: "grid", gap: 8, paddingLeft: 16, listStyle: "disc", lineHeight: 1.65 }}>
              <li>You can change the levels, the audience and the rationale.</li>
              <li>The contract, side and category stay the same.</li>
              <li>Each change writes its own row to the audit trail.</li>
              <li>Saving moves the idea to version v{tip.version + 1}. The earlier version stays in the record.</li>
              {published ? <li>This idea is already public. A correction keeps the same contract and records the earlier levels.</li> : null}
            </ul>
            <p className="help" style={{ marginTop: 12 }}>
              Author: {author?.name ?? "—"} · created {dateLabel(tip.createdAt)}
              {tip.publishedAt ? ` · published ${dateLabel(tip.publishedAt)}` : ""}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
