import { SignupForm } from "./SignupForm";
import { integrations } from "@/lib/config";

export const metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ role?: string; intent?: string }> }) {
  const { role, intent } = await searchParams;
  return <SignupForm initialRole={role === "contractor" ? "contractor" : "customer"} intent={intent} configured={integrations.supabase()} />;
}
