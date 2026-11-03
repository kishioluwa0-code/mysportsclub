import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  GraduationCap,
  House,
  ShieldCheck,
  Trophy,
  UsersRound,
  Globe2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/Reveal";
import { getAboutSections, type AboutSection } from "@/lib/about.functions";
import campus from "@/assets/hero-campus.jpg";
import study from "@/assets/hero-study.jpg";
import training from "@/assets/hero-training.jpg";
import students from "@/assets/buruj-students.jpeg";
import team from "@/assets/buruj-team.jpeg";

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
const BLUE = "#eaf3ff";
const GOLD = "#ffc629";

function fallbackImage(section: AboutSection) {
  switch (section.section_key) {
    case "hero":
      return campus;
    case "story":
      return students;
    case "leadership":
      return team;
    case "philosophy":
      return training;
    case "life":
      return campus;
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
    <main className="bg-white text-[#0b2142]">
      {data.map((section) => (
        <AboutSectionView key={section.id} section={section} />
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
  const content = (
    <div
      className="prose prose-sm max-w-none prose-headings:font-display prose-headings:text-inherit prose-p:text-inherit prose-strong:text-inherit prose-li:text-inherit"
      dangerouslySetInnerHTML={{ __html: section.body_html }}
    />
  );

  if (section.section_key === "hero" || section.layout === "hero") {
    return (
      <section className="relative isolate min-h-[390px] overflow-hidden bg-[#061a36] text-white sm:min-h-[450px]">
        {image && (
          <img
            src={image}
            alt={section.image_alt || "Buruj Sports Academy campus"}
            className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#03152e]/95 via-[#061a36]/70 to-[#061a36]/10" />
        <div className="absolute inset-y-0 right-[-6%] -z-10 w-[19%] skew-x-[-24deg] bg-gold/75" />
        <div className="mx-auto flex min-h-[390px] max-w-7xl items-center px-4 py-12 sm:min-h-[450px] sm:px-6">
          <div className="max-w-2xl">
            <Eyebrow light>{section.eyebrow || "About the academy"}</Eyebrow>
            <h1 className="max-w-2xl font-display text-5xl font-black uppercase italic leading-[0.88] tracking-tight text-white sm:text-6xl lg:text-7xl">
              {section.title}
            </h1>
            <div className="prose prose-sm mt-4 max-w-xl text-white/90 prose-p:my-1 prose-p:text-white/90 sm:text-base">
              {content}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild className="bg-gold font-display font-bold uppercase text-[#081d3b] hover:bg-gold/90">
                <a href="#about-story">Discover our story <ArrowRight className="ml-2 h-4 w-4" /></a>
              </Button>
              <Button asChild variant="outline" className="border-white/70 bg-transparent font-display font-bold uppercase text-white hover:bg-white/15 hover:text-white">
                <Link to="/programmes">Explore programmes</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (section.section_key === "story" || section.layout === "split") {
    return (
      <section id="about-story" className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-2 lg:gap-14">
        <div>
          <Eyebrow>{section.eyebrow || "Our story"}</Eyebrow>
          <h2 className="font-display text-4xl font-black leading-none tracking-tight text-[#0b2142] sm:text-5xl">{section.title}</h2>
          <div className="prose prose-sm mt-4 max-w-xl leading-relaxed text-[#253c5e] prose-p:my-2 prose-p:text-[#253c5e]">{content}</div>
          <ol className="mt-4 space-y-2 border-l-2 border-gold pl-5 text-sm">
            <li className="relative"><span className="absolute -left-[1.58rem] top-1 h-3 w-3 rounded-full bg-gold ring-4 ring-white" /><strong className="block text-[#0b2142]">2013</strong><span>Founded in Ikorodu</span></li>
            <li className="relative"><span className="absolute -left-[1.58rem] top-1 h-3 w-3 rounded-full bg-gold ring-4 ring-white" /><strong className="block text-[#0b2142]">Growth</strong><span>Residential boarding and Play &amp; Study introduced</span></li>
            <li className="relative"><span className="absolute -left-[1.58rem] top-1 h-3 w-3 rounded-full bg-gold ring-4 ring-white" /><strong className="block text-[#0b2142]">Today</strong><span>International trials and national team pathways</span></li>
          </ol>
        </div>
        {image && (
          <Reveal>
            <figure className="relative aspect-[1.55] overflow-hidden rounded-2xl shadow-[0_16px_40px_rgba(7,29,59,0.17)]">
              <img src={image} alt={section.image_alt || "Buruj Sports Academy students"} className="h-full w-full object-cover" loading="lazy" />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061a36]/90 to-transparent px-5 pb-4 pt-12 text-white">
                <strong className="block font-display text-sm uppercase">Buruj Sports Academy</strong>
                <span className="text-xs italic text-white/85">Developing future champions</span>
              </figcaption>
              <span className="absolute left-0 top-0 h-14 w-14 border-l-8 border-t-8 border-gold/80" />
              <span className="absolute bottom-0 right-0 h-14 w-14 border-b-8 border-r-8 border-gold/80" />
            </figure>
          </Reveal>
        )}
      </section>
    );
  }

  if (section.section_key === "leadership" || section.layout === "cards") {
    return (
      <section className="bg-[#e7f0ff] px-4 py-5 sm:px-6 sm:py-6">
        <div className="mx-auto max-w-7xl">
          <Eyebrow>{section.eyebrow || "Our team"}</Eyebrow>
          <h2 className="font-display text-3xl font-black uppercase leading-tight text-[#0b2142] sm:text-4xl">{section.title}</h2>
          <p className="mt-1 text-sm text-[#253c5e]">A dedicated team of visionary leaders, experienced coaches and committed staff.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {splitHtmlCards(section.body_html).map((html, index) => {
              const portraits = [team, students, team];
              return (
                <Reveal key={index} delay={index * 80}>
                  <article className="flex min-h-[132px] items-center gap-4 rounded-2xl border border-white bg-white/90 p-3 shadow-sm">
                    <img src={portraits[index % portraits.length]} alt="Buruj Sports Academy team member" className="h-24 w-24 shrink-0 rounded-full object-cover" loading="lazy" />
                    <div className="min-w-0 text-sm leading-snug [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-[#0b2142] [&_p]:mt-1 [&_p]:text-xs [&_p]:text-[#294364]" dangerouslySetInnerHTML={{ __html: html }} />
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  if (section.section_key === "philosophy") {
    const values = [
      { icon: Trophy, title: "Elite coaching", text: "Professional and certified coaches to develop world-class talent." },
      { icon: GraduationCap, title: "Academic excellence", text: "Quality education alongside top football training." },
      { icon: ShieldCheck, title: "24/7 welfare", text: "Complete care for every student-athlete." },
    ];
    return (
      <section className="px-4 py-5 sm:px-6 sm:py-6">
        <div className="mx-auto max-w-7xl">
          <Eyebrow>{section.eyebrow || "How we work"}</Eyebrow>
          <h2 className="font-display text-3xl font-black uppercase leading-tight text-[#0b2142] sm:text-4xl">{section.title}</h2>
          <div className="mt-1 text-sm text-[#253c5e]">{content}</div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {values.map(({ icon: Icon, title, text }) => (
              <article key={title} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_5px_18px_rgba(7,29,59,0.06)]">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#071d3b] text-gold"><Icon className="h-7 w-7" /></span>
                <span><strong className="font-display text-lg font-bold uppercase text-[#0b2142]">{title}</strong><span className="mt-1 block text-xs leading-snug text-slate-600">{text}</span></span>
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (section.section_key === "life") {
    const tiles = [
      { icon: House, title: "Residential life", image: study },
      { icon: Globe2, title: "Global pathway", image: campus },
      { icon: UsersRound, title: "Character development", image: training },
    ];
    return (
      <section className="bg-[#061a36] px-4 py-6 text-white sm:px-6 sm:py-8">
        <div className="mx-auto grid max-w-7xl items-center gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <Eyebrow light>{section.eyebrow || "Beyond the pitch"}</Eyebrow>
            <h2 className="font-display text-3xl font-black uppercase leading-tight sm:text-4xl">{section.title}</h2>
            <div className="prose prose-sm mt-3 max-w-xl text-white/85 prose-p:text-white/85">{content}</div>
            <Button asChild className="mt-4 bg-gold font-display font-bold uppercase text-[#081d3b] hover:bg-gold/90">
              <Link to="/programmes">Learn more <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {tiles.map(({ icon: Icon, title, image: tileImage }) => (
              <article key={title} className="group relative aspect-[1.15] overflow-hidden rounded-xl border border-white/15 bg-white/5 sm:aspect-[0.9]">
                <img src={tileImage} alt={title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#03152e] via-[#03152e]/10 to-transparent" />
                <p className="absolute bottom-3 left-3 flex items-center gap-2 font-display text-sm font-bold uppercase text-white"><Icon className="h-4 w-4 text-gold" />{title}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (section.section_key === "cta" || section.layout === "cta") {
    return (
      <section className="relative overflow-hidden bg-gold px-4 py-5 text-[#081d3b] sm:px-6 sm:py-7">
        <div className="absolute inset-0 bg-[linear-gradient(110deg,rgba(255,255,255,0.22),transparent_55%,rgba(196,133,0,0.18))]" />
        <div className="relative mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-center md:flex-row md:text-left">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.24em]">{section.eyebrow || "Your next chapter"}</p>
            <h2 className="font-display text-3xl font-black uppercase leading-tight sm:text-4xl">{section.title || "Explore our programmes"}</h2>
          </div>
          <Button asChild className="shrink-0 rounded-xl bg-[#071d3b] px-6 font-display font-bold uppercase text-white hover:bg-[#102c54]">
            <Link to="/programmes">View programmes <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="px-4 py-8 sm:px-6" style={{ backgroundColor: section.bg_color || BLUE, color: section.text_color || NAVY }}>
      <div className="mx-auto max-w-7xl">
        <Eyebrow>{section.eyebrow}</Eyebrow>
        <h2 className="font-display text-3xl font-black uppercase">{section.title}</h2>
        <div className="mt-4">{content}</div>
        {image && <img src={image} alt={section.image_alt || section.title} className="mt-6 max-h-96 w-full rounded-2xl object-cover" loading="lazy" />}
      </div>
    </section>
  );
}

function splitHtmlCards(html: string): string[] {
  const parts = html.split(/(?=<h[23][^>]*>)/i).map((part) => part.trim()).filter(Boolean);
  return parts.length ? parts.slice(0, 3) : [html];
}
