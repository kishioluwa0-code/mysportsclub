export type StoryLinkPreview = {
  url: string;
  title: string;
  host: string;
  provider: "youtube" | "instagram" | "tiktok" | "x" | "facebook" | "link";
  embedUrl: string | null;
};

function youtubeId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] ?? null;
  if (host !== "youtube.com" && host !== "m.youtube.com") return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] === "watch") return url.searchParams.get("v");
  if (["embed", "shorts", "live"].includes(parts[0] ?? "")) return parts[1] ?? null;
  return null;
}

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function fromAnchorHtml(html: string): Array<{ url: string; title: string }> {
  const anchors = /<a\b[^>]*\bhref\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a\s*>/gi;
  const found: Array<{ url: string; title: string }> = [];
  const seen = new Set<string>();
  for (const match of html.matchAll(anchors)) {
    const rawUrl = (match[2] ?? "").replace(/&amp;/gi, "&").replace(/&#39;|&apos;/gi, "'");
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      continue;
    }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) continue;
    const canonical = parsed.toString();
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    const title = (match[3] ?? "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/\s+/g, " ")
      .trim();
    found.push({ url: canonical, title: title || parsed.hostname });
  }
  return found;
}

export function storyLinkPreviews(html: string | null | undefined): StoryLinkPreview[] {
  if (!html) return [];
  return fromAnchorHtml(html).map(({ url: rawUrl, title }) => {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const videoId = youtubeId(url);
    let provider: StoryLinkPreview["provider"] = "link";
    let embedUrl: string | null = null;

    if (videoId && /^[\w-]{11}$/.test(videoId)) {
      provider = "youtube";
      embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}`;
    } else if (hostMatches(host, "instagram.com")) {
      const match = url.pathname.match(/^\/(?:p|reel|tv)\/([\w-]+)/i);
      if (match) {
        provider = "instagram";
        embedUrl = `https://www.instagram.com/${url.pathname.split("/").filter(Boolean).slice(0, 2).join("/")}/embed/`;
      }
    } else if (hostMatches(host, "tiktok.com")) {
      const match =
        url.pathname.match(/\/video\/(\d+)/i) ?? url.pathname.match(/^\/embed\/v2\/(\d+)/i);
      if (match) {
        provider = "tiktok";
        embedUrl = `https://www.tiktok.com/embed/v2/${match[1]}`;
      }
    } else if (hostMatches(host, "x.com") || hostMatches(host, "twitter.com")) {
      const match = url.pathname.match(/^\/[^/]+\/status\/(\d+)/i);
      if (match) {
        provider = "x";
        embedUrl = `https://platform.twitter.com/embed/Tweet.html?id=${match[1]}`;
      }
    } else if (hostMatches(host, "facebook.com") || hostMatches(host, "fb.watch")) {
      provider = "facebook";
      embedUrl = `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(rawUrl)}&show_text=true&width=500`;
    }

    return { url: rawUrl, title, host, provider, embedUrl };
  });
}
