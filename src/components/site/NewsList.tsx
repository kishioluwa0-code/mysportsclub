import { Link } from "@tanstack/react-router";
import { Reveal } from "./Reveal";
import type { NewsItem } from "@/lib/content.functions";
import { fmtNewsDate } from "@/lib/news-date";

export function NewsCover({
  src,
  title,
  className = "",
  fit = "cover",
  position = "center",
}: {
  src: string | null;
  title: string;
  className?: string;
  fit?: "contain" | "cover";
  position?: string;
}) {
  return src ? (
    <img
      src={src}
      alt={title}
      loading="lazy"
      className={`h-full w-full bg-muted ${className}`}
      style={{ objectFit: fit, objectPosition: position }}
    />
  ) : (
    <div
      className={`grid h-full w-full place-items-center bg-navy font-display text-3xl font-extrabold uppercase text-gold/40 ${className}`}
    >
      BSA
    </div>
  );
}

export function NewsList({ news }: { news: NewsItem[] }) {
  if (!news.length) return <p className="text-muted-foreground">News updates are coming soon.</p>;
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {news.map((n, i) => (
        <Reveal key={n.id} delay={i * 100}>
          <Link
            to="/news/$slug"
            params={{ slug: n.slug }}
            className="group block h-full overflow-hidden rounded-xl border bg-card"
          >
            <div className="aspect-video overflow-hidden bg-muted">
              <NewsCover
                src={n.cover_url}
                title={n.title}
                fit="cover"
                position={n.cover_position}
                className="transition-transform duration-500 group-hover:scale-105"
              />
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                {n.category} ·{" "}
                <span className="text-muted-foreground">{fmtNewsDate(n.published_at)}</span>
              </p>
              <h3 className="mt-2 text-xl font-bold uppercase leading-tight text-navy group-hover:text-primary sm:text-2xl">
                {n.title}
              </h3>
              {n.excerpt && <p className="mt-2 line-clamp-2 text-muted-foreground">{n.excerpt}</p>}
            </div>
          </Link>
        </Reveal>
      ))}
    </div>
  );
}
