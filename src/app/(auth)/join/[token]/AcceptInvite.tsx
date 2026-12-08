"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { acceptInvite } from "@/app/app/contractors/manage";
import { Button, Notice, Spinner } from "@/components/ui/form";

export function AcceptInvite({ token }: { token: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="space-y-3">
      {err && <Notice tone="error">{err}</Notice>}
      <Button
        type="button"
        disabled={pending}
        className="h-12 w-full"
        onClick={() =>
          start(async () => {
            const r = await acceptInvite(token);
            if (r?.error) setErr(r.error);
            else router.push("/app/profile");
          })
        }
      >
        {pending && <Spinner />}
        Accept and link my login
      </Button>
    </div>
  );
}
