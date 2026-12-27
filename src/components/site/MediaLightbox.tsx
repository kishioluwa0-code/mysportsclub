import { useEffect } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Play } from "lucide-react";
import type { GalleryMedia } from "@/lib/content.functions";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export type LightboxItem = Omit<
  Pick<GalleryMedia, "id" | "title" | "caption" | "kind" | "media_url" | "external_url">,
  "kind"
> & {
  kind: GalleryMedia["kind"] | "embed";
  media_url: string | null;
  thumbnail_url?: string | null;
  embed_url?: string | null;
  embed_aspect?: "portrait" | "landscape";
};

function youtubeEmbed(url: string | null | undefined) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const id = parsed.hostname.includes("youtu.be")
      ? parsed.pathname.slice(1)
      : parsed.searchParams.get("v") || parsed.pathname.split("/").pop();
    return id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1` : null;
  } catch {
    return null;
  }
}

export function MediaLightbox({
  item,
  onClose,
  onPrevious,
  onNext,
}: {
  item: LightboxItem | null;
  onClose: () => void;
  onPrevious?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
}) {
  useEffect(() => {
    if (!item) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") onPrevious?.();
      if (event.key === "ArrowRight") onNext?.();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [item, onPrevious, onNext]);
  const embed = item?.kind === "youtube" ? youtubeEmbed(item.external_url || item.media_url) : null;
  return (
    <Dialog
      open={Boolean(item)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-2 overflow-hidden border-0 bg-black/95 p-2 text-white sm:max-h-[95vh] sm:w-[calc(100vw-2rem)] sm:max-w-6xl sm:gap-4 sm:p-4 sm:rounded-xl">
        <DialogTitle className="sr-only">{item?.title ?? "Media viewer"}</DialogTitle>
        <DialogDescription className="sr-only">
          Use the previous and next controls to browse media. Escape closes this viewer.
        </DialogDescription>
        {item && (
          <>
            {onPrevious && (
              <button
                className="absolute left-1 top-1/2 z-10 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 sm:left-3 sm:p-3"
                onClick={onPrevious}
                aria-label="Previous media"
              >
                <ChevronLeft />
              </button>
            )}
            {onNext && (
              <button
                className="absolute right-1 top-1/2 z-10 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 sm:right-3 sm:p-3"
                onClick={onNext}
                aria-label="Next media"
              >
                <ChevronRight />
              </button>
            )}
            <div className="max-h-[calc(100dvh-4rem)] min-w-0 max-w-full overflow-auto px-1 pb-1 sm:max-h-[85vh] sm:px-0 sm:pb-0">
              {item.kind === "image" && item.media_url && (
                <img
                  src={item.media_url}
                  alt={item.title}
                  className="mx-auto max-h-[calc(78dvh-3rem)] max-w-full rounded-lg object-contain sm:max-h-[75vh]"
                />
              )}
              {item.kind === "video" && item.media_url && (
                <video
                  src={item.media_url}
                  controls
                  autoPlay
                  playsInline
                  className="mx-auto max-h-[calc(78dvh-3rem)] max-w-full rounded-lg object-contain sm:max-h-[75vh]"
                />
              )}
              {item.kind === "youtube" && embed && (
                <iframe
                  src={embed}
                  title={item.title}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  className="aspect-video w-full max-w-[min(85vw,1000px)] rounded-lg sm:w-[min(85vw,1000px)]"
                />
              )}
              {item.kind === "embed" && item.embed_url && (
                <iframe
                  src={item.embed_url}
                  title={item.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
                  className={`mx-auto rounded-lg ${item.embed_aspect === "portrait" ? "aspect-[9/16] max-h-[calc(78dvh-3rem)] w-[min(85vw,28rem)]" : item.external_url?.includes("twitter.com") || item.external_url?.includes("x.com") ? "h-[min(78dvh,42rem)] w-[min(85vw,38rem)]" : "aspect-video w-full max-w-[min(85vw,1000px)] sm:w-[min(85vw,1000px)]"}`}
                />
              )}
              {item.kind === "embed" && !item.embed_url && (
                <div className="mx-auto grid min-h-48 max-w-2xl place-items-center rounded-lg bg-white/10 p-6 text-center">
                  <p>This site does not provide an embeddable preview for this link.</p>
                </div>
              )}
              <div className="mt-4 text-center">
                <h2 className="break-words px-7 font-display text-base font-bold uppercase sm:px-0 sm:text-xl">
                  {item.title}
                </h2>
                {item.caption && (
                  <p className="mt-1 break-words px-7 text-xs text-white/70 sm:px-0 sm:text-sm">
                    {item.caption}
                  </p>
                )}
                {item.external_url && (
                  <a
                    href={item.external_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-2 rounded-md bg-white/10 px-3 py-2 text-sm text-white hover:bg-white/20"
                  >
                    Open original link <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function MediaThumb({
  item,
  onClick,
  showOverlay = true,
  fit = "cover",
}: {
  item: LightboxItem;
  onClick: () => void;
  showOverlay?: boolean;
  fit?: "contain" | "cover";
}) {
  const embed = item.kind === "youtube" ? youtubeEmbed(item.external_url || item.media_url) : null;
  const fitClass = fit === "contain" ? "object-contain" : "object-cover";
  const hoverClass =
    fit === "cover" ? "transition-transform duration-700 group-hover:scale-105" : "";
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative block h-full w-full overflow-hidden rounded-xl text-left"
      aria-label={`Open ${item.title}`}
    >
      {item.kind === "image" && item.media_url && (
        <img
          src={item.media_url}
          alt={item.title}
          loading="lazy"
          className={`h-full w-full ${fitClass} ${hoverClass}`}
        />
      )}
      {item.kind === "video" && item.media_url && (
        <video
          src={item.media_url}
          muted
          preload="metadata"
          className={`h-full w-full ${fitClass} ${hoverClass}`}
        />
      )}
      {item.kind === "video" && (
        <span className="pointer-events-none absolute inset-0 grid place-items-center">
          <Play className="h-11 w-11 rounded-full bg-black/60 p-3 text-white" />
        </span>
      )}
      {item.kind === "youtube" && embed && (
        <div className="relative h-full w-full bg-navy">
          {item.thumbnail_url && (
            <img
              src={item.thumbnail_url}
              alt=""
              className="h-full w-full object-cover opacity-80"
            />
          )}
          <div className="absolute inset-0 grid place-items-center">
            <Play className="h-14 w-14 rounded-full bg-gold p-4 text-gold-foreground" />
          </div>
        </div>
      )}
      {showOverlay && (
        <>
          <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/10 to-transparent" />
          <div className="absolute bottom-0 p-5 text-white">
            <p className="font-display text-lg font-bold uppercase">{item.title}</p>
            {item.caption && (
              <p className="mt-1 line-clamp-2 text-sm text-white/80">{item.caption}</p>
            )}
          </div>
        </>
      )}
    </button>
  );
}
