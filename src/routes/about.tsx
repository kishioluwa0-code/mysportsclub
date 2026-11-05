import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  GraduationCap,
  Globe2,
  House,
  ShieldCheck,
  Trophy,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/Reveal";
import { getAboutSections, type AboutSection } from "@/lib/about.functions";
import campus from "@/assets/hero-campus.jpg";
import study from "@/assets/hero-study.jpg";
import training from "@/assets/hero-training.jpg";
import students from "@/assets/buruj-students.jpeg";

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

const NAVY = "#071d3b";

function fallbackImage(section: AboutSection) {
  switch (section.section_key) {
    case "hero":
    case "life":
      return campus;
    case "story":
      return students;
    case "philosophy":
      return training;
    default:
      return null;
  }
}

function About() {
  const { data } = useSuspenseQuery({
    queryKey: ["about-sections"],
    queryFn: () => getAboutSections(),
  });

  return (
    <main className="about-page bg-white text-[#0b2142]">
      {data.map((section) => (
        <Reveal key={section.id}>
          <AboutSectionView section={section} />
        </Reveal>
      ))}
    </main>
  );
}

function Eyebrow({ children, light = false }: { children: string | null; light?: boolean }) {
  return (
    <p
      className={`mb-2 flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.16em] ${light ? "text-gold" : "text-[#0b2142]"}`}
    >
      <span className="h-[3px] w-8 bg-gold" />
      {children}
    </p>
  );
}

function AboutSectionView({ section }: { section: AboutSection }) {
  const image = section.image_url || fallbackImage(section);
  const heroImages = [image, ...(section.gallery ?? []).map((item) => item.image_url)].filter(
    Boolean,
  ) as string[];
  const [heroIndex, setHeroIndex] = useState(0);
  useEffect(() => {
    if (
      section.hero_media_kind !== "slider" ||
      heroImages.length < 2 ||
      section.hero_autoplay === false
    )
      return;
    const timer = window.setInterval(
      () => setHeroIndex((current) => (current + 1) % heroImages.length),
      6500,
    );
    return () => window.clearInterval(timer);
  }, [section.hero_media_kind, section.hero_autoplay, heroImages.length]);
  const content = (
    <div
      className="prose prose-sm max-w-none prose-headings:font-display prose-headings:text-inherit prose-p:text-inherit prose-strong:text-inherit prose-li:text-inherit"
      dangerouslySetInnerHTML={{ __html: section.body_html }}
    />
  );

  if (section.section_key === "hero" || section.layout === "hero") {
    return (
      <section className="relative isolate flex min-h-[360px] scroll-mt-20 items-center overflow-hidden bg-[#061a36] text-white sm:min-h-[390px] lg:min-h-[420px]">
        {section.hero_media_kind === "video" && section.hero_video_url ? (
          <video
            key={section.hero_video_url}
            src={section.hero_video_url}
            autoPlay={section.hero_autoplay}
            muted
            loop
            playsInline
            className="about-hero-image absolute inset-0 -z-20 h-full w-full object-cover object-center"
            aria-label={section.image_alt || "Buruj Sports Academy campus"}
          />
        ) : section.hero_media_kind !== "none" && heroImages.length ? (
          heroImages.map((src, index) => (
            <img
              key={`${src}-${index}`}
              src={src}
              alt={section.image_alt || "Buruj Sports Academy campus"}
              className={`about-hero-image absolute inset-0 -z-20 h-full w-full object-cover object-center transition-opacity duration-1000 ${index === heroIndex ? "opacity-100" : "opacity-0"}`}
            />
          ))
        ) : null}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#03152e]/90 via-[#061a36]/60 to-[#061a36]/5" />
        <div className="absolute inset-y-0 right-[-6%] -z-10 w-[19%] skew-x-[-24deg] bg-[#f7bd19]/75" />
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:py-14">
          <div className="max-w-[620px]">
            <Eyebrow light>{section.eyebrow || "About the academy"}</Eyebrow>
            <h1 className="font-display text-5xl font-black uppercase italic leading-[0.88] tracking-tight text-white sm:text-6xl lg:text-[4.5rem]">
              {section.title}
            </h1>
            <div className="prose prose-sm mt-4 max-w-[550px] text-white/90 prose-p:my-1 prose-p:leading-relaxed prose-p:text-white/90 sm:text-base">
              {content}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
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
                className="border-white/70 bg-transparent font-display font-bold uppercase text-white hover:bg-white/15 hover:text-white"
              >
                <Link to="/programmes">Explore programmes</Link>
              </Button>
            </div>
            <SectionGallery section={section} dark />
          </div>
        </div>
      </section>
    );
  }

  if (section.section_key === "story" || section.layout === "split") {
    return (
      <section
        id="about-story"
        className="mx-auto grid max-w-7xl scroll-mt-20 items-center gap-7 px-4 py-8 sm:px-6 sm:py-9 lg:grid-cols-2 lg:gap-14"
      >
        <div>
          <Eyebrow>{section.eyebrow || "Our story"}</Eyebrow>
          <h2 className="font-display text-4xl font-black leading-none tracking-tight text-[#0b2142] sm:text-5xl">
            {section.title}
          </h2>
          <div className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#253c5e]">
            <p>
              Buruj Sports Academy was established in 2013 in Ikorodu, Lagos, with a vision to
              develop disciplined athletes and scholars through football and education. Over the
              years, we have grown into a premier football academy, nurturing young talents and
              preparing them for greater opportunities on and off the pitch.
            </p>
          </div>
          <ol className="mt-4 space-y-2 border-l-2 border-gold pl-5 text-sm">
            <li className="relative">
              <span className="absolute -left-[1.58rem] top-1 h-3 w-3 rounded-full bg-gold ring-4 ring-white" />
              <strong className="block text-[#0b2142]">2013</strong>
              <span>Founded in Ikorodu</span>
            </li>
            <li className="relative">
              <span className="absolute -left-[1.58rem] top-1 h-3 w-3 rounded-full bg-gold ring-4 ring-white" />
              <strong className="block text-[#0b2142]">Growth</strong>
              <span>Residential boarding and Play &amp; Study introduced</span>
            </li>
            <li className="relative">
              <span className="absolute -left-[1.58rem] top-1 h-3 w-3 rounded-full bg-gold ring-4 ring-white" />
              <strong className="block text-[#0b2142]">Today</strong>
              <span>International trials and national team pathways</span>
            </li>
          </ol>
        </div>
        {image && (
          <figure className="relative mx-auto aspect-[1.55] w-full max-w-[620px] overflow-hidden rounded-2xl shadow-[0_16px_40px_rgba(7,29,59,0.17)]">
            <img
              src={image}
              alt={section.image_alt || "Buruj Sports Academy student"}
              className="h-full w-full object-cover object-center"
              loading="lazy"
            />
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061a36]/90 to-transparent px-5 pb-4 pt-12 text-white">
              <strong className="block font-display text-sm uppercase">Buruj Sports Academy</strong>
              <span className="text-xs italic text-white/85">Developing future champions</span>
            </figcaption>
            <span className="absolute left-0 top-0 h-14 w-14 border-l-8 border-t-8 border-gold/80" />
            <span className="absolute bottom-0 right-0 h-14 w-14 border-b-8 border-r-8 border-gold/80" />
          </figure>
        )}
        <SectionGallery section={section} />
      </section>
    );
  }

  if (section.section_key === "leadership" || section.layout === "cards") {
    const cards = getLeadershipCards(section.body_html);
    const people = [
      {
        name: "Founder",
        initials: "FW",
        title: "Buruj Sports Academy",
        description: "A passionate advocate for youth development through football.",
      },
      {
        name: "Club Patron",
        initials: "CP",
        title: "Buruj Sports Academy",
        description: "A pillar of support for the academy’s vision and mission.",
      },
      {
        name: "Academy Matron",
        initials: "AM",
        title: "Buruj Sports Academy",
        description: "Ensuring a safe, nurturing and supportive environment.",
      },
    ];

    return (
      <section className="bg-[#e7f0ff] px-4 py-5 sm:px-6 sm:py-6">
        <div className="mx-auto max-w-7xl">
          <Eyebrow>{section.eyebrow || "Leadership"}</Eyebrow>
          <h2 className="font-display text-3xl font-black uppercase leading-tight text-[#0b2142] sm:text-4xl">
            {section.title}
          </h2>
          <p className="mt-1 text-sm text-[#253c5e]">
            A dedicated team of visionary leaders, experienced coaches and committed staff.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {people.map((person, index) => {
              const card = cards[index];
              return (
                <article
                  key={person.initials}
                  className="about-card-motion flex min-h-[132px] items-center gap-4 rounded-2xl border border-white bg-white/90 p-3 shadow-sm"
                >
                  <div
                    aria-hidden="true"
                    className="grid h-24 w-24 shrink-0 place-items-center rounded-full border-4 border-white bg-[linear-gradient(145deg,#d9e8fb,#f9d66d)] font-display text-2xl font-black text-[#0b2142] shadow"
                  >
                    {person.initials}
                  </div>
                  <div className="min-w-0 text-sm leading-snug">
                    <h3 className="font-display text-lg font-bold text-[#0b2142]">
                      {card?.name || person.name}
                    </h3>
                    <p className="text-xs italic text-blue-800">{person.title}</p>
                    <p className="mt-2 text-xs text-[#294364]">
                      {card?.description || person.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
          <SectionGallery section={section} />
        </div>
      </section>
    );
  }

  if (section.section_key === "philosophy") {
    const values = [
      {
        icon: Trophy,
        title: "Elite coaching",
        text: "Professional and certified coaches to develop world-class talent.",
      },
      {
        icon: GraduationCap,
        title: "Academic excellence",
        text: "Quality education alongside top football training.",
      },
      {
        icon: ShieldCheck,
        title: "24/7 welfare",
        text: "Complete care for every student-athlete.",
      },
    ];
    return (
      <section className="px-4 py-5 sm:px-6 sm:py-6">
        <div className="mx-auto max-w-7xl">
          <Eyebrow>{section.eyebrow || "How we work"}</Eyebrow>
          <h2 className="font-display text-3xl font-black uppercase leading-tight text-[#0b2142] sm:text-4xl">
            {section.title}
          </h2>
          <p className="mt-1 text-sm text-[#253c5e]">
            Our approach is built on professional coaching, academic excellence and a safe
            environment.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {values.map(({ icon: Icon, title, text }) => (
              <article
                key={title}
                className="about-card-motion flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_5px_18px_rgba(7,29,59,0.06)]"
              >
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#071d3b] text-gold">
                  <Icon className="h-7 w-7" />
                </span>
                <span>
                  <strong className="font-display text-lg font-bold uppercase text-[#0b2142]">
                    {title}
                  </strong>
                  <span className="mt-1 block text-xs leading-snug text-slate-600">{text}</span>
                </span>
              </article>
            ))}
          </div>
          <SectionGallery section={section} />
        </div>
      </section>
    );
  }

  if (section.section_key === "life") {
    const defaultTiles = [
      { icon: House, title: "Residential life", image: study },
      { icon: Globe2, title: "Global pathway", image: campus },
      { icon: UsersRound, title: "Character development", image: training },
    ];
    const tiles = defaultTiles.map((tile, index) => ({
      ...tile,
      title: section.card_titles?.[index] || tile.title,
      image: section.card_media_urls?.[index] || tile.image,
    }));
    return (
      <section className="bg-[#061a36] px-4 py-6 text-white sm:px-6 sm:py-8">
        <div className="mx-auto grid max-w-7xl items-center gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <Eyebrow light>{section.eyebrow || "Beyond the pitch"}</Eyebrow>
            <h2 className="font-display text-3xl font-black uppercase leading-tight sm:text-4xl">
              {section.title}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85">
              At Buruj Sports Academy, we provide a holistic development experience — combining
              elite football training, quality education and a supportive residential environment to
              help every student reach their full potential.
            </p>
            <Button
              asChild
              className="mt-4 bg-gold font-display font-bold uppercase text-[#081d3b] hover:bg-gold/90"
            >
              <Link to="/programmes">
                Learn more <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {tiles.map(({ icon: Icon, title, image: tileImage }) => (
              <article
                key={title}
                className="about-card-motion group relative aspect-[1.15] overflow-hidden rounded-xl border border-white/15 bg-white/5 sm:aspect-[0.9]"
              >
                <img
                  src={tileImage}
                  alt={title}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#03152e] via-[#03152e]/10 to-transparent" />
                <p className="absolute bottom-3 left-3 flex items-center gap-2 font-display text-sm font-bold uppercase text-white">
                  <Icon className="h-4 w-4 text-gold" />
                  {title}
                </p>
              </article>
            ))}
          </div>
          <SectionGallery section={section} dark />
        </div>
      </section>
    );
  }

  if (section.section_key === "cta" || section.layout === "cta") {
    return (
      <section className="relative isolate overflow-hidden bg-gold px-4 py-5 text-[#081d3b] sm:px-6 sm:py-7">
        <img
          src={training}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-10 h-full w-full object-cover opacity-20 mix-blend-multiply"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#ffcf36]/95 via-[#ffc629]/90 to-[#f3b715]/85" />
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-center md:flex-row md:text-left">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.24em]">
              {section.eyebrow || "Your next chapter"}
            </p>
            <h2 className="font-display text-3xl font-black uppercase leading-tight sm:text-4xl">
              {section.title || "Explore our programmes"}
            </h2>
          </div>
          <Button
            asChild
            className="shrink-0 rounded-xl bg-[#071d3b] px-6 font-display font-bold uppercase text-white hover:bg-[#102c54]"
          >
            <Link to="/programmes">
              View programmes <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionGallery section={section} />
        </div>
      </section>
    );
  }

  return null;
}

function SectionGallery({ section, dark = false }: { section: AboutSection; dark?: boolean }) {
  if (!section.gallery?.length) return null;
  return (
    <div className={`mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 ${dark ? "opacity-95" : ""}`}>
      {section.gallery.map((item) => (
        <div key={item.id} className="overflow-hidden rounded-xl bg-black/10 p-1">
          <img
            src={item.image_url ?? ""}
            alt={item.image_alt ?? section.title}
            className="aspect-[4/3] h-full w-full object-contain"
            loading="lazy"
          />
        </div>
      ))}
    </div>
  );
}

function getLeadershipCards(html: string) {
  const headings = [...html.matchAll(/<h[23][^>]*>(.*?)<\/h[23]>/gis)];
  return headings.slice(0, 3).map((heading, index) => {
    const name = stripHtml(heading[1] || "");
    const start = (heading.index ?? 0) + heading[0].length;
    const end = headings[index + 1]?.index ?? html.length;
    const text = stripHtml(html.slice(start, end));
    return { name: name.replace(/^.*?\s[—–-]\s*/, ""), description: text };
  });
}

function stripHtml(value: string) {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
