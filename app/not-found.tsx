import Link from "next/link";

export default function NotFound() {
  return (
    <div style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="card card-pad" style={{ maxWidth: 420, textAlign: "center" }}>
        <div className="badge badge-gray" style={{ marginBottom: 12 }}>404</div>
        <h1 style={{ fontSize: 22, marginBottom: 8 }}>We could not find that page</h1>
        <p className="small muted" style={{ marginBottom: 18 }}>
          The link may be out of date, or the instrument or idea is not part of this sandbox.
        </p>
        <div className="row" style={{ justifyContent: "center" }}>
          <Link href="/" className="btn">Go to the home page</Link>
          <Link href="/app" className="btn btn-ghost">Open the app</Link>
        </div>
      </div>
    </div>
  );
}
