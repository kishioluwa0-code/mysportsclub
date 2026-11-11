import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { Check, ArrowLeft, ArrowRight, ClipboardCheck, Clock3, PhoneCall } from "lucide-react";
import { programmesQuery } from "@/lib/queries";
import { getMyPortal, submitApplication } from "@/lib/applications.functions";
import { DocumentUploader } from "@/components/site/DocumentUploader";
import { ParentAccountGate } from "@/components/site/ParentAccountGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/apply")({
  validateSearch: (s: Record<string, unknown>): { programme?: string } =>
    typeof s["programme"] === "string" ? { programme: s["programme"].slice(0, 120) } : {},
  head: () => ({
    meta: [
      { title: "Apply Online — Buruj Sports Academy" },
      {
        name: "description",
        content:
          "Complete the Buruj Sports Academy online application for Football & Education, Football Development or Football Camping in a few simple steps.",
      },
      { property: "og:title", content: "Apply Online — Buruj Sports Academy" },
      {
        property: "og:description",
        content: "Multi-step online application with document uploads.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Apply,
});

type Data = Record<string, string>;
const BASE_STEPS = ["Programme", "Player", "Guardian", "Health & goals", "Review"] as const;
const PLAY_STUDY_STEPS = [
  "Programme",
  "Player",
  "Academic record",
  "Guardian",
  "Health & goals",
  "Review",
] as const;
const stepSchemas = [
  z.object({ programme: z.string().min(2, "Choose a programme") }),
  z.object({
    player_name: z.string().trim().min(2, "Enter the player's full name").max(120),
    date_of_birth: z.string().min(1, "Enter date of birth"),
    gender: z.string().max(20).optional(),
    position: z.string().trim().max(60).optional(),
    current_school: z.string().trim().max(150).optional(),
    current_class: z.string().trim().max(40).optional(),
  }),
  z.object({
    guardian_name: z.string().trim().min(2, "Enter guardian's name").max(120),
    guardian_relationship: z.string().trim().max(40).optional(),
    guardian_phone: z.string().trim().min(7, "Enter a valid phone").max(30),
    guardian_email: z.string().trim().email("Invalid email").max(255).optional().or(z.literal("")),
    address: z.string().trim().max(300).optional(),
  }),
  z.object({
    medical_notes: z.string().trim().max(1000).optional(),
    motivation: z.string().trim().max(1500).optional(),
  }),
];
const academicSchema = z.object({
  academic_school: z.string().trim().min(2, "Enter the current school").max(180),
  academic_class: z.string().trim().min(1, "Enter the current class").max(80),
  academic_year: z.string().trim().min(2, "Enter the academic year").max(40),
  academic_subjects: z.string().trim().max(1000).optional(),
  academic_summary: z.string().trim().max(2000).optional(),
});
function stepsFor(programme: string) {
  return /play\s*&\s*study/i.test(programme) ? PLAY_STUDY_STEPS : BASE_STEPS;
}
const DRAFT_KEY = "buruj-apply-draft-v1";

type SubmittedApplication = { id: string; reference_number: string };
type ExistingApplication = Awaited<ReturnType<typeof getMyPortal>>["applications"][number];

/** The entire application UI is withheld until ParentAccountGate confirms an active session. */
function Apply() {
  return (
    <>
      <section className="bg-navy py-20 text-navy-foreground">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <p className="animate-rise font-display uppercase tracking-[0.3em] text-gold">
            Online application
          </p>
          <h1 className="animate-rise mt-3 text-5xl font-extrabold uppercase leading-[0.9] sm:text-6xl">
            Apply to Buruj
          </h1>
          <p className="animate-rise mt-4 max-w-xl text-lg text-navy-foreground/80">
            Five short steps. Every application is reviewed by our admissions team.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <ParentAccountGate>
          <ApplicationForm />
        </ParentAccountGate>
      </section>
    </>
  );
}

function ApplicationForm() {
  const search = Route.useSearch();
  const programmes = useQuery(programmesQuery);
  const [step, setStep] = useState(0);
  const [data, setData] = useState<Data>({ programme: search.programme ?? "", gender: "" });
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedApplication | null>(null);
  const [draftFound, setDraftFound] = useState<{ data: Data; step: number; saved: string } | null>(
    null,
  );
  const [hydrated, setHydrated] = useState(false);
  const [account, setAccount] = useState<{ id: string; email: string } | null>(null);
  const [accountReady, setAccountReady] = useState(false);
  const portal = useQuery({
    queryKey: ["application-guard-portal"],
    queryFn: () => getMyPortal(),
    enabled: accountReady && Boolean(account),
  });
  const reference = submitted?.reference_number ?? null;
  const steps = stepsFor(data["programme"] ?? "");
  const currentStep = steps[step];
  const set =
    (key: string) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setData((current) => ({ ...current, [key]: event.target.value }));

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!mounted) return;
      const user = sessionData.session?.user;
      if (user?.id && user.email) {
        setAccount({ id: user.id, email: user.email.toLowerCase() });
        setData((current) => ({ ...current, guardian_email: user.email!.toLowerCase() }));
      }
      setAccountReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (user?.id && user.email) {
        setAccount({ id: user.id, email: user.email.toLowerCase() });
        setData((current) => ({ ...current, guardian_email: user.email!.toLowerCase() }));
      } else {
        setAccount(null);
      }
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) setDraftFound(JSON.parse(raw));
    } catch {
      /* ignore invalid local drafts */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || submitted || draftFound || !account) return;
    const filled = Object.entries(data).some(
      ([key, value]) => key !== "programme" && key !== "gender" && value,
    );
    if (!filled) return;
    const timer = window.setTimeout(
      () =>
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ data, step, saved: new Date().toISOString() }),
        ),
      400,
    );
    return () => window.clearTimeout(timer);
  }, [data, step, hydrated, submitted, draftFound, account]);

  function resume() {
    if (!draftFound) return;
    setData({
      ...draftFound.data,
      ...(search.programme ? { programme: search.programme } : {}),
      guardian_email: account?.email ?? "",
    });
    setStep(
      Math.min(
        Math.max(draftFound.step, 0),
        stepsFor(draftFound.data["programme"] ?? data["programme"] ?? "").length - 1,
      ),
    );
    setDraftFound(null);
    toast.success("Saved application restored");
  }
  function discard() {
    localStorage.removeItem(DRAFT_KEY);
    setDraftFound(null);
  }
  function saveForLater() {
    if (!account) {
      toast.error("Sign in to your parent account to save this application");
      return;
    }
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ data, step, saved: new Date().toISOString() }),
    );
    toast.success("Saved on this device — come back any time to continue");
  }
  function next() {
    if (!account) {
      toast.error("Sign in to your parent account before continuing");
      return;
    }
    const result =
      currentStep === "Academic record"
        ? academicSchema.safeParse(data)
        : stepSchemas[
            ["Programme", "Player", "Guardian", "Health & goals", "Review"].indexOf(
              currentStep as (typeof BASE_STEPS)[number],
            )
          ]!.safeParse(data);
    if (!result.success) {
      toast.error(result.error.issues[0]?.message ?? "Check this step");
      return;
    }
    setStep((current) => current + 1);
  }

  async function submit() {
    if (!account) {
      toast.error("Sign in to your parent account before submitting");
      return;
    }
    if (!consent) {
      toast.error("Please confirm guardian consent");
      return;
    }
    setLoading(true);
    const nullable = (key: string) => data[key]?.trim() || null;
    try {
      const row = await submitApplication({
        data: {
          programme: data["programme"]!,
          player_name: data["player_name"]!.trim(),
          date_of_birth: nullable("date_of_birth"),
          gender: nullable("gender"),
          position: nullable("position"),
          current_school: nullable("current_school"),
          current_class: nullable("current_class"),
          guardian_name: data["guardian_name"]!.trim(),
          guardian_relationship: nullable("guardian_relationship"),
          guardian_phone: data["guardian_phone"]!.trim(),
          guardian_email: account.email,
          parent_user_id: account.id,
          address: nullable("address"),
          medical_notes: nullable("medical_notes"),
          motivation: nullable("motivation"),
          consent: true,
          application_type: /play\s*&\s*study/i.test(data["programme"] ?? "")
            ? "play_study"
            : "standard",
          desired_start_term: nullable("desired_start_term"),
          academic_notes: nullable("academic_summary"),
          academic_records:
            /play\s*&\s*study/i.test(data["programme"] ?? "") && data["academic_school"]
              ? [
                  {
                    academic_year: data["academic_year"] || "Current",
                    school_name: data["academic_school"],
                    class_level: data["academic_class"] || data["current_class"] || "",
                    subjects: nullable("academic_subjects"),
                    result_summary: nullable("academic_summary"),
                  },
                ]
              : [],
        },
      });
      localStorage.removeItem(DRAFT_KEY);
      setSubmitted(row);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not submit your application. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (!accountReady)
    return (
      <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        Verifying your parent account…
      </p>
    );
  if (!account)
    return (
      <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        Your session ended. Sign in again to continue.
      </p>
    );

  const activeApplication = portal.data?.applications.find((application) =>
    ["submitted", "under_review", "shortlisted"].includes(application.status),
  );
  if (portal.isLoading)
    return (
      <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground sm:p-6">
        Checking your existing applications…
      </p>
    );
  if (activeApplication) return <ExistingApplicationNotice application={activeApplication} />;

  if (reference)
    return (
      <div className="animate-rise min-w-0 rounded-lg border-t-4 border-gold bg-card p-4 shadow-xl sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gold text-gold-foreground">
          <Check className="h-8 w-8" />
        </div>
        <div className="text-center">
          <h2 className="mt-5 text-3xl font-extrabold uppercase text-navy sm:text-4xl">
            Application received
          </h2>
          <p className="mt-2 text-muted-foreground">
            Keep this reference number for every conversation with admissions.
          </p>
          <p className="mx-auto mt-5 w-fit rounded-md bg-navy px-5 py-3 font-mono text-xl font-bold text-navy-foreground">
            {reference}
          </p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <NextStep
            icon={ClipboardCheck}
            title="Review"
            text="Admissions checks the submitted details and documents."
          />
          <NextStep
            icon={PhoneCall}
            title="Contact"
            text={`We will contact ${data["guardian_name"]} using ${data["guardian_phone"]}.`}
          />
          <NextStep
            icon={Clock3}
            title="Decision"
            text="Shortlisted players receive trial or enrolment instructions."
          />
        </div>
        {submitted && (
          <div className="mt-8 rounded-md border p-5">
            <p className="font-display text-lg font-bold uppercase text-navy">
              Upload documents now
            </p>
            <p className="mb-3 text-sm text-muted-foreground">
              Birth certificate, passport photograph and medical report
              {/education/i.test(data["programme"] ?? "") ? ", plus the latest school report" : ""}.
              You can also upload later from the Parent portal.
            </p>
            <DocumentUploader applicationId={submitted.id} reference={submitted.reference_number} />
          </div>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild variant="outline" className="font-display font-bold uppercase">
            <Link to="/portal">Parent portal</Link>
          </Button>
          <Button asChild className="font-display font-bold uppercase">
            <Link to="/">Back to home</Link>
          </Button>
        </div>
      </div>
    );

  return (
    <>
      {draftFound && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border-l-4 border-gold bg-card p-4 shadow">
          <p className="text-sm">
            <b>You have a saved application</b>
            {draftFound.data["player_name"]
              ? ` for ${draftFound.data["player_name"]}`
              : ""} from {new Date(draftFound.saved).toLocaleString()}.
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={resume}>
              Continue where I left off
            </Button>
            <Button size="sm" variant="outline" onClick={discard}>
              Start fresh
            </Button>
          </div>
        </div>
      )}
      <div className="mb-5 rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm text-muted-foreground">
        Signed in as <b className="text-navy">{account.email}</b>. Your application will be securely
        linked to this account.
      </div>
      <ol
        className="mb-8 grid gap-2"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
      >
        {steps.map((label, index) => (
          <li key={label} className="text-center">
            <div
              className={cn(
                "h-1.5 rounded-full transition-colors",
                index <= step ? "bg-gold" : "bg-secondary",
              )}
            />
            <span
              className={cn(
                "mt-2 hidden font-display text-sm uppercase tracking-wider sm:block",
                index === step ? "text-navy" : "text-muted-foreground",
              )}
            >
              {label}
            </span>
          </li>
        ))}
      </ol>
      <div
        key={step}
        className="animate-rise min-w-0 rounded-xl border bg-card p-4 shadow-lg sm:p-8"
      >
        <p className="font-display text-sm uppercase tracking-widest text-primary">
          Step {step + 1} of {steps.length}
        </p>
        <h2 className="mb-6 mt-1 text-3xl font-extrabold uppercase text-navy">{currentStep}</h2>
        {currentStep === "Programme" && (
          <div className="grid gap-4 sm:grid-cols-2">
            {(programmes.data ?? []).map((programme) => (
              <button
                type="button"
                key={programme.name}
                onClick={() => {
                  setData((current) => ({ ...current, programme: programme.name }));
                  setStep(0);
                }}
                className={cn(
                  "rounded-lg border-2 p-5 text-left transition-all",
                  data["programme"] === programme.name
                    ? "border-gold bg-gold/10"
                    : "border-border hover:border-primary",
                )}
              >
                <span className="font-display text-2xl font-bold uppercase text-navy">
                  {programme.name}
                </span>
                <p className="mt-1 text-sm text-muted-foreground">
                  {[programme.age_range, programme.tagline].filter(Boolean).join(" · ")}
                </p>
              </button>
            ))}
          </div>
        )}
        {currentStep === "Player" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <F k="player_name" label="Player's full name *" data={data} set={set} />
            <F k="date_of_birth" label="Date of birth *" type="date" data={data} set={set} />
            <div className="space-y-1.5">
              <Label htmlFor="gender">Gender</Label>
              <select
                id="gender"
                value={data["gender"] ?? ""}
                onChange={set("gender")}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Select</option>
                <option>Male</option>
                <option>Female</option>
              </select>
            </div>
            <F k="position" label="Playing position" data={data} set={set} />
            <F k="current_school" label="Current school" data={data} set={set} />
            <F k="current_class" label="Current class (e.g. JSS 2)" data={data} set={set} />
          </div>
        )}
        {currentStep === "Academic record" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <F k="academic_school" label="School name *" data={data} set={set} />
            <F k="academic_class" label="Current class / year group *" data={data} set={set} />
            <F k="academic_year" label="Academic year *" data={data} set={set} />
            <F k="desired_start_term" label="Desired start term" data={data} set={set} />
            <div className="sm:col-span-2">
              <F k="academic_subjects" label="Main subjects" data={data} set={set} />
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="academic_summary">Latest academic performance / notes</Label>
              <Textarea
                id="academic_summary"
                value={data["academic_summary"] ?? ""}
                onChange={set("academic_summary")}
                rows={4}
              />
            </div>
          </div>
        )}
        {currentStep === "Guardian" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <F k="guardian_name" label="Parent / guardian name *" data={data} set={set} />
            <F k="guardian_relationship" label="Relationship to player" data={data} set={set} />
            <F k="guardian_phone" label="Phone / WhatsApp *" type="tel" data={data} set={set} />
            <div className="space-y-1.5">
              <Label htmlFor="guardian_email">Guardian email</Label>
              <Input id="guardian_email" type="email" value={account.email} disabled readOnly />
              <p className="text-xs text-muted-foreground">
                This must match your signed-in account.
              </p>
            </div>
            <div className="sm:col-span-2">
              <F k="address" label="Home address" data={data} set={set} />
            </div>
          </div>
        )}
        {currentStep === "Health & goals" && (
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="medical_notes">Medical conditions, allergies or injuries</Label>
              <Textarea
                id="medical_notes"
                value={data["medical_notes"] ?? ""}
                onChange={set("medical_notes")}
                rows={3}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="motivation">Why does the player want to join Buruj?</Label>
              <Textarea
                id="motivation"
                value={data["motivation"] ?? ""}
                onChange={set("motivation")}
                rows={4}
              />
            </div>
          </div>
        )}
        {currentStep === "Review" && (
          <div className="space-y-4">
            <dl className="grid gap-x-6 gap-y-3 rounded-lg bg-secondary p-5 sm:grid-cols-2">
              {[
                ["Programme", "programme"],
                ["Player", "player_name"],
                ["Date of birth", "date_of_birth"],
                ["Position", "position"],
                ["School / class", "current_school"],
                ["Guardian", "guardian_name"],
                ["Phone", "guardian_phone"],
                ["Email", "guardian_email"],
              ].map(([label, key]) => (
                <div key={key}>
                  <dt className="font-display text-xs uppercase tracking-wider text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="font-medium text-navy">
                    {key === "current_school"
                      ? [data["current_school"], data["current_class"]]
                          .filter(Boolean)
                          .join(" · ") || "—"
                      : key === "guardian_email"
                        ? account.email
                        : data[key!] || "—"}
                  </dd>
                </div>
              ))}
            </dl>
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-1 h-4 w-4 accent-primary"
              />
              I am the parent / legal guardian and consent to this application and to Buruj Sports
              Academy contacting me.
            </label>
          </div>
        )}
        <div className="mt-8 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              disabled={step === 0}
              onClick={() => setStep((current) => current - 1)}
              className="min-w-0 font-display uppercase"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            {step < steps.length - 1 ? (
              <Button onClick={next} className="min-w-0 font-display font-bold uppercase">
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                onClick={() => void submit()}
                disabled={loading}
                className="min-w-0 bg-gold font-display font-bold uppercase text-gold-foreground hover:bg-gold/90"
              >
                {loading ? "Submitting…" : "Submit"}
              </Button>
            )}
          </div>
          <Button variant="ghost" onClick={saveForLater} className="w-full font-display uppercase">
            Save & continue later
          </Button>
        </div>
      </div>
    </>
  );
}

function ExistingApplicationNotice({ application }: { application: ExistingApplication }) {
  return (
    <div className="animate-rise min-w-0 rounded-xl border border-primary/20 bg-card p-5 shadow-lg sm:p-8">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Clock3 className="h-6 w-6" />
      </div>
      <h2 className="mt-5 text-2xl font-extrabold uppercase text-navy sm:text-3xl">
        Application already in progress
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
        We found an active application for <strong>{application.player_name}</strong> under this
        email. Please use the Parent portal to continue uploading documents and follow the review
        status instead of creating a duplicate application.
      </p>
      <div className="mt-5 rounded-lg bg-secondary p-4 text-sm">
        <p className="font-semibold text-navy">Reference: {application.reference_number}</p>
        <p className="mt-1 text-muted-foreground">
          Status: {application.status.replaceAll("_", " ")}
        </p>
      </div>
      <Button asChild className="mt-6 w-full font-display font-bold uppercase sm:w-auto">
        <Link to="/portal">Open Parent portal</Link>
      </Button>
    </div>
  );
}

function NextStep({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof ClipboardCheck;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-md border bg-secondary p-4">
      <Icon className="h-5 w-5 text-primary" />
      <p className="mt-3 font-display text-lg font-bold uppercase text-navy">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

function F({
  k,
  label,
  type = "text",
  data,
  set,
}: {
  k: string;
  label: string;
  type?: string;
  data: Data;
  set: (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} type={type} value={data[k] ?? ""} onChange={set(k)} />
    </div>
  );
}
