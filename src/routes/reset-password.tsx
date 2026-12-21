import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Wordmark } from "@/components/store/layout";
import { pageHead } from "@/components/store/prose-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [...pageHead("Set a new password", "Choose a new password for your ARCH NEMESIS account.").meta, { name: "robots", content: "noindex" }],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setReady(true);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters");
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(err.message);
    toast.success("Password updated");
    await navigate({ to: "/account" });
  };

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Wordmark />
        </div>
        <form onSubmit={submit} className="rounded-2xl glass-panel p-6">
          <h1 className="text-2xl font-extrabold">Set a new password</h1>
          {ready ? (
            <>
              <div className="mt-6 space-y-1.5">
                <Label htmlFor="new-password">New password</Label>
                <Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
              <Button type="submit" className="mt-6 w-full" disabled={busy}>
                Save password
              </Button>
            </>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Open this page from the reset link in your email. If the link has expired, request a new one from the sign-in page.
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
