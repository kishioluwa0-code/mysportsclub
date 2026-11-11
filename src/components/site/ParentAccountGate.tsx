import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

type AuthMode = "sign-in" | "create";

/** A valid active parent session is required before protected intake forms render. */
export function ParentAccountGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setChecking(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setChecking(false);
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const normalizedEmail = email.trim().toLowerCase();
    try {
      if (mode === "create") {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: { emailRedirectTo: `${window.location.origin}/portal` },
        });
        if (error) throw error;
        if (!data.session) {
          toast.error(
            "Account created but no active session was returned. Check Supabase email-confirmation settings, then sign in.",
          );
          setMode("sign-in");
          return;
        }
        setSession(data.session);
        toast.success("Parent account created. Continue with your application.");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error) throw error;
        setSession(data.session);
        toast.success("Signed in. Continue with your application.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not authenticate your account");
    } finally {
      setBusy(false);
    }
  }

  if (checking)
    return (
      <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        Checking parent account…
      </p>
    );
  if (session) return <>{children}</>;

  return (
    <section
      className="rounded-xl border-t-4 border-gold bg-card p-6 shadow-lg sm:p-8"
      aria-labelledby="parent-auth-title"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary text-primary">
          <LockKeyhole className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-primary">
            Parent account required
          </p>
          <h2
            id="parent-auth-title"
            className="mt-1 font-display text-2xl font-bold uppercase text-navy"
          >
            {mode === "sign-in" ? "Sign in to continue" : "Create your parent account"}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in or create an account before viewing or submitting a trial registration or full
            application.
          </p>
        </div>
      </div>
      <form onSubmit={(event) => void submit(event)} className="mt-6 grid gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="parent-gate-email">Parent / guardian email</Label>
          <Input
            id="parent-gate-email"
            type="email"
            autoComplete="email"
            required
            maxLength={255}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="parent-gate-password">Password (at least 8 characters)</Label>
          <Input
            id="parent-gate-password"
            type="password"
            autoComplete={mode === "create" ? "new-password" : "current-password"}
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={busy} className="font-display font-bold uppercase">
          {busy
            ? "Please wait…"
            : mode === "create"
              ? "Create parent account"
              : "Sign in and continue"}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        {mode === "sign-in" ? "New to Buruj?" : "Already have an account?"}{" "}
        <button
          type="button"
          className="font-semibold text-primary underline underline-offset-4"
          onClick={() => setMode(mode === "sign-in" ? "create" : "sign-in")}
        >
          {mode === "sign-in" ? "Create an account" : "Sign in"}
        </button>
      </p>
    </section>
  );
}
