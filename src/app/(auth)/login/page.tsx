import { LoginForm } from "./LoginForm";
import { integrations } from "@/lib/config";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <LoginForm next={next} configured={integrations.supabase()} />;
}
