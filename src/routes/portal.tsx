import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  CircleAlert,
  FileText,
  LogOut,
  LogIn,
  PartyPopper,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DocumentUploader } from "@/components/site/DocumentUploader";
import { DOCUMENT_TYPES, getMyPortal, updateMyContact } from "@/lib/applications.functions";
import { listMyNotifications, markMyNotificationRead } from "@/lib/notifications.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/portal")({
  head: () => ({
    meta: [
      { title: "Parent Portal — Buruj Sports Academy" },
      {
        name: "description",
        content:
          "Families track application progress, upload outstanding documents and update contact details.",
      },
      { property: "og:title", content: "Parent Portal — Buruj Sports Academy" },
      { property: "og:description", content: "Secure family access to Buruj admissions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Portal,
});

const STEPS = ["Submitted", "Under review", "Shortlisted / trial", "Accepted"];

function Portal() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <>
      <section className="bg-navy py-16 text-navy-foreground">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <p className="font-display uppercase tracking-[0.3em] text-gold">Families</p>
          <h1 className="mt-3 text-5xl font-extrabold uppercase leading-[0.9]">Parent portal</h1>
          <p className="mt-4 max-w-xl text-navy-foreground/80">
            Follow your child's application, upload missing documents and keep your contact details
            current.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        {!ready ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : session ? (
          <Dashboard />
        ) : (
          <SignInPrompt />
        )}
      </section>
    </>
  );
}

function SignInPrompt() {
  return (
    <div className="grid gap-4 rounded-xl border bg-card p-6 shadow-lg sm:p-8">
      <div>
        <h2 className="text-3xl font-extrabold uppercase text-navy">Sign in to continue</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Use the parent email and password created during your application. If you have not applied
          yet, create your account at the start of the application process.
        </p>
      </div>
      <Button asChild className="justify-self-start font-display font-bold uppercase">
        <a href="/auth?redirect=/portal">
          <LogIn className="h-4 w-4" /> Sign in with password
        </a>
      </Button>
    </div>
  );
}

function Dashboard() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["portal"], queryFn: () => getMyPortal() });
  async function signOut() {
    qc.removeQueries({ queryKey: ["portal"] });
    await supabase.auth.signOut();
  }
  if (q.isLoading) return <p className="text-muted-foreground">Loading your applications…</p>;
  if (q.isError || !q.data)
    return (
      <div className="text-center">
        <p className="text-muted-foreground">We couldn't load your portal.</p>
        <Button onClick={signOut} variant="outline" className="mt-4">
          Sign out
        </Button>
      </div>
    );
  const header = (
    <div className="mb-6 flex items-center justify-between">
      <p className="text-sm text-muted-foreground">
        Signed in as <b>{q.data.email}</b>
      </p>
      <Button variant="outline" size="sm" onClick={signOut}>
        <LogOut className="h-4 w-4" /> Sign out
      </Button>
    </div>
  );
  if (!q.data.approved || q.data.applications.length === 0)
    return (
      <>
        {header}
        <ApplicantNotificationPopup />
        <div className="rounded-xl border bg-card p-8 text-center">
          <CircleAlert className="mx-auto h-8 w-8 text-gold" />
          <p className="mt-3 text-muted-foreground">
            No submitted applications are linked to this account yet. Start an application with this
            same email address, then return here to track it.
          </p>
        </div>
      </>
    );
  return (
    <>
      {header}
      <ApplicantNotificationPopup />
      <div className="space-y-8">
        {q.data.applications.map((a) => (
          <AppCard
            key={a.id}
            app={a}
            refresh={() => qc.invalidateQueries({ queryKey: ["portal"] })}
          />
        ))}
      </div>
    </>
  );
}

function ApplicantNotificationPopup() {
  const qc = useQueryClient();
  const notifications = useQuery({
    queryKey: ["my-notifications"],
    queryFn: () => listMyNotifications(),
  });
  const unread = notifications.data?.find((notification) => !notification.read_at);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (unread?.id) setOpen(true);
  }, [unread?.id]);
  if (!open || !unread) return null;
  const notificationId = unread.id;
  async function close() {
    setOpen(false);
    try {
      await markMyNotificationRead({ data: { notificationId } });
      await qc.invalidateQueries({ queryKey: ["my-notifications"] });
    } catch {
      /* The notification remains available on the next portal visit if marking fails. */
    }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy/40 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="application-notification-title"
        className="w-full max-w-md rounded-2xl border border-gold/40 bg-card p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold text-gold-foreground">
              <Bell className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                Admissions update
              </p>
              <h2
                id="application-notification-title"
                className="mt-1 text-xl font-extrabold text-navy"
              >
                {unread.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void close()}
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
            aria-label="Close notification"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{unread.body}</p>
        <Button
          onClick={() => void close()}
          className="mt-5 w-full font-display font-bold uppercase"
        >
          Continue to Parent portal
        </Button>
      </div>
    </div>
  );
}

type App = Awaited<ReturnType<typeof getMyPortal>>["applications"][number];

function AppCard({ app, refresh }: { app: App; refresh: () => void }) {
  const [phone, setPhone] = useState(app.guardian_phone ?? "");
  const [address, setAddress] = useState(app.address ?? "");
  const [saving, setSaving] = useState(false);
  const [portalStep, setPortalStep] = useState(0);
  const declined = app.status === "declined";
  async function save() {
    setSaving(true);
    try {
      await updateMyContact({ data: { applicationId: app.id, guardian_phone: phone, address } });
      toast.success("Contact details updated");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update");
    } finally {
      setSaving(false);
    }
  }
  return (
    <article className="min-w-0 overflow-hidden rounded-xl border bg-card p-4 shadow-lg sm:p-8">
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
        <h2 className="min-w-0 break-words text-2xl font-extrabold uppercase text-navy sm:text-3xl">
          {app.player_name}
        </h2>
        <span className="max-w-full break-all font-mono text-xs sm:text-sm">
          {app.reference_number}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {app.programme} · submitted {new Date(app.created_at).toLocaleDateString()}
      </p>
      {app.child && (
        <div className="mt-4 rounded-lg border border-primary/15 bg-primary/5 p-4 text-sm">
          <p className="font-display font-bold uppercase text-primary">Child record linked</p>
          <p className="mt-1 text-muted-foreground">
            {app.child.full_name} · {app.child.current_school || "School not recorded"} ·{" "}
            {app.child.current_class || "Class not recorded"}
          </p>
          {app.child.academic_records.length > 0 && (
            <div className="mt-3 space-y-2 border-t border-primary/10 pt-3">
              <p className="font-semibold text-navy">Academic records</p>
              {app.child.academic_records.map((record) => (
                <div key={record.id} className="rounded-md bg-background/70 p-3">
                  <p className="font-medium text-navy">
                    {record.academic_year} · {record.class_level}
                  </p>
                  <p className="text-muted-foreground">
                    {record.school_name}
                    {record.subjects ? ` · ${record.subjects}` : ""}
                  </p>
                  {record.result_summary && (
                    <p className="mt-1 text-muted-foreground">{record.result_summary}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {declined ? (
        <p className="mt-6 rounded-md bg-destructive/10 p-4 text-sm">
          This application was not successful this time. Admissions can explain next options — reply
          to their message or contact us.
        </p>
      ) : (
        <ol className="mt-6 grid grid-cols-4 gap-1 sm:gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="text-center">
              <div
                className={cn(
                  "mx-auto grid h-9 w-9 place-items-center rounded-full border-2 text-sm font-bold",
                  i <= app.step
                    ? "border-gold bg-gold text-gold-foreground"
                    : "border-border text-muted-foreground",
                )}
              >
                {i < app.step ? <Check className="h-4 w-4" /> : i + 1}
              </div>
              <p
                className={cn(
                  "mt-2 break-words text-[10px] font-semibold uppercase leading-tight sm:text-xs",
                  i === app.step ? "text-navy" : "text-muted-foreground",
                )}
              >
                {s}
              </p>
            </li>
          ))}
        </ol>
      )}

      <nav className="mt-8 grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Parent portal steps">
        {["Application status", "Documents", "Contact & review"].map((label, index) => (
          <button
            key={label}
            type="button"
            onClick={() => setPortalStep(index)}
            className={cn(
              "rounded-lg border px-3 py-3 text-left text-sm font-semibold transition",
              portalStep === index
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:border-primary/50",
            )}
          >
            <span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-background/80 text-xs text-foreground">
              {index + 1}
            </span>
            {label}
          </button>
        ))}
      </nav>

      {portalStep === 0 && (
        <div className="mt-6 rounded-xl border border-primary/20 bg-primary/5 p-5 sm:p-6">
          <h3 className="flex items-center gap-2 font-display text-xl font-bold uppercase text-primary">
            <PartyPopper className="h-5 w-5" /> Application overview
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Your application is currently <strong>{app.status.replaceAll("_", " ")}</strong>. Use
            the steps above to review your progress, upload documents, and confirm your contact
            details.
          </p>
          {app.outstanding.length === 0 ? (
            <p className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-700">
              <Check className="h-4 w-4" /> Congratulations — all required documents have been
              received.
            </p>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              You have {app.outstanding.length} outstanding requirement
              {app.outstanding.length === 1 ? "" : "s"}. Continue to Documents to complete them.
            </p>
          )}
        </div>
      )}

      <div className={cn("mt-8 grid gap-6 md:grid-cols-2", portalStep === 0 && "hidden")}>
        <div className={cn("md:col-span-2", portalStep !== 1 && "hidden")}>
          <h3 className="font-display text-lg font-bold uppercase text-primary">
            Outstanding requirements
          </h3>
          {app.outstanding.length === 0 ? (
            <p className="mt-2 flex items-center gap-2 text-sm">
              <Check className="h-4 w-4 text-primary" /> Everything we need has been received.
            </p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {app.outstanding.map((o) => (
                <li key={o} className="flex gap-2">
                  <CircleAlert className="h-4 w-4 shrink-0 text-gold" />
                  {o}
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-5 font-display text-lg font-bold uppercase text-primary">
            Uploaded documents
          </h3>
          {app.documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">None yet.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {app.documents.map((d) => (
                <li key={d.id} className="flex min-w-0 gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-primary" />
                  <span className="min-w-0 break-words">
                    {DOCUMENT_TYPES[d.document_type as keyof typeof DOCUMENT_TYPES] ??
                      d.document_type}{" "}
                    · <span className="break-all text-muted-foreground">{d.original_filename}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4">
            <DocumentUploader
              applicationId={app.id}
              reference={app.reference_number}
              onUploaded={refresh}
            />
          </div>
        </div>
        <div className={cn("space-y-3 md:col-span-2", portalStep !== 2 && "hidden")}>
          <h3 className="font-display text-lg font-bold uppercase text-primary">Contact details</h3>
          <div className="space-y-1.5">
            <Label>Phone / WhatsApp</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
          </div>
          <div className="space-y-1.5">
            <Label>Home address</Label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} />
          </div>
          <p className="text-xs text-muted-foreground">
            To change the guardian email, contact admissions.
          </p>
          <Button onClick={save} disabled={saving} className="font-display font-bold uppercase">
            {saving ? "Saving…" : "Save details"}
          </Button>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-between gap-3 border-t pt-5">
        <Button
          variant="outline"
          disabled={portalStep === 0}
          onClick={() => setPortalStep((step) => Math.max(0, step - 1))}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        {portalStep < 2 ? (
          <Button onClick={() => setPortalStep((step) => Math.min(2, step + 1))}>
            Next step <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save and finish"} <Check className="h-4 w-4" />
          </Button>
        )}
      </div>
    </article>
  );
}
