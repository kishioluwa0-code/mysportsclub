import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { NewsList } from "@/components/site/NewsList";
import { MediaLightbox, MediaThumb, type LightboxItem } from "@/components/site/MediaLightbox";
import { galleryHeroQuery, galleryMediaQuery, newsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import training from "@/assets/hero-training.jpg";
import study from "@/assets/hero-study.jpg";
import trials from "@/assets/hero-trials.jpg";
import campus from "@/assets/hero-campus.jpg";
import internationalAssignments from "@/assets/international-assignments.jpeg";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "Media & Matchday — Buruj Sports Academy" },
      {
        name: "description",
        content:
          "Photos, local video highlights and YouTube media from Buruj Sports Academy in Ikorodu, Lagos.",
      },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(newsQuery),
      context.queryClient.ensureQueryData(galleryMediaQuery),
      context.queryClient.ensureQueryData(galleryHeroQuery),
    ]),
  errorComponent: () => (
    <p className="p-10 text-center">We couldn&apos;t load media. Please refresh.</p>
  ),
  component: Gallery,
});

const FALLBACK: (LightboxItem & { category?: string })[] = [
  {
    id: "legacy-training",
    media_url: training,
    external_url: null,
    kind: "image",
    title: "Sunset conditioning session",
    caption: "Training",
  },
  {
    id: "legacy-trials",
    media_url: trials,
    external_url: null,
    kind: "image",
    title: "Showcase highlights",
    caption: "Matchday",
  },
  {
    id: "legacy-study",
    media_url: study,
    external_url: null,
    kind: "image",
    title: "Play & Study boarders",
    caption: "Campus",
  },
  {
    id: "legacy-campus",
    media_url: campus,
    external_url: null,
    kind: "image",
    title: "The Ikorodu campus",
    caption: "Campus",
  },
  {
    id: "legacy-international-assignments",
    media_url: internationalAssignments,
    external_url: null,
    kind: "image",
    title: "International Assignments",
    caption: "Buruj players at the FIFA U-15 World Cup & Festival.",
    category: "Tournaments",
  },
];

function Gallery() {
  const { data: news } = useSuspenseQuery(newsQuery);
  const { data: managed } = useSuspenseQuery(galleryMediaQuery);
  const { data: heroCopy } = useSuspenseQuery(galleryHeroQuery);
  const [cat, setCat] = useState("All");
  const [active, setActive] = useState<LightboxItem | null>(null);
  const [visibleCount, setVisibleCount] = useState(12);
  const [showTop, setShowTop] = useState(false);

  const managedGallery = managed.filter((item) => !item.is_hero);
  const hasInternationalAssignments = managedGallery.some(
    (item) => item.title.toLowerCase() === "international assignments",
  );
  const galleryItems = hasInternationalAssignments
    ? managedGallery.map((item) =>
        item.title.toLowerCase() === "international assignments"
          ? { ...item, media_url: internationalAssignments }
          : item,
      )
    : managedGallery.length
      ? [...managedGallery, FALLBACK[FALLBACK.length - 1]!]
      : FALLBACK;
  const media = (galleryItems.length ? galleryItems : FALLBACK) as LightboxItem[];
  const cats = useMemo(
    () => [
      "All",
      ...new Set(media.map((item) => (item as (typeof managed)[number]).category || "Academy")),
    ],
    [media],
  );
  const shown = media.filter(
    (item) => cat === "All" || ((item as (typeof managed)[number]).category || "Academy") === cat,
  );
  const visible = shown.slice(0, visibleCount);
  useEffect(() => {
    setVisibleCount(12);
  }, [cat]);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 520);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const open = (item: LightboxItem) => setActive(item);
  const move = (direction: number) => {
    if (!active) return;
    const index = shown.findIndex((item) => item.id === active.id);
    setActive(shown[(index + direction + shown.length) % shown.length] || null);
  };

  const managedHero = managed.find(
    (item) => item.is_hero && item.kind === "image" && item.media_url,
  );
  const heroImage = managedHero?.media_url || training;

  return (
    <>
      <section className="bg-[#061b39] text-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
          <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#03162d] shadow-[0_30px_80px_rgba(5,18,38,0.45)]">
            <div
              className="absolute inset-0 bg-cover bg-center opacity-90"
              style={{ backgroundImage: `url(${heroImage})` }}
            />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(12,35,66,0.1),rgba(2,9,20,0.75)_58%,rgba(2,8,18,0.92))]" />
            <div className="absolute right-[-12%] top-0 h-full w-[58%] -rotate-[12deg] bg-[linear-gradient(90deg,rgba(253,212,74,0.08),rgba(253,212,74,0.9)_35%,rgba(253,212,74,0.8)_100%)]" />

            <div className="relative grid min-h-[440px] gap-8 px-6 py-8 md:grid-cols-[1.05fr_0.95fr] md:px-10 md:py-10">
              <div className="flex max-w-xl flex-col justify-center">
                <div className="mb-4 inline-flex w-fit items-center gap-3 text-[10px] font-bold uppercase tracking-[0.3em] text-gold">
                  <span className="h-px w-8 bg-gold" />
                  {heroCopy.eyebrow}
                </div>

                <h1 className="font-display text-5xl font-black uppercase leading-[0.95] tracking-[-0.04em] text-white sm:text-6xl lg:text-[5rem]">
                  {heroCopy.title}
                </h1>

                <p className="mt-6 max-w-md text-lg text-white/80">{heroCopy.body}</p>

                <a
                  href="#gallery-grid"
                  className="mt-8 inline-flex w-fit items-center justify-center rounded-lg border border-gold bg-gold px-5 py-3 font-display text-base font-black uppercase tracking-wide text-[#071b39] transition hover:brightness-95"
                >
                  {heroCopy.cta}
                  <span aria-hidden="true" className="ml-2 text-lg">
                    →
                  </span>
                </a>
              </div>

              <div className="relative hidden items-end justify-end md:flex">
                <div className="relative h-[360px] w-full max-w-[560px] overflow-hidden rounded-[26px] border border-white/20 bg-transparent shadow-2xl">
                  <img
                    src={heroImage}
                    alt="Featured academy media"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#f4f6fb] py-12 text-[#0c1d38] sm:py-16">
        <div id="gallery-grid" className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 sm:gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.28em] text-[#0b2148]">
                <span className="h-px w-8 bg-[#0b2148]" />
                Media
              </div>
              <h2 className="font-display text-4xl font-black uppercase tracking-[-0.04em] text-[#0b2148] sm:text-5xl">
                Our Media Gallery
              </h2>
              <p className="mt-2 text-base text-slate-600">
                Moments that inspire. Action that builds champions.
              </p>
            </div>

            <div className="flex w-full flex-wrap gap-2 rounded-2xl border border-slate-300 bg-white/80 p-3 shadow-sm sm:w-auto sm:rounded-full sm:p-2">
              {cats.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCat(c)}
                  className={cn(
                    "rounded-full px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] transition",
                    cat === c
                      ? "bg-[#0b2148] text-white shadow-sm"
                      : "bg-transparent text-slate-700 hover:bg-slate-100",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 min-[400px]:grid-cols-2 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
            {visible.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                  <MediaThumb item={item} onClick={() => open(item)} showOverlay={false} />
                </div>
                <div className="px-4 py-4 sm:px-5 sm:py-5">
                  <h3 className="line-clamp-2 font-display text-lg font-bold uppercase leading-tight text-[#0b2148] sm:text-xl">
                    {item.title}
                  </h3>
                  {item.caption && (
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">
                      {item.caption}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
          {shown.length > visible.length && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + 12)}
                className="rounded-lg bg-[#0b2148] px-6 py-3 font-display text-sm font-bold uppercase tracking-[0.12em] text-white shadow-sm transition hover:bg-[#0d2e66]"
              >
                Load more media
              </button>
            </div>
          )}

          {!shown.length && (
            <p className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
              No media has been published yet.
            </p>
          )}
        </div>
      </section>

      <section className="bg-[#dfeefa] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <div className="mb-3 inline-flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.28em] text-[#0b2148]">
                <span className="h-px w-8 bg-[#0b2148]" />
                Latest updates
              </div>
              <h2 className="font-display text-4xl font-black uppercase tracking-[-0.04em] text-[#0b2148] sm:text-5xl">
                Recent News
              </h2>
              <p className="mt-2 text-base text-slate-600">
                Stay informed with the latest news and updates from Buruj Sports Academy.
              </p>
            </div>

            <a
              href="/news"
              className="hidden items-center gap-2 font-display text-lg font-bold uppercase tracking-[0.12em] text-[#0b2148] transition hover:text-[#0d2e66] md:inline-flex"
            >
              View All News
              <span aria-hidden="true">→</span>
            </a>
          </div>

          <NewsList news={news} />
        </div>
      </section>

      <MediaLightbox
        item={active}
        onClose={() => setActive(null)}
        onPrevious={shown.length > 1 ? () => move(-1) : undefined}
        onNext={shown.length > 1 ? () => move(1) : undefined}
      />
      {showTop && (
        <button
          type="button"
          aria-label="Scroll to top"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-5 right-5 z-40 grid h-11 w-11 place-items-center rounded-full bg-[#0b2148] text-white shadow-lg transition hover:bg-[#0d2e66]"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </>
  );
}
