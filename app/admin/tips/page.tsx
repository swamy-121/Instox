import Link from "next/link";
import { readDb } from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import { getQuote } from "@/lib/market";
import { inr, dateLabel, dateTimeLabel } from "@/lib/format";
import { TipReviewActions } from "@/components/client/admin";
import { TipStatusBadge } from "@/components/tipparts";

export const dynamic = "force-dynamic";

export default async function AdminTips({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const user = (await getSessionUser())!;
  const db = await readDb();
  const tabs = [
    { k: "", l: "All" },
    { k: "DRAFT", l: "Draft" },
    { k: "PUBLISHED", l: "Published" },
    { k: "CLOSED", l: "Closed" },
  ];
  const mayPublish = user.role === "superadmin" || user.canPublishTips === true;
  const rows = db.tips
    .filter((t) => {
      if (!sp.status) return true;
      if (sp.status === "PUBLISHED") return !!t.publishedAt && !["EXPIRED", "WITHDRAWN", "STOPPED"].includes(t.status);
      if (sp.status === "CLOSED") return ["EXPIRED", "WITHDRAWN", "STOPPED", "TARGET_3"].includes(t.status);
      return t.status === sp.status;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 12 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>Research ideas</h1>
          <p>Direct publishing. Draft, check the preview, then publish. The Owner Admin always publishes. Staff need the Owner&apos;s permission, checked on the server at publish time, and can publish only their own ideas.</p>
        </div>
        <div className="head-actions">
          <Link href="/admin/tips/tracking" className="btn btn-ghost btn-sm">Tracking console</Link>
          <Link href="/admin/tips/new" className="btn btn-sm">Create idea</Link>
        </div>
      </div>

      <div className="tabs" style={{ marginBottom: 14 }}>
        {tabs.map((t) => (
          <Link key={t.k} href={t.k ? `/admin/tips?status=${t.k}` : "/admin/tips"} className={`tab ${(sp.status ?? "") === t.k ? "active" : ""}`}>{t.l}</Link>
        ))}
      </div>

      <div className="card">
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead><tr><th>Idea</th><th>Levels</th><th>Visibility</th><th>Status</th><th>Author / publisher</th><th>Created</th><th></th></tr></thead>
            <tbody>
              {rows.map((t) => {
                const q = getQuote(t.instrumentId);
                return (
                  <tr key={t.id}>
                    <td>
                      <span className="sym">{t.contract?.displaySymbol ?? q?.symbol}</span>
                      <div className="sym-sub">{t.contract ? `${t.contract.venue} · ` : ""}{t.category} · {t.side} · v{t.version}</div>
                    </td>
                    <td className="small muted">
                      {inr(t.entryMin)}–{inr(t.entryMax)} · SL {inr(t.sl)}<div className="sym-sub">T {t.targets.map((x) => inr(x)).join(" / ")}</div>
                    </td>
                    <td><span className={`badge ${t.visibility === "premium" ? "badge-amber" : "badge-gray"}`}>{t.visibility}</span></td>
                    <td><TipStatusBadge status={t.status} /></td>
                    <td className="small">{db.users.find((u) => u.id === t.authorId)?.name ?? "—"}<div className="sym-sub">publisher: {db.users.find((u) => u.id === t.publisherId)?.name ?? "not published"}</div></td>
                    <td className="muted">{dateLabel(t.createdAt)}<div className="sym-sub">{t.publishedAt ? `published ${dateTimeLabel(t.publishedAt)}` : "not published"}</div></td>
                    <td className="num">
                      <TipReviewActions tipId={t.id} status={t.status} isAuthor={t.authorId === user.id} role={user.role} mayPublish={mayPublish} symbol={t.contract?.displaySymbol ?? q?.symbol} audience={t.visibility} />
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 ? <tr><td colSpan={7}><div className="empty"><h3>Nothing in this bucket</h3><p>Create an idea or change the filter.</p></div></td></tr> : null}
            </tbody>
          </table>
        </div>

        <div className="mobile-list">
          {rows.map((t) => {
            const q = getQuote(t.instrumentId);
            return (
              <div key={t.id} className="tipcard">
                <div className="between">
                  <div>
                    <div className="row" style={{ gap: 6 }}>
                      <span className="sym">{t.contract?.displaySymbol ?? q?.symbol}</span>
                      <span className={`badge ${t.visibility === "premium" ? "badge-amber" : "badge-gray"}`}>{t.visibility}</span>
                    </div>
                    <div className="sym-sub">{t.contract ? `${t.contract.venue} · ` : ""}{t.category} · {t.side} · v{t.version}</div>
                  </div>
                  <TipStatusBadge status={t.status} />
                </div>
                <div className="kv">
                  <div><dt>Entry</dt><b>{inr(t.entryMin)}–{inr(t.entryMax)}</b></div>
                  <div><dt>Stop</dt><b>{inr(t.sl)}</b></div>
                  <div><dt>Targets</dt><b>{t.targets.map((x) => inr(x)).join(" / ")}</b></div>
                  <div><dt>Author</dt><b>{db.users.find((u) => u.id === t.authorId)?.name ?? "—"}</b></div>
                  <div><dt>Publisher</dt><b>{db.users.find((u) => u.id === t.publisherId)?.name ?? "not published"}</b></div>
                </div>
                <TipReviewActions tipId={t.id} status={t.status} isAuthor={t.authorId === user.id} role={user.role} mayPublish={mayPublish} symbol={t.contract?.displaySymbol ?? q?.symbol} audience={t.visibility} />
              </div>
            );
          })}
          {rows.length === 0 ? <div className="empty"><h3>Nothing in this bucket</h3><p>Create an idea or change the filter.</p></div> : null}
        </div>
      </div>
      <p className="help" style={{ marginTop: 10 }}>Old reviewer rows are kept in history. Withdrawing keeps the record and its events for the audit trail.</p>
    </div>
  );
}
