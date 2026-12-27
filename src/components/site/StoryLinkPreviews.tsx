import { ExternalLink, Link2, Play } from "lucide-react";
import type { LightboxItem } from "@/components/site/MediaLightbox";
import { storyLinkPreviews } from "@/lib/story-link-preview";

const providerName = {
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
  x: "X",
  facebook: "Facebook",
  link: "Link preview",
} as const;

export function StoryLinkPreviews({
  html,
  onOpen,
}: {
  html: string | null | undefined;
  onOpen: (item: LightboxItem) => void;
}) {
  const previews = storyLinkPreviews(html);
  if (!previews.length) return null;

  return (
    <section className="mt-8 space-y-4" aria-label="Links in this story">
      <h2 className="border-b-2 border-gold pb-2 font-display text-xl font-bold uppercase text-navy">
        Links & embeds
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {previews.map((preview) => {
          const lightboxItem: LightboxItem = {
            id: `link-${encodeURIComponent(preview.url)}`,
            title: preview.title,
            caption: `${providerName[preview.provider]} · ${preview.host}`,
            kind: "embed",
            media_url: null,
            external_url: preview.url,
            embed_url: preview.embedUrl,
            embed_aspect: preview.provider === "tiktok" ? "portrait" : "landscape",
          };
          return (
            <article
              key={preview.url}
              className="min-w-0 overflow-hidden rounded-lg border bg-card"
            >
              <div className="flex items-start justify-between gap-3 p-3">
                <div className="flex min-w-0 items-start gap-2">
                  <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                      {providerName[preview.provider]}
                    </p>
                    <p className="mt-0.5 line-clamp-2 font-semibold text-navy">{preview.title}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{preview.host}</p>
                  </div>
                </div>
                <a
                  href={preview.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-primary"
                  aria-label={`Open original ${preview.title} in a new tab`}
                  onClick={(event) => event.stopPropagation()}
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
              <button
                type="button"
                onClick={() => onOpen(lightboxItem)}
                aria-label={`Open ${providerName[preview.provider]} preview in media viewer`}
                className="group relative block w-full overflow-hidden border-t bg-muted text-left"
              >
                {preview.embedUrl ? (
                  <div
                    className={`${preview.provider === "youtube" ? "aspect-video" : preview.provider === "tiktok" ? "mx-auto aspect-[9/16] max-h-[38rem] max-w-sm" : preview.provider === "x" ? "h-[34rem]" : "aspect-[4/5] max-h-[38rem]"}`}
                  >
                    <iframe
                      src={preview.embedUrl}
                      title={`${providerName[preview.provider]} preview: ${preview.title}`}
                      className="pointer-events-none h-full w-full border-0"
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
                      tabIndex={-1}
                    />
                  </div>
                ) : (
                  <div className="flex min-h-28 items-center gap-3 p-5">
                    <Link2 className="h-8 w-8 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-semibold text-navy">{preview.title}</p>
                      <p className="mt-1 break-all text-sm text-muted-foreground">{preview.url}</p>
                    </div>
                  </div>
                )}
                <span className="absolute inset-0 grid place-items-center bg-navy/10 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  <span className="inline-flex items-center gap-2 rounded-full bg-navy/90 px-4 py-2 text-sm font-semibold text-white shadow">
                    <Play className="h-4 w-4" /> Open in media viewer
                  </span>
                </span>
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
