import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import logoAssetSrc from "@/assets/buruj-crest.jpeg";
const logoAsset = { url: logoAssetSrc };
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect:
      typeof search["redirect"] === "string" &&
      search["redirect"].startsWith("/") &&
      !search["redirect"].startsWith("//")
        ? search["redirect"]
        : "/dashboard",
  }),
  head: () => ({
    meta: [
      { title: "Account Sign In — Buruj Sports Academy" },
      {
        name: "description",
        content: "Secure parent, staff and coach access for Buruj Sports Academy.",
      },
      { property: "og:title", content: "Account Sign In — Buruj Sports Academy" },
      { property: "og:description", content: "Secure parent and staff account access." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [firstLoginChoice, setFirstLoginChoice] = useState(false);
  const [passwordSetup, setPasswordSetup] = useState(false);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast.error("Email or password is incorrect");
      return;
    }
    if (data.user.user_metadata?.temporary_password === true) {
      setFirstLoginChoice(true);
      return;
    }
    await navigate({ to: redirect });
  }

  async function setInitialPassword(event: React.FormEvent) {
    event.preventDefault();
    if (password !== passwordConfirm) {
      toast.error("The passwords do not match");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({
      password,
      data: { temporary_password: false },
    });
    setLoading(false);
    if (error) {
      toast.error(error.message || "Could not set your password");
      return;
    }
    toast.success("Your password has been updated");
    await navigate({ to: redirect });
  }

  async function continueWithDefaultPassword() {
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ data: { temporary_password: false } });
    setLoading(false);
    if (error) {
      toast.error("You can continue, but the first-login reminder could not be cleared.");
    }
    await navigate({ to: redirect });
  }

  return (
    <section className="min-h-[calc(100vh-8rem)] bg-secondary px-4 py-16 sm:px-6">
      <div className="mx-auto max-w-md rounded-lg border bg-card p-7 shadow-lg sm:p-9">
        <div className="flex items-center gap-3">
          <img
            src={logoAsset.url}
            alt="Buruj Sports Academy"
            className="h-16 w-auto rounded bg-white px-2 py-1"
          />
          <div>
            <p className="font-display text-sm uppercase tracking-[0.2em] text-muted-foreground">
              Academy account
            </p>
            <h1 className="font-display text-2xl font-bold text-foreground">
              {passwordSetup ? "Change your password" : firstLoginChoice ? "Welcome" : "Sign in"}
            </h1>
          </div>
        </div>

        {passwordSetup ? (
          <>
            <p className="mt-5 text-muted-foreground">
              Your administrator gave you a default password. You can replace it now with a password
              only you know.
            </p>
            <form onSubmit={setInitialPassword} className="mt-7 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Confirm password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={passwordConfirm}
                  onChange={(event) => setPasswordConfirm(event.target.value)}
                />
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="w-full font-display font-bold uppercase"
              >
                <LockKeyhole />
                {loading ? "Saving…" : "Set password"}
              </Button>
            </form>
          </>
        ) : firstLoginChoice ? (
          <div className="mt-5 space-y-4">
            <p className="text-muted-foreground">
              You are signed in with the administrator-provided default password. Change it now or
              continue to your workspace.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button
                type="button"
                onClick={() => setPasswordSetup(true)}
                disabled={loading}
                className="font-display font-bold uppercase"
              >
                Change password
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void continueWithDefaultPassword()}
                disabled={loading}
              >
                {loading ? "Continuing…" : "Continue"}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-5 text-muted-foreground">
              Sign in with the email and password provided by your administrator.
            </p>
            <form onSubmit={signIn} className="mt-7 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="w-full font-display font-bold uppercase"
              >
                <LockKeyhole />
                {loading ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
