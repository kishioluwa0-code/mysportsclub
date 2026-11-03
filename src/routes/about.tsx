import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, GraduationCap, ShieldCheck, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/Reveal";
import { getAboutSections, type AboutSection } from "@/lib/about.functions";
import campus from "@/assets/hero-campus.jpg";
import training from "@/assets/hero-training.jpg";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About Buruj Sports Academy — Our Story Since 2013" },
      {
        name: "description",
        content:
          "The story, people, values and complete development environment of Buruj Sports Academy.",
      },
      { property: "og:title", content: "About Buruj Sports Academy" },
    ],
  }),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["about-sections"],
      queryFn: () => getAboutSections(),
    }),
  errorComponent: () => (
    <p className="p-10 text-center">We couldn&apos;t load About Us. Please refresh.</p>
  ),
  component: About,
});

function fallbackImage(section: AboutSection) {
  return section.section_key === "hero"
    ? campus
    : section.section_key === "story"
      ? training
      : null;
}

function About() {
  const { data } = useSuspenseQuery({
    queryKey: ["about-sections"],
    queryFn: () => getAboutSections(),
  });

  return (
    <div className="bg-white text-[#0b2142]">
      {data.map((section) => (
        <AboutSectionView key={section.id} section={section} />
      ))}
    </div>
  );
}

function AboutSectionView({ section }: { section: AboutSection }) {
  const image = section.image_url || fallbackImage(section);
  const isHero = section.layout === "hero";
  const isCta = section.layout === "cta";
  const isSplit = section.layout === "split";
  const inner = (
    <div
      className="prose prose-lg max-w-none prose-headings:font-display prose-headings:uppercase prose-headings:text-inherit prose-p:text-inherit prose-strong:text-inherit prose-li:text-inherit"
      dangerouslySetInnerHTML={{ __html: section.body_html }}
    />
  );

  if (isHero) {
    return (
      <section className="relative isolate min-h-[430px] overflow-hidden bg-[#061a36] text-white sm:min-h-[500px]">
        {image && (
          <img
            src={image}
            alt={section.image_alt || "Buruj Sports Academy campus"}
            className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#03152e]/95 via-[#061a36]/75 to-[#061a36]/10" />
        <div className="absolute inset-y-0 right-[-8%] -z-10 w-[22%] skew-x-[-24deg] bg-gold/75" />
        <div className="mx-auto flex min-h-[430px] max-w-7xl items-center px-4 py-16 sm:min-h-[500px] sm:px-6 lg:py-20">
          <div className="max-w-3xl">
            <p
              className="mb-5 flex items-center gap-3 font-display text-sm font-bold uppercase tracking-[0.22em]"
              style={{ color: section.accent_color || "#ffc629" }}
            >
              <span className="h-1 w-8 bg-gold" />
              {section.eyebrow || "About the academy"}
            </p>
            <h1 className="max-w-3xl font-display text-5xl font-black uppercase italic leading-[0.92] tracking-tight text-white sm:text-6xl lg:text-7xl">
              {section.title}
            </h1>
            <div className="mt-6 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
              {inner}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                asChild
                className="bg-gold font-display font-bold uppercase text-[#081d3b] hover:bg-gold/90"
              >
                <a href="#about-story">
                  Discover our story <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                className="border-white/60 bg-white/5 font-display font-bold uppercase text-white hover:bg-white/15 hover:text-white"
              >
                <Link to="/programmes">Explore programmes</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (isCta) {
    return (
      <section className="relative overflow-hidden bg-gold px-4 py-8 text-[#081d3b] sm:px-6 sm:py-10">
        <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.22),transparent_45%,rgba(196,133,0,0.16))]" />
        <div className="relative mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 text-center md:flex-row md:text-left">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.28em]">
              {section.eyebrow || "Your next chapter"}
            </p>
            <h2 className="mt-1 font-display text-3xl font-black uppercase leading-tight sm:text-4xl">
              {section.title}
            </h2>
            {section.body_html && <div className="mt-2 max-w-2xl text-sm">{inner}</div>}
          </div>
          <Button
            asChild
            className="shrink-0 rounded-full bg-[#071d3b] px-6 font-display font-bold uppercase text-white hover:bg-[#102c54]"
          >
            <Link to="/programmes">
              View programmes <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    );
  }

  if (isSplit) {
    return (
      <section
        id={section.section_key === "story" ? "about-story" : undefined}
        className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-16 lg:grid-cols-2 lg:gap-16"
        style={{ backgroundColor: section.bg_color || undefined, color: section.text_color || undefined }}
      >
        <div>
          <p
            className="mb-3 flex items-center gap-3 font-display text-xs font-bold uppercase tracking-[0.2em]"
            style={{ color: section.accent_color || "#e4ad00" }}
          >
            <span className="h-1 w-8 bg-gold" />
            {section.eyebrow || "Our story"}
          </p>
          <h2 className="font-display text-4xl font-black uppercase leading-[1.02] tracking-tight text-[#0b2142] sm:text-5xl">
            {section.title}
          </h2>
          <div className="mt-5 text-[15px] leading-relaxed text-slate-700">{inner}</div>
        </div>
        {image && (
          <Reveal>
            <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-slate-100 shadow-[0_20px_50px_rgba(7,29,59,0.16)]">
              <img
                src={image}
                alt={section.image_alt || section.title}
                className="h-full w-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061a36]/90 to-transparent px-5 pb-5 pt-14 text-white">
                <p className="font-display text-sm font-bold uppercase tracking-wide">Buruj Sports Academy</p>
                <p className="text-sm italic text-white/80">Developing future champions</p>
              </div>
              <div className="absolute left-0 top-0 h-20 w-20 border-l-[10px] border-t-[10px] border-gold/80" />
              <div className="absolute bottom-0 right-0 h-20 w-20 border-b-[10px] border-r-[10px] border-gold/80" />
            </div>
          </Reveal>
        )}
      </section>
    );
  }

  const featureIcons = [Trophy, GraduationCap, ShieldCheck];
  return (
    <section
      className="px-4 py-12 sm:px-6 sm:py-14"
      style={{
        backgroundColor: section.bg_color || "#eaf3ff",
        color: section.text_color || "#0b2142",
      }}
    >
      <div className="mx-auto max-w-7xl">
        <p
          className="mb-2 flex items-center gap-3 font-display text-xs font-bold uppercase tracking-[0.2em]"
          style={{ color: section.accent_color || "#e4ad00" }}
        >
          <span className="h-1 w-8 bg-gold" />
          {section.eyebrow}
        </p>
        <h2 className="font-display text-3xl font-black uppercase leading-tight sm:text-4xl">
          {section.title}
        </h2>
        <div className="mt-3 max-w-3xl text-sm leading-relaxed opacity-85">{inner}</div>
        {image && (
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <Reveal>
              <img
                src={image}
                alt={section.image_alt || section.title}
                className="h-full min-h-64 w-full rounded-2xl object-cover shadow-lg"
                loading="lazy"
              />
            </Reveal>
            <div className="grid gap-4 sm:grid-cols-3 md:grid-cols-1 lg:grid-cols-3">
              {featureIcons.map((Icon, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 rounded-2xl border border-white/80 bg-white/80 p-4 shadow-sm"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#071d3b] text-gold">
                    <Icon className="h-6 w-6" />
                  </span>
                  <span className="font-display text-sm font-bold uppercase text-[#0b2142]">
                    {index === 0 ? "Elite coaching" : index === 1 ? "Academic excellence" : "24/7 welfare"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
