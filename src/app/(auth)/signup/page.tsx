import { SignupForm } from "./SignupForm";
import { integrations } from "@/lib/config";

export const metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ role?: string; intent?: string; invite?: string }> }) {
  const { role, intent, invite } = await searchParams;
  const token = invite && /^[0-9a-f]{32,80}$/.test(invite) ? invite : undefined;
  return <SignupForm initialRole={role === "contractor" || token ? "contractor" : "customer"} intent={intent} invite={token} configured={integrations.supabase()} />;
}
