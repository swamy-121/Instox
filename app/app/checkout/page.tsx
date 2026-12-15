import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, readDb } from "@/lib/store";
import { inr, dateLabel } from "@/lib/format";
import { Checkout } from "@/components/client/actions";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ planId?: string }> }) {
  const sp = await searchParams;
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const db = await readDb();
  const plan = db.plans.find((p) => p.id === sp.planId) ?? db.plans[0];
  const receipt = db.orders.filter((o) => o.userId === user.id).slice(-3).reverse();

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="breadcrumb"><Link href="/app/plans">Plans</Link> / Checkout</div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Secure checkout</h1>
            <span className="badge badge-amber">Sandbox</span>
          </div>
          <p>Server-created order. Amount comes from the active plan version, never from the browser.</p>
        </div>
      </div>

      <div className="split-l">
        <div className="card">
          <div className="card-head"><h3>Order summary</h3><span className="hint">order id created on submit</span></div>
          <div className="card-body">
            <div className="between" style={{ marginBottom: 8 }}>
              <div>
                <div className="strong">{plan.name} plan</div>
                <div className="xs faint">{plan.durationDays} days · version {plan.version}</div>
              </div>
              <div className="strong tnum">₹{inr(plan.pricePaise / 100, 0)}</div>
            </div>
            <div className="divider" />
            <div className="kv">
              <div><dt>Subtotal</dt><b>₹{inr(plan.pricePaise / 100, 0)}</b></div>
              <div><dt>Taxes</dt><b>Included</b></div>
              <div><dt>Renewal</dt><b>Manual · no auto-debit in sandbox</b></div>
              <div><dt>Total due</dt><b>₹{inr(plan.pricePaise / 100, 0)}</b></div>
            </div>
            <div className="divider" />
            {sub ? (
              <div className="alertbar good" style={{ display: "block" }}>
                You already have Premium until {dateLabel(sub.endAt)}. A new sandbox purchase replaces the test subscription.
              </div>
            ) : null}
            <div style={{ marginTop: 14 }}>
              <Checkout planId={plan.id} label={`${plan.name} for ${plan.durationDays} days`} price={`₹${inr(plan.pricePaise / 100, 0)}`} />
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Payment provider</h3><span className="badge badge-gray">Not connected</span></div>
            <div className="card-body">
              <p className="small muted" style={{ lineHeight: 1.65 }}>
                Sandbox mode grants test access after a simulated success. A production build creates the order on the
                server, opens the provider checkout, then verifies the signature, amount, currency and order identity in
                the webhook before it grants access once.
              </p>
              <div className="kv" style={{ marginTop: 12 }}>
                <div><dt>Mode</dt><b>SANDBOX</b></div>
                <div><dt>Card data stored</dt><b>None</b></div>
                <div><dt>Webhook verification</dt><b>Simulated</b></div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Recent orders</h3></div>
            <div className="card-body">
              {receipt.length ? (
                <div className="stack" style={{ gap: 8 }}>
                  {receipt.map((o) => (
                    <div key={o.id} className="between small">
                      <div>
                        <div className="strong tnum">{o.id}</div>
                        <div className="xs faint">{o.createdAt.slice(0, 10)} · {o.planVersion}</div>
                      </div>
                      <div className="right">
                        <div className="tnum">₹{inr(o.amountPaise / 100, 0)}</div>
                        <span className={`badge ${o.status === "paid" ? "badge-green" : "badge-gray"}`}>{o.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="small muted">No orders yet.</p>
              )}
            </div>
          </div>

          <div className="alertbar info">
            <Icon name="lock" size={15} />
            <span>Nothing on this page charges money. Use the sandbox button to test the premium screens.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
