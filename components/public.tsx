import Link from "next/link";

export function PublicNav() {
  return (
    <header className="pubnav">
      <Link href="/" className="brand">
        <span className="brand-mark">I</span>
        INSTOX
      </Link>
      <nav className="pubnav-links" aria-label="Public navigation">
        <a href="/#features">Features</a>
        <a href="/#pricing">Pricing</a>
        <Link href="/about">About</Link>
        <Link href="/legal/risk">Disclosures</Link>
      </nav>
      <details className="pubnav-menu">
        <summary aria-label="Open menu">Menu</summary>
        <div className="pubnav-menu-panel">
          <a href="/#features">Features</a>
          <a href="/#pricing">Pricing</a>
          <Link href="/about">About</Link>
          <Link href="/legal/risk">Disclosures</Link>
          <Link href="/legal/terms">Terms</Link>
          <Link href="/login">Sign in</Link>
        </div>
      </details>
      <div className="row" style={{ gap: 8 }}>
        <Link href="/login" className="btn btn-ghost btn-sm pubnav-signin">Sign in</Link>
        <Link href="/register" className="btn btn-sm">Get started</Link>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="pubfooter">
      <div className="pubfooter-inner">
        <div className="row" style={{ gap: 10 }}>
          <span className="brand" style={{ fontSize: 12 }}>
            <span className="brand-mark" style={{ width: 20, height: 20, fontSize: 10 }}>I</span>
            INSTOX
          </span>
          <span>© {new Date().getFullYear()} INSTOX. Sandbox build.</span>
        </div>
        <div className="row" style={{ gap: 18 }}>
          <Link href="/legal/risk">Risk disclosure</Link>
          <Link href="/legal/terms">Terms</Link>
          <Link href="/legal/privacy">Privacy</Link>
          <Link href="/legal/refund">Refunds</Link>
          <Link href="/about">Contact</Link>
        </div>
      </div>
      <div className="pubfooter-inner" style={{ marginTop: 14 }}>
        <p style={{ maxWidth: 720, lineHeight: 1.6 }}>
          INSTOX is a market analytics product, not a broker or an investment adviser. It does not place orders, hold funds or
          guarantee returns. All prices shown in this build are synthetic fixture data, not live quotes. No market-data
          provider is connected.
        </p>
      </div>
    </footer>
  );
}
