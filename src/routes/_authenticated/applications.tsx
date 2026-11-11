import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  Search,
  Save,
  SlidersHorizontal,
  ClipboardCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApplicationInsights } from "@/components/staff/StaffPanels";
import { getApplication, listApplications, updateApplication } from "@/lib/staff.functions";
import { listIntake, updateIntakeStatus } from "@/lib/intake.functions";
import { safeAdminErrorMessage } from "@/lib/admin-ui-errors";

export const Route = createFileRoute("/_authenticated/applications")({
  component: ApplicationsPage,
});

const statuses = ["submitted", "under_review", "shortlisted", "accepted", "declined"] as const;
const trialStatuses = ["new", "contacted", "scheduled", "completed", "declined"] as const;
type Application = Awaited<ReturnType<typeof listApplications>>[number];
type ApplicationDetail = Awaited<ReturnType<typeof getApplication>>;
type TrialRegistration = Awaited<ReturnType<typeof listIntake>>["trials"][number];

type FormState = {
  application_type: "standard" | "play_study";
  desired_start_term: string | null;
  academic_notes: string;
  academic_records: Array<{
    id?: string;
    academic_year: string;
    school_name: string;
    class_level: string;
    subjects: string | null;
    result_summary: string | null;
  }>;
  programme: string;
  player_name: string;
  date_of_birth: string | null;
  gender: string | null;
  position: string | null;
  current_school: string | null;
  current_class: string | null;
  guardian_name: string;
  guardian_relationship: string | null;
  guardian_phone: string;
  guardian_email: string | null;
  address: string | null;
  medical_notes: string | null;
  motivation: string | null;
  status: (typeof statuses)[number];
  reviewer_id: string | null;
  admin_notes: string;
};

function toForm(app: ApplicationDetail): FormState {
  return {
    application_type: app.application_type === "play_study" ? "play_study" : "standard",
    desired_start_term: app.desired_start_term,
    academic_notes: app.academic_notes ?? "",
    academic_records: app.child?.academic_records ?? [],
    programme: app.programme,
    player_name: app.player_name,
    date_of_birth: app.date_of_birth,
    gender: app.gender,
    position: app.position,
    current_school: app.current_school,
    current_class: app.current_class,
    guardian_name: app.guardian_name,
    guardian_relationship: app.guardian_relationship,
    guardian_phone: app.guardian_phone,
    guardian_email: app.guardian_email,
    address: app.address,
    medical_notes: app.medical_notes,
    motivation: app.motivation,
    status: statuses.includes(app.status as (typeof statuses)[number])
      ? (app.status as (typeof statuses)[number])
      : "submitted",
    reviewer_id: app.reviewer_id,
    admin_notes: app.admin_notes ?? "",
  };
}

function ApplicationsPage() {
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [admissionFilter, setAdmissionFilter] = useState<"all" | "play_study" | "standard">("all");
  const applications = useQuery({
    queryKey: ["admin-applications"],
    queryFn: () => listApplications(),
  });
  const intake = useQuery({ queryKey: ["public-intake"], queryFn: () => listIntake() });
  const selected = useQuery({
    queryKey: ["admin-application", selectedId],
    queryFn: () => getApplication({ data: { applicationId: selectedId! } }),
    enabled: Boolean(selectedId),
  });
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (applications.data ?? []).filter((app) => {
      const matchesStatus = statusFilter === "all" || app.status === statusFilter;
      const matchesAdmission =
        admissionFilter === "all" || app.application_type === admissionFilter;
      const haystack = [
        app.player_name,
        app.guardian_name,
        app.guardian_email,
        app.reference_number,
        app.programme,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return matchesStatus && matchesAdmission && (!needle || haystack.includes(needle));
    });
  }, [applications.data, search, statusFilter, admissionFilter]);

  async function afterSave() {
    await qc.invalidateQueries({ queryKey: ["admin-applications"] });
    await qc.invalidateQueries({ queryKey: ["admin-application", selectedId] });
    await qc.invalidateQueries({ queryKey: ["staff-dashboard"] });
  }
  async function setTrialStatus(id: string, status: string) {
    try {
      await updateIntakeStatus({ data: { type: "trial", id, status } });
      await qc.invalidateQueries({ queryKey: ["public-intake"] });
      toast.success("Trial application status updated");
    } catch (error) {
      toast.error(safeAdminErrorMessage(error, "Could not update trial application status."));
    }
  }

  const trials = (intake.data?.trials ?? []) as TrialRegistration[];
  const filteredTrials = trials.filter((trial) => {
    const needle = search.trim().toLowerCase();
    const matchesStatus = statusFilter === "all" || trial.status === statusFilter;
    const haystack = [
      trial.player_name,
      trial.guardian_name,
      trial.guardian_email,
      trial.guardian_phone,
      trial.programme,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return matchesStatus && (!needle || haystack.includes(needle));
  });

  return (
    <main className="min-h-[calc(100vh-5rem)] bg-slate-50 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary">
              Admissions workspace
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Applications
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Manage full applications and trial registrations from one queue.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />{" "}
            {(applications.data?.length ?? 0) + trials.length} total submissions
          </div>
        </header>

        <div className="mb-6 grid gap-2 sm:grid-cols-[1fr_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search applicants, guardian, email or phone"
              className="pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">All statuses</option>
            {[...new Set([...statuses, ...trialStatuses])].map((status) => (
              <option key={status} value={status}>
                {status.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="mb-6 flex flex-wrap gap-2">
          {(
            [
              ["all", "All admissions"],
              ["play_study", "Play & Study admissions"],
              ["standard", "Other applications"],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={admissionFilter === value ? "default" : "outline"}
              onClick={() => setAdmissionFilter(value)}
            >
              {label}
            </Button>
          ))}
        </div>

        <section className="mb-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-primary" />
              <h2 className="text-lg font-semibold text-slate-950">
                Trial applications{" "}
                <Badge variant="secondary" className="ml-2">
                  {filteredTrials.length}
                </Badge>
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Trial registrations are listed here alongside full applications and can be progressed
              by admissions staff.
            </p>
          </div>
          {intake.isLoading ? (
            <p className="p-5 text-sm text-slate-500">Loading trial applications…</p>
          ) : intake.isError ? (
            <p className="p-5 text-sm text-red-600">
              {safeAdminErrorMessage(intake.error, "Trial applications are unavailable.")}
            </p>
          ) : filteredTrials.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No trial applications match this view.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="border-b px-4 py-3 font-medium">Player / guardian</th>
                    <th className="border-b px-4 py-3 font-medium">Programme</th>
                    <th className="border-b px-4 py-3 font-medium">Contact</th>
                    <th className="border-b px-4 py-3 font-medium">Submitted</th>
                    <th className="border-b px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTrials.map((trial) => (
                    <tr key={trial.id} className="align-top">
                      <td className="border-b px-4 py-3">
                        <p className="font-semibold text-slate-950">{trial.player_name}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          Guardian: {trial.guardian_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {trial.position || "Position not specified"}
                        </p>
                      </td>
                      <td className="border-b px-4 py-3">{trial.programme || "—"}</td>
                      <td className="border-b px-4 py-3">
                        <p>{trial.guardian_email || "—"}</p>
                        <p className="text-xs text-slate-500">{trial.guardian_phone}</p>
                      </td>
                      <td className="border-b px-4 py-3">
                        {new Date(trial.created_at).toLocaleDateString()}
                      </td>
                      <td className="border-b px-4 py-3">
                        <select
                          value={trial.status ?? "new"}
                          onChange={(event) => void setTrialStatus(trial.id, event.target.value)}
                          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                          aria-label={`Update trial application status for ${trial.player_name}`}
                        >
                          {trialStatuses.map((status) => (
                            <option key={status} value={status}>
                              {status.replace("_", " ")}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)]">
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-950">Full application queue</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Select an application to view and edit its complete record.
                  </p>
                </div>
                <SlidersHorizontal className="h-4 w-4 text-slate-400" />
              </div>
            </div>
            <div className="max-h-[68vh] overflow-y-auto">
              {applications.isLoading && (
                <p className="p-6 text-sm text-slate-500">Loading applications…</p>
              )}
              {applications.isError && (
                <p className="p-6 text-sm text-red-600">
                  {safeAdminErrorMessage(applications.error, "Applications are unavailable.")}
                </p>
              )}
              {!applications.isLoading && rows.length === 0 && (
                <p className="p-8 text-center text-sm text-slate-500">
                  No full applications match this view.
                </p>
              )}
              <div className="divide-y divide-slate-100">
                {rows.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setSelectedId(app.id)}
                    className={`w-full px-4 py-4 text-left transition hover:bg-slate-50 sm:px-5 ${selectedId === app.id ? "bg-primary/5 ring-inset ring-2 ring-primary/20" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-950">{app.player_name}</p>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {app.guardian_name} · {app.programme}
                        </p>
                      </div>
                      <Status status={app.status} />
                    </div>
                    <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-slate-400">
                      <span>{app.reference_number}</span>
                      <span>{new Date(app.created_at).toLocaleDateString()}</span>
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </section>
          <section className="min-w-0">
            {!selectedId ? (
              <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm">
                <div>
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                    <Search className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-lg font-semibold text-slate-950">
                    Choose a full application
                  </h2>
                  <p className="mt-2 max-w-sm text-sm text-slate-500">
                    Select a full application to edit its record. Trial registrations can be managed
                    in the table above.
                  </p>
                </div>
              </div>
            ) : selected.isLoading ? (
              <div className="rounded-2xl border bg-white p-8 text-sm text-slate-500">
                Loading application…
              </div>
            ) : selected.isError || !selected.data ? (
              <div className="rounded-2xl border bg-white p-8 text-sm text-red-600">
                {safeAdminErrorMessage(selected.error, "Application could not be loaded.")}
              </div>
            ) : (
              <ApplicationEditor
                key={selected.data.id}
                app={selected.data}
                onSaved={afterSave}
                onBack={() => setSelectedId(null)}
              />
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function ApplicationEditor({
  app,
  onSaved,
  onBack,
}: {
  app: ApplicationDetail;
  onSaved: () => Promise<void>;
  onBack: () => void;
}) {
  const [form, setForm] = useState<FormState>(() => toForm(app));
  const [saving, setSaving] = useState(false);
  const set =
    (key: keyof FormState) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((current) => ({ ...current, [key]: event.target.value }));
  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await updateApplication({
        data: {
          applicationId: app.id,
          ...form,
          desired_start_term: form.desired_start_term || null,
          academic_notes: form.academic_notes,
          date_of_birth: form.date_of_birth || null,
          gender: form.gender || null,
          position: form.position || null,
          current_school: form.current_school || null,
          current_class: form.current_class || null,
          guardian_relationship: form.guardian_relationship || null,
          guardian_email: form.guardian_email || null,
          address: form.address || null,
          medical_notes: form.medical_notes || null,
          motivation: form.motivation || null,
          reviewer_id: form.reviewer_id || null,
        },
      });
      await onSaved();
      toast.success("Application saved");
    } catch (error) {
      toast.error(safeAdminErrorMessage(error, "Could not save application"));
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> All applications
        </Button>
        <span className="font-mono text-xs text-slate-500">{app.reference_number}</span>
      </div>
      <form onSubmit={save} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 p-5 sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Application record
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-950">{app.player_name}</h2>
            <p className="mt-1 text-sm text-slate-500">
              Submitted {new Date(app.created_at).toLocaleString()}
            </p>
          </div>
          <div className="flex gap-2">
            <select
              value={form.status}
              onChange={set("status")}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status.replace("_", " ")}
                </option>
              ))}
            </select>
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
        <div className="grid gap-6 p-5 sm:p-6">
          <fieldset>
            <legend className="text-sm font-semibold text-slate-950">Player details</legend>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Full name" value={form.player_name} onChange={set("player_name")} />
              <Field label="Programme" value={form.programme} onChange={set("programme")} />
              <Field
                label="Date of birth"
                type="date"
                value={form.date_of_birth ?? ""}
                onChange={set("date_of_birth")}
              />
              <Field label="Gender" value={form.gender ?? ""} onChange={set("gender")} />
              <Field label="Position" value={form.position ?? ""} onChange={set("position")} />
              <Field
                label="Current school"
                value={form.current_school ?? ""}
                onChange={set("current_school")}
              />
              <Field
                label="Current class"
                value={form.current_class ?? ""}
                onChange={set("current_class")}
              />
            </div>
          </fieldset>
          {form.application_type === "play_study" && (
            <fieldset className="border-t border-slate-100 pt-5">
              <legend className="text-sm font-semibold text-slate-950">
                Play & Study academic admission
              </legend>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <Field
                  label="Desired start term"
                  value={form.desired_start_term ?? ""}
                  onChange={set("desired_start_term")}
                />
                <TextField
                  label="Academic notes"
                  value={form.academic_notes}
                  onChange={set("academic_notes")}
                />
                {form.academic_records.map((record, index) => (
                  <div
                    key={record.id ?? `${record.academic_year}-${index}`}
                    className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:col-span-2 sm:grid-cols-2"
                  >
                    <Field
                      label="Academic year"
                      value={record.academic_year}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          academic_records: current.academic_records.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, academic_year: event.target.value }
                              : item,
                          ),
                        }))
                      }
                    />
                    <Field
                      label="School"
                      value={record.school_name}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          academic_records: current.academic_records.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, school_name: event.target.value }
                              : item,
                          ),
                        }))
                      }
                    />
                    <Field
                      label="Class"
                      value={record.class_level}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          academic_records: current.academic_records.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, class_level: event.target.value }
                              : item,
                          ),
                        }))
                      }
                    />
                    <Field
                      label="Subjects"
                      value={record.subjects ?? ""}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          academic_records: current.academic_records.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, subjects: event.target.value } : item,
                          ),
                        }))
                      }
                    />
                    <TextField
                      label="Results / summary"
                      value={record.result_summary ?? ""}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          academic_records: current.academic_records.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, result_summary: event.target.value }
                              : item,
                          ),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset className="border-t border-slate-100 pt-5">
            <legend className="text-sm font-semibold text-slate-950">Guardian details</legend>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field
                label="Guardian name"
                value={form.guardian_name}
                onChange={set("guardian_name")}
              />
              <Field
                label="Relationship"
                value={form.guardian_relationship ?? ""}
                onChange={set("guardian_relationship")}
              />
              <Field
                label="Phone / WhatsApp"
                value={form.guardian_phone}
                onChange={set("guardian_phone")}
              />
              <Field
                label="Email"
                type="email"
                value={form.guardian_email ?? ""}
                onChange={set("guardian_email")}
              />
              <Field
                label="Reviewer ID"
                value={form.reviewer_id ?? ""}
                onChange={set("reviewer_id")}
              />
              <div className="sm:col-span-2">
                <Field label="Address" value={form.address ?? ""} onChange={set("address")} />
              </div>
            </div>
          </fieldset>
          <fieldset className="border-t border-slate-100 pt-5">
            <legend className="text-sm font-semibold text-slate-950">Notes and motivation</legend>
            <div className="mt-3 grid gap-4">
              <TextField
                label="Medical notes"
                value={form.medical_notes ?? ""}
                onChange={set("medical_notes")}
              />
              <TextField
                label="Motivation"
                value={form.motivation ?? ""}
                onChange={set("motivation")}
              />
              <TextField
                label="Admin notes"
                value={form.admin_notes}
                onChange={set("admin_notes")}
              />
            </div>
          </fieldset>
        </div>
      </form>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <ApplicationInsights
          applicationId={app.id}
          saved={app.ai_assessment}
          savedAt={app.ai_assessed_at}
        />
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  type?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input type={type} value={value} onChange={onChange} />
    </div>
  );
}
function TextField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Textarea value={value} onChange={onChange} rows={3} />
    </div>
  );
}
function Status({ status }: { status: string | null }) {
  const value = status ?? "submitted";
  return (
    <Badge
      variant={
        value === "accepted" ? "default" : value === "declined" ? "destructive" : "secondary"
      }
    >
      {value.replace("_", " ")}
    </Badge>
  );
}
