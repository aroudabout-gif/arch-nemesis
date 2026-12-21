import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Wordmark } from "@/components/store/layout";
import { pageHead } from "@/components/store/prose-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { logAuthEvent } from "@/lib/security.functions";

type Mode = "signin" | "register" | "forgot";
const Email = z.string().trim().toLowerCase().email("Enter a valid email address").max(255);
const Password = z.string().min(8, "Use at least 8 characters").max(72);

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = s["redirect"];
    return typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? { redirect: r } : {};
  },
  head: () => ({
    ...pageHead("Sign in", "Sign in or create your ARCH NEMESIS account to buy and access your digital products."),
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const logEvent = useServerFn(logAuthEvent);
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) void navigate({ to: search.redirect ?? "/account", replace: true });
  }, [loading, user, navigate, search.redirect]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const parsedEmail = Email.safeParse(email);
    if (!parsedEmail.success) return setError(parsedEmail.error.issues[0]?.message ?? "Enter a valid email address");
    if (mode !== "forgot") {
      const parsedPassword = Password.safeParse(password);
      if (!parsedPassword.success) return setError(parsedPassword.error.issues[0]?.message ?? "Check your password");
    }
    if (mode === "register" && name.trim().length < 2) return setError("Enter a display name");
    const address = parsedEmail.data;
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error: err } = await supabase.auth.signInWithPassword({ email: address, password });
        if (err) {
          void logEvent({ data: { type: "login.failed", email: address } }).catch(() => undefined);
          setError(err.message.includes("confirm") ? "Confirm your email first — check your inbox." : "Wrong email or password.");
          return;
        }
        void logEvent({ data: { type: "login.success", email: address } }).catch(() => undefined);
        toast.success("Signed in");
      } else if (mode === "register") {
        const { data, error: err } = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: name.trim().slice(0, 60) } },
        });
        if (err) return setError(err.message);
        void logEvent({ data: { type: "register", email: address } }).catch(() => undefined);
        if (!data.session) setNotice("Check your email and open the confirmation link to finish creating your account.");
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (err) return setError(err.message);
        void logEvent({ data: { type: "password_reset.requested", email: address } }).catch(() => undefined);
        setNotice("If that address has an account, a reset link is on its way.");
      }
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "signin" ? "Sign in" : mode === "register" ? "Create account" : "Reset password";
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-4 py-12">
      <div className="absolute inset-0 grid-fade" aria-hidden />
      <div className="absolute left-1/2 top-0 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-[120px]" aria-hidden />
      <div className="relative w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Wordmark />
        </div>
        <form onSubmit={submit} className="rounded-2xl glass-panel p-6" noValidate>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <div className="mt-6 space-y-4">
            {mode === "register" && (
              <div className="space-y-1.5">
                <Label htmlFor="name">Display name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" maxLength={60} />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                />
              </div>
            )}
          </div>
          {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
          {notice && <p role="status" className="mt-4 text-sm text-success">{notice}</p>}
          <Button type="submit" className="mt-6 w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            {mode === "signin" ? "Sign in" : mode === "register" ? "Create account" : "Send reset link"}
          </Button>
          <div className="mt-5 flex flex-col gap-2 text-center text-sm text-muted-foreground">
            {mode === "signin" && (
              <>
                <button type="button" className="hover:text-foreground" onClick={() => setMode("forgot")}>Forgot your password?</button>
                <button type="button" className="hover:text-foreground" onClick={() => setMode("register")}>New here? Create an account</button>
              </>
            )}
            {mode !== "signin" && (
              <button type="button" className="hover:text-foreground" onClick={() => setMode("signin")}>Back to sign in</button>
            )}
          </div>
        </form>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          <Link to="/" className="hover:text-foreground">Back to the store</Link>
        </p>
      </div>
    </div>
  );
}
