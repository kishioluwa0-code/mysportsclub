import { useEffect, useState } from "react";
import { Pencil, Plus, Save, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteGalleryMedia,
  requestCmsUpload,
  saveCategory,
  saveGalleryHeroSettings,
  saveGalleryMedia,
  setGalleryHeroMedia,
  type GalleryHeroSettings,
  type GalleryMedia,
} from "@/lib/content.functions";

type Category = { name: string };
type Draft = {
  id?: string;
  title: string;
  caption: string;
  category: string;
  kind: "image" | "video" | "youtube";
  storage_path: string | null;
  external_url: string | null;
  mime_type: string | null;
  sort: number;
  is_active: boolean;
  is_hero: boolean;
  preview?: string | null;
};

const blank = (category = "Academy"): Draft => ({
  title: "",
  caption: "",
  category,
  kind: "image",
  storage_path: null,
  external_url: null,
  mime_type: null,
  sort: 0,
  is_active: true,
  is_hero: false,
  preview: null,
});

export function MediaLibrary({
  items,
  categories,
  heroSettings,
  onRefresh,
}: {
  items: GalleryMedia[];
  categories: Category[];
  heroSettings: GalleryHeroSettings | undefined;
  onRefresh: () => void;
}) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [newCategory, setNewCategory] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Academy");
  const [heroCopy, setHeroCopy] = useState<GalleryHeroSettings>({
    eyebrow: "Media",
    title: "Matchday & Campus Gallery",
    body: "Staff managed local images and videos, plus approved YouTube highlights. Select any item to open the lightbox.",
    cta: "Explore Gallery",
  });
  const [heroBusy, setHeroBusy] = useState(false);
  useEffect(() => {
    if (heroSettings) setHeroCopy(heroSettings);
  }, [heroSettings]);

  const categoriesWithFallback = [
    ...new Map(
      [{ name: "Academy" }, ...categories].map((category) => [
        category.name.toLowerCase(),
        category,
      ]),
    ).values(),
  ];

  function edit(item: GalleryMedia) {
    setSelectedCategory(item.category);
    setDrafts([
      {
        id: item.id,
        title: item.title,
        caption: item.caption ?? "",
        category: item.category,
        kind: item.kind,
        storage_path: item.storage_path,
        external_url: item.external_url,
        mime_type: item.mime_type,
        sort: item.sort,
        is_active: item.is_active,
        is_hero: item.is_hero,
        preview: item.media_url,
      },
    ]);
  }

  async function uploadFiles(files: FileList | File[]) {
    const selected = Array.from(files);
    if (!selected.length || busy) return;

    const valid = selected.filter((file) => {
      const isImage = file.type.startsWith("image/");
      const isVideo = file.type.startsWith("video/");
      const limit = isVideo ? 100 * 1024 * 1024 : 20 * 1024 * 1024;
      if (!isImage && !isVideo) {
        toast.error(`${file.name}: only image and video files are supported`);
        return false;
      }
      if (file.size > limit) {
        toast.error(`${file.name}: ${isVideo ? "Videos" : "Images"} must be under ${isVideo ? "100" : "20"} MB`);
        return false;
      }
      return true;
    });
    if (!valid.length) return;

    setBusy(true);
    setUploadingCount(valid.length);
    const category = selectedCategory;
    let savedCount = 0;
    const failures: string[] = [];
    try {
      for (const [index, file] of valid.entries()) {
        try {
          const upload = await requestCmsUpload({
            data: {
              filename: file.name,
              mimeType: file.type,
              size: file.size,
              purpose: "social",
            },
          });
          const { error } = await supabase.storage
            .from(upload.bucket)
            .uploadToSignedUrl(upload.path, upload.token, file, { contentType: file.type });
          if (error) throw error;

          const title =
            file.name
              .replace(/\\.[^.]+$/, "")
              .replace(/[-_]+/g, " ")
              .trim() || "Untitled media";
          await saveGalleryMedia({
            data: {
              title,
              caption: null,
              category,
              kind: file.type.startsWith("video/") ? "video" : "image",
              storage_path: upload.path,
              external_url: null,
              mime_type: file.type,
              sort: items.length + index,
              is_active: true,
              is_hero: false,
            },
          });
          savedCount += 1;
        } catch (error) {
          failures.push(
            `${file.name}: ${error instanceof Error ? error.message : "upload failed"}`,
          );
        } finally {
          setUploadingCount((count) => Math.max(0, count - 1));
        }
      }

      if (savedCount > 0) {
        onRefresh();
        toast.success(
          `${savedCount} media item${savedCount === 1 ? "" : "s"} uploaded and published in ${category}`,
        );
      }
      if (failures.length) {
        toast.error(
          `${failures.length} file${failures.length === 1 ? "" : "s"} could not be added. ${failures.slice(0, 2).join("; ")}`,
        );
      }
    } finally {
      setUploadingCount(0);
      setBusy(false);
    }
  }

  async function createCategory() {
    const name = newCategory.trim();
    if (!name || categoryBusy) return;
    setCategoryBusy(true);
    try {
      await saveCategory({ data: { name, description: null } });
      setNewCategory("");
      setSelectedCategory(name);
      setDrafts((current) => current.map((draft) => ({ ...draft, category: name })));
      onRefresh();
      toast.success("Category created and selected");
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes("already exists")) {
        setNewCategory("");
        setSelectedCategory(name);
        setDrafts((current) => current.map((draft) => ({ ...draft, category: name })));
        toast.info("That category already exists; it is selected for these media items");
        return;
      }
      toast.error(error instanceof Error ? error.message : "Could not create category");
    } finally {
      setCategoryBusy(false);
    }
  }

  async function saveAll() {
    if (!drafts.length) return;
    setBusy(true);
    try {
      for (const draft of drafts) {
        await saveGalleryMedia({
          data: {
            id: draft.id,
            title: draft.title.trim().length >= 2 ? draft.title.trim() : "Untitled media",
            caption: draft.caption || null,
            category: draft.category,
            kind: draft.kind,
            storage_path: draft.storage_path,
            external_url: draft.external_url || null,
            mime_type: draft.mime_type,
            sort: Number(draft.sort),
            is_active: draft.is_active,
            is_hero: draft.is_hero,
          },
        });
      }
      toast.success(`${drafts.length} media item${drafts.length === 1 ? "" : "s"} saved`);
      setDrafts([]);
      onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save media");
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: GalleryMedia) {
    if (!confirm(`Delete ${item.title}?`)) return;
    try {
      await deleteGalleryMedia({ data: { id: item.id } });
      toast.success("Media deleted");
      onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete media");
    }
  }

  function updateDraft(index: number, patch: Partial<Draft>) {
    setDrafts((current) =>
      current.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)),
    );
  }

  async function saveHeroCopy() {
    setHeroBusy(true);
    try {
      await saveGalleryHeroSettings({ data: heroCopy });
      toast.success("Media hero banner text saved");
      onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save Media hero text");
    } finally {
      setHeroBusy(false);
    }
  }

  async function chooseHero(id: string | null) {
    setHeroBusy(true);
    try {
      await setGalleryHeroMedia({ data: { id } });
      toast.success(id ? "Media hero image selected" : "Media hero image cleared");
      onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update Media hero image");
    } finally {
      setHeroBusy(false);
    }
  }

  async function uploadHero(file: File) {
    setHeroBusy(true);
    try {
      const upload = await requestCmsUpload({
        data: { filename: file.name, mimeType: file.type, size: file.size, purpose: "social" },
      });
      const { error } = await supabase.storage
        .from(upload.bucket)
        .uploadToSignedUrl(upload.path, upload.token, file, { contentType: file.type });
      if (error) throw error;
      const saved = await saveGalleryMedia({
        data: {
          title: "Media hero banner",
          caption: "Featured Media page banner",
          category: "Media Hero",
          kind: "image",
          storage_path: upload.path,
          external_url: null,
          mime_type: file.type,
          sort: 0,
          is_active: true,
          is_hero: false,
        },
      });
      if (!saved.id) throw new Error("The uploaded hero image could not be saved");
      await setGalleryHeroMedia({ data: { id: saved.id } });
      toast.success("New Media hero image uploaded and selected");
      onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload Media hero image");
    } finally {
      setHeroBusy(false);
    }
  }

  return (
    <section className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Media library</h2>
          <p className="text-sm text-muted-foreground">
            Upload multiple images or videos directly into a gallery category. Each file is saved
            as its own published card; you can edit its title or caption afterwards.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild disabled={busy}>
            <label className="cursor-pointer">
              <Upload /> {busy ? `Uploading ${uploadingCount}…` : "Upload images / videos"}
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                disabled={busy}
                className="hidden"
                onChange={(event) => {
                  const files = event.currentTarget.files;
                  event.currentTarget.value = "";
                  if (files) void uploadFiles(files);
                }}
              />
            </label>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => setDrafts((current) => (current.length ? current : [blank(selectedCategory)]))}
          >
            <Plus /> Add YouTube item
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border-2 border-primary/20 bg-primary/5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Media page hero banner
            </p>
            <h3 className="mt-1 text-xl font-bold">Control the banner text and image here</h3>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              This editor controls the large banner at the top of the public Media page. The
              selected image is kept separate from the gallery cards.
            </p>
          </div>
          <Button type="button" disabled={heroBusy} onClick={() => void saveHeroCopy()}>
            <Save /> Save hero text
          </Button>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(260px,0.9fr)]">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Eyebrow">
              <Input
                value={heroCopy.eyebrow}
                onChange={(e) => setHeroCopy((x) => ({ ...x, eyebrow: e.target.value }))}
              />
            </Field>
            <Field label="CTA label">
              <Input
                value={heroCopy.cta}
                onChange={(e) => setHeroCopy((x) => ({ ...x, cta: e.target.value }))}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Heading">
                <Input
                  value={heroCopy.title}
                  onChange={(e) => setHeroCopy((x) => ({ ...x, title: e.target.value }))}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Description">
                <Textarea
                  rows={3}
                  value={heroCopy.body}
                  onChange={(e) => setHeroCopy((x) => ({ ...x, body: e.target.value }))}
                />
              </Field>
            </div>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <Label>Hero image</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  Choose an existing image or upload a new one.
                </p>
              </div>
              <Button asChild size="sm" variant="outline" disabled={heroBusy}>
                <label className="cursor-pointer">
                  <Upload /> Upload image
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.currentTarget.files?.[0];
                      e.currentTarget.value = "";
                      if (file) void uploadHero(file);
                    }}
                  />
                </label>
              </Button>
            </div>
            <select
              className="mt-3 h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={items.find((item) => item.is_hero)?.id ?? ""}
              onChange={(e) => void chooseHero(e.target.value || null)}
              disabled={heroBusy}
            >
              <option value="">Use default academy image</option>
              {items
                .filter((item) => item.kind === "image" && item.media_url)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} · {item.category}
                  </option>
                ))}
            </select>
            {items.find((item) => item.is_hero && item.media_url)?.media_url && (
              <img
                src={items.find((item) => item.is_hero)?.media_url ?? ""}
                alt="Current Media hero preview"
                className="mt-3 aspect-[1.8] w-full rounded-lg object-cover"
              />
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <div>
            <h3 className="font-semibold">Gallery categories</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Choose the default category for your next upload, or create a category at any time.
            </p>
          </div>
          <Field label="Default category for new items">
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={selectedCategory}
              onChange={(event) => {
                setSelectedCategory(event.target.value);
                setDrafts((current) =>
                  current.map((draft) => ({ ...draft, category: event.target.value })),
                );
              }}
            >
              {categoriesWithFallback.map((category) => (
                <option key={category.name} value={category.name}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-end gap-2">
            <Field label="Create a category">
              <Input
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
                placeholder="e.g. Tournaments"
              />
            </Field>
            <Button
              type="button"
              variant="secondary"
              disabled={categoryBusy || newCategory.trim().length < 2}
              onClick={() => void createCategory()}
            >
              <Plus /> {categoryBusy ? "Creating…" : "Create"}
            </Button>
          </div>
        </div>
      </div>

      {drafts.length > 0 && (
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold">
                {drafts.some((draft) => draft.id) ? "Edit gallery item" : "Add YouTube item"}
              </h3>
              <p className="text-xs text-muted-foreground">
                {drafts.some((draft) => draft.id)
                  ? "Update the selected gallery card and save your changes."
                  : "Add a YouTube highlight. Local files can be uploaded directly using the Upload images / videos button above."}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setDrafts([])}>
              <X /> Clear selection
            </Button>
          </div>
          <div className="mb-4 rounded-lg border bg-muted/20 p-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[220px] flex-1">
                <Label>Category for new items</Label>
                <select
                  className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm"
                  value={drafts[0]?.category ?? selectedCategory}
                  onChange={(event) => {
                    setSelectedCategory(event.target.value);
                    setDrafts((current) =>
                      current.map((draft) => ({ ...draft, category: event.target.value })),
                    );
                  }}
                >
                  {categoriesWithFallback.map((category) => (
                    <option key={category.name} value={category.name}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          <div className="space-y-4">
            {drafts.map((draft, index) => (
              <div
                key={`${draft.storage_path ?? "youtube"}-${index}`}
                className="grid gap-4 rounded-lg border p-3 lg:grid-cols-[150px_minmax(0,1fr)]"
              >
                <div className="aspect-video overflow-hidden rounded-md bg-navy">
                  {draft.kind === "image" && draft.preview && (
                    <img
                      src={draft.preview}
                      alt="Selected preview"
                      className="h-full w-full object-contain"
                    />
                  )}
                  {draft.kind === "video" && draft.preview && (
                    <video src={draft.preview} controls className="h-full w-full object-contain" />
                  )}
                  {draft.kind === "youtube" && (
                    <div className="grid h-full place-items-center px-2 text-center text-xs text-gold">
                      YouTube URL below
                    </div>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Title">
                    <Input
                      value={draft.title}
                      onChange={(event) => updateDraft(index, { title: event.target.value })}
                    />
                  </Field>
                  <Field label="Category">
                    <select
                      className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                      value={draft.category}
                      onChange={(event) => updateDraft(index, { category: event.target.value })}
                    >
                      {categoriesWithFallback.map((category) => (
                        <option key={category.name} value={category.name}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Media type">
                    <select
                      className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                      value={draft.kind}
                      onChange={(event) =>
                        updateDraft(index, {
                          kind: event.target.value as Draft["kind"],
                          storage_path:
                            event.target.value === "youtube" ? null : draft.storage_path,
                          external_url:
                            event.target.value === "youtube" ? draft.external_url : null,
                          is_hero: event.target.value === "youtube" ? false : draft.is_hero,
                        })
                      }
                    >
                      <option value="image">Local image</option>
                      <option value="video">Local video</option>
                      <option value="youtube">YouTube video</option>
                    </select>
                  </Field>
                  <Field label="Sort order">
                    <Input
                      type="number"
                      value={draft.sort}
                      onChange={(event) => updateDraft(index, { sort: Number(event.target.value) })}
                    />
                  </Field>
                  {draft.kind === "youtube" ? (
                    <div className="sm:col-span-2">
                      <Field label="YouTube URL">
                        <Input
                          value={draft.external_url ?? ""}
                          onChange={(event) =>
                            updateDraft(index, { external_url: event.target.value })
                          }
                          placeholder="https://www.youtube.com/watch?v=…"
                        />
                      </Field>
                    </div>
                  ) : null}
                  <div className="sm:col-span-2">
                    <Field label="Caption">
                      <Textarea
                        rows={2}
                        value={draft.caption}
                        onChange={(event) => updateDraft(index, { caption: event.target.value })}
                      />
                    </Field>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={draft.is_active}
                      onChange={(event) => updateDraft(index, { is_active: event.target.checked })}
                    />{" "}
                    Published in gallery
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      disabled={draft.kind === "youtube"}
                      checked={draft.is_hero}
                      onChange={(event) => updateDraft(index, { is_hero: event.target.checked })}
                    />{" "}
                    Use as separate Media hero
                  </label>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => void saveAll()}>
              <Save /> Save {drafts.length} item{drafts.length === 1 ? "" : "s"}
            </Button>
            <Button variant="outline" onClick={() => setDrafts([])}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <div key={item.id} className="overflow-hidden rounded-xl border bg-card">
            <div className="aspect-video bg-navy">
              {item.kind === "image" && item.media_url && (
                <img
                  src={item.media_url}
                  alt={item.title}
                  className="h-full w-full object-contain"
                />
              )}
              {item.kind === "video" && item.media_url && (
                <video src={item.media_url} controls className="h-full w-full object-contain" />
              )}
              {item.kind === "youtube" && (
                <div className="grid h-full place-items-center text-gold">YouTube video</div>
              )}
            </div>
            <div className="p-3">
              <p className="font-semibold">{item.title}</p>
              <p className="text-xs text-muted-foreground">
                {item.category} · {item.kind} · {item.is_hero ? "Media hero · " : ""}
                {item.is_active ? "Published" : "Hidden"}
              </p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => edit(item)}>
                  <Pencil /> Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void remove(item)}>
                  <Trash2 />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {!items.length && !drafts.length && (
        <div className="rounded-xl border border-dashed p-8 text-sm text-muted-foreground">
          No managed media yet. Add local images, local videos, or YouTube entries.
        </div>
      )}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
