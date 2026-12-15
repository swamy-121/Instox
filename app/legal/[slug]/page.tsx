import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicFooter, PublicNav } from "@/components/public";

const POLICIES: Record<
  string,
  { title: string; version: string; approval?: string; sections: { h: string; p: string[] }[] }
> = {
  risk: {
    title: "Risk disclosure",
    version: "DRAFT v1.2 · awaiting Owner Admin approval",
    approval:
      "This version adds the direct publishing disclosure. The Owner Admin must approve it before release. Until then, treat it as a draft.",
    sections: [
      {
        h: "Market risk",
        p: [
          "Investments and trades in securities and derivatives carry a risk of loss. Past performance does not indicate future results. You can lose more than the amount you expect to risk in leveraged products.",
          "INSTOX does not promise any return. No signal, score or research idea is a guarantee. Every figure in this sandbox is synthetic fixture data, not a live quote.",
        ],
      },
      {
        h: "No advisory relationship",
        p: [
          "INSTOX is not a broker, a portfolio manager or an investment adviser. It does not place orders, collect broker credentials or hold client funds. Nothing on this platform is a personal recommendation.",
          "Research ideas are general observations for education. You are responsible for your own decisions, position sizing and risk limits.",
        ],
      },
      {
        h: "How research is published",
        p: [
          "INSTOX research is published directly by the Owner Admin. Staff can publish only when the Owner Admin gives them that permission. There is no independent reviewer and no second-person approval step.",
          "Do not treat a research idea as checked or endorsed by a third party. It is the operator's own view, based on the recorded rules and data shown with it.",
          "Every idea shows its author, the account that published it, the publication time, the exact instrument or contract, the price basis and the levels that were published. A correction creates a new version and keeps the earlier one. A withdrawal is recorded and the idea leaves the public list.",
          "Publishing permission covers research only. It does not give staff access to billing, system settings, staff management or another person's posts.",
        ],
      },
      {
        h: "Data risk",
        p: [
          "Market data can be delayed, incomplete or wrong. This build has no licensed market-data feed. Freshness labels show the last data timestamp and the mode. Stale data is never shown as live.",
          "When a contract has no verified feed, the idea stays on manual tracking. INSTOX does not mark an entry, target or stop by itself in that case, and manual results are excluded from the automatic win rate.",
        ],
      },
    ],
  },
  terms: {
    title: "Terms of service",
    version: "v1.0 · effective 09 Dec 2026",
    sections: [
      { h: "Using INSTOX", p: ["You must be 18 or older and legally able to enter this agreement. You are responsible for keeping your login credentials safe. Do not share your account or scrape the service."] },
      { h: "Subscriptions", p: ["Paid plans renew for the period shown at checkout. Prices are set by the operator and shown before payment. The sandbox checkout does not charge money and grants test access only."] },
      { h: "Acceptable use", p: ["Do not attempt to bypass access controls, resell data, or use the platform to place automated orders. We may suspend accounts that break these rules."] },
      { h: "Changes", p: ["We may update these terms. A new version is published with a new effective date before it applies to you."] },
    ],
  },
  privacy: {
    title: "Privacy and cookies",
    version: "v1.0 · effective 09 Dec 2026",
    sections: [
      { h: "What we collect", p: ["Account data you enter: name, mobile number, optional email and consent records. Product usage data such as scans run and pages opened. We do not collect card data."] },
      { h: "How we use it", p: ["To run your account, deliver the features you use, keep an audit trail for staff actions, and improve the product. We do not sell personal data."] },
      { h: "Cookies", p: ["We use one essential session cookie to keep you signed in. It is HttpOnly and SameSite. Analytics stays off until a consent-aware first-party setup is approved."] },
      { h: "Your controls", p: ["You can edit your profile, turn off notifications, and request account deletion. Deletion requests are logged and processed under the retention policy."] },
    ],
  },
  refund: {
    title: "Refund and research disclosures",
    version: "DRAFT v1.2 · awaiting Owner Admin approval",
    approval:
      "This version adds the direct publishing disclosure. The Owner Admin must approve it before release. Until then, treat it as a draft.",
    sections: [
      {
        h: "Refunds",
        p: [
          "Refund terms are configured by the operator before launch. In the sandbox no payment is taken, so no refund applies. Any production refund request is recorded against the verified order and its provider outcome.",
        ],
      },
      {
        h: "Research disclosures",
        p: [
          "Research ideas are published directly by the Owner Admin, or by staff the Owner Admin has permitted. INSTOX does not use an independent reviewer, and no second person approves an idea before it goes public.",
          "Each idea shows its author, the account that published it, the publication time, the exact instrument or contract, the price basis and the levels that were published. Premium levels are withheld from Free accounts on the server, not only hidden on screen.",
          "Performance history includes all eligible published calls, including stopped and expired ones, and reports unresolved calls separately. Calls on manual tracking are listed as recorded history and excluded from the automatic win rate. Costs and slippage are not modelled unless stated.",
        ],
      },
      {
        h: "Corrections and withdrawals",
        p: [
          "A correction creates a new version and keeps the earlier levels in the record. A withdrawal is recorded as its own event and the idea leaves the public list. Expired ideas close at their stated expiry and stay in history.",
        ],
      },
      {
        h: "Conflicts",
        p: [
          "Staff must not publish a claim they cannot support with recorded evidence. Publishing permission is granted by the Owner Admin, and every publication, correction and withdrawal is written to the audit log.",
        ],
      },
    ],
  },
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const policy = POLICIES[slug];
  if (!policy) return { title: "Policy not found" };
  return { title: policy.title, description: `${policy.title} for INSTOX.` };
}

export function generateStaticParams() {
  return Object.keys(POLICIES).map((slug) => ({ slug }));
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = POLICIES[slug];
  if (!policy) notFound();
  return (
    <div className="public">
      <PublicNav />
      <div className="legal-page">
        <span className="eyebrow">Disclosures</span>
        <h1 style={{ marginTop: 12 }}>{policy.title}</h1>
        <p className="small muted">{policy.version}</p>
        {policy.approval ? (
          <div className="alertbar warn" style={{ marginTop: 14 }}>
            <strong>Owner approval needed.</strong> {policy.approval}
          </div>
        ) : null}
        <div className="chips" style={{ margin: "18px 0 6px" }}>
          {Object.entries(POLICIES).map(([k, v]) => (
            <Link key={k} href={`/legal/${k}`} className={`chip ${k === slug ? "active" : ""}`}>
              {v.title.split(" ")[0]}
            </Link>
          ))}
        </div>
        {policy.sections.map((s) => (
          <section key={s.h}>
            <h2>{s.h}</h2>
            {s.p.map((para) => (
              <p key={para.slice(0, 30)}>{para}</p>
            ))}
          </section>
        ))}
        <div className="alertbar warn" style={{ marginTop: 24 }}>
          This text is a product draft, not legal advice. The Owner Admin must approve it, with a qualified professional,
          before launch. Direct publishing is described here as it works in this build: no independent review and no
          second-person approval.
        </div>
      </div>
      <PublicFooter />
    </div>
  );
}
