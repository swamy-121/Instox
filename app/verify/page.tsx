import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFlow, AuthShell } from "@/components/client/auth";

export const metadata: Metadata = { title: "Verify mobile", robots: { index: false, follow: false } };

export default function VerifyPage() {
  return (
    <AuthShell mode="verify">
      <Suspense fallback={<p className="small muted">Loading…</p>}>
        <AuthFlow mode="verify" />
      </Suspense>
    </AuthShell>
  );
}
