import { getSessionUser } from "@/lib/auth";
import { SettingsForm } from "@/components/client/actions";
import { ModeBadge } from "@/components/common";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = (await getSessionUser())!;

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Settings</h1>
            <ModeBadge />
          </div>
          <p>Notifications, privacy controls, display and installation.</p>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Notifications</h3><span className="hint">consent aware</span></div>
            <div className="card-body">
              <SettingsForm initial={{ tips: true, product: false, push: false }} />
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Privacy and data</h3></div>
            <div className="card-body">
              <div className="kv">
                <div><dt>Session cookie</dt><b>HttpOnly · SameSite Lax</b></div>
                <div><dt>Analytics</dt><b>Off</b></div>
                <div><dt>Data we store</dt><b>Profile, watchlist, alerts, paper trades, AI quota</b></div>
              </div>
              <p className="help" style={{ marginTop: 10 }}>
                Private data is never cached by the service worker. Signing out clears the session. Deletion requires
                re-authentication and is recorded in the audit log.
              </p>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Install and display</h3></div>
            <div className="card-body">
              <p className="small muted" style={{ lineHeight: 1.65 }}>
                INSTOX is an installable web app. On Android Chrome, open the browser menu and choose “Install app”. On
                iPhone, open Share, then “Add to Home Screen”.
              </p>
              <div className="kv" style={{ marginTop: 10 }}>
                <div><dt>Language</dt><b>English (i18n ready)</b></div>
                <div><dt>Theme</dt><b>Light</b></div>
                <div><dt>Offline</dt><b>Static shell only</b></div>
              </div>
              <div className="alertbar info" style={{ marginTop: 12 }}>
                <Icon name="download" size={15} />
                <span>The offline page blocks data actions. It never shows a cached price as live.</span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Help and account</h3></div>
            <div className="card-body">
              <div className="stack" style={{ gap: 8 }}>
                <a href="/legal/risk" className="btn btn-ghost btn-sm">Risk disclosure</a>
                <a href="mailto:support@example.com" className="btn btn-ghost btn-sm">Contact support</a>
                <span className="help">Signed in as {user.email ?? user.mobile.slice(0, 2) + "••••••" + user.mobile.slice(-2)}.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
