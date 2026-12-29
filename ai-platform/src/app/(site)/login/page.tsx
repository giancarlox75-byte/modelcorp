import type { Metadata } from "next";
import Link from "next/link";
import { googleOn } from "@/config/site";
import { AuthForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="auth">
      <div className="auth-form">
        <h1>Welcome back</h1>
        <p>We&rsquo;ll email you a link to sign in{googleOn && ", or use Google"}.</p>
        {error && (
          <div className="notice" role="alert">
            {error === "google" ? "Signing in with Google didn't work. Try again, or use your email." : "That link has expired or was already used. Ask for a new one below, and open it in this browser."}
          </div>
        )}
        <AuthForm mode="login" />
        <p>
          New here? <Link href="/signup" className="textlink">Create a free account</Link>
        </p>
      </div>
      <aside className="auth-side">
        <h2>Say it. Approve it. Done.</h2>
      </aside>
    </div>
  );
}
