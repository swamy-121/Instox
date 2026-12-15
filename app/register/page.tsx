import type { Metadata } from "next";
import { AuthFlow, AuthShell } from "@/components/client/auth";

export const metadata: Metadata = { title: "Create account", robots: { index: false, follow: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  return (
    <AuthShell mode="register">
      <AuthFlow mode="register" next={sp.next} />
    </AuthShell>
  );
}
