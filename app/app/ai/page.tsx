import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { istDateKey } from "@/lib/market";
import { AiChat } from "@/components/client/actions";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

export default async function AiPage() {
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const db = await readDb();
  const used = db.aiUsage[`${user.id}|${istDateKey()}|chat`] ?? 0;
  const threads = db.threads.filter((t) => t.userId === user.id).slice(-6).reverse();

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Explain this setup</h1>
            <ModeBadge />
            <span className="badge badge-gray">{ent.plan} · {ent.aiDailyLimit}/day</span>
          </div>
          <p>Plain answers built from indicator rules on labelled sample data. No outside AI service is connected.</p>
        </div>
        <div className="head-actions">
          <Link href="/app/ai/tip-checker" className="btn btn-ghost">Tip checker</Link>
        </div>
      </div>

      <div className="split-l">
        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Conversations</h3><span className="hint">{threads.length}</span></div>
            <div className="card-body">
              {threads.length ? (
                <div className="stack" style={{ gap: 8 }}>
                  {threads.map((t) => (
                    <div key={t.id} className="small"><span className="strong">{t.title}</span><div className="xs faint">{t.messages.length} messages</div></div>
                  ))}
                </div>
              ) : (
                <p className="small muted">No conversations yet. Ask a question to start one.</p>
              )}
              <div className="divider" />
              <div className="kv">
                <div><dt>Answers used today</dt><b>{used} / {ent.aiDailyLimit}</b></div>
                <div><dt>Answers come from</dt><b>Indicator rules</b></div>
              </div>
              <p className="help" style={{ marginTop: 10 }}>
                These answers use sample market data and fixed rules. A paid data and language service is not connected.
              </p>
            </div>
          </div>
          <div className="card card-pad">
            <div className="xs strong" style={{ marginBottom: 6 }}>What this assistant will not do</div>
            <ul className="small muted" style={{ display: "grid", gap: 6, paddingLeft: 16, listStyle: "disc" }}>
              <li>Promise or predict returns</li>
              <li>Place, modify or cancel an order</li>
              <li>Give a personal buy/sell instruction</li>
              <li>Invent a price when data is missing</li>
            </ul>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>Conversation</h3><span className="hint">evidence-linked</span></div>
          <div className="card-body">
            <AiChat limit={ent.aiDailyLimit} initialUsed={used} />
          </div>
        </div>
      </div>
    </div>
  );
}
