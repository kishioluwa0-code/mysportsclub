const configuredSiteUrl = (import.meta.env["VITE_SITE_URL"] as string | undefined)
  ?.trim()
  .replace(/\/+$/, "");

// The production domain is the safe default for social crawlers and SSR; deployments may override it.
export const SITE_URL = configuredSiteUrl || "https://burujsportsacademy.com";
