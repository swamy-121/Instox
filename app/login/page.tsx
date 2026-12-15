import type { Metadata } from "next";
import { AuthFlow, AuthShell } from "@/components/client/auth";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  return (
    <AuthShell mode="login">
      <AuthFlow mode="login" next={sp.next} />
    </AuthShell>
  );
}
