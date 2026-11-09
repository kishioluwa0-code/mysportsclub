function countWords(source: string | null | undefined): number {
  const text = (source ?? "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\u00a0|&nbsp;|&#160;|&#x0*a0;/gi, " ")
    .replace(/&(?:#\d+|#x[a-f\d]+|[a-z][a-z\d]+);/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  return text ? text.split(" ").length : 0;
}

/** Estimate reading time from article text at 220 words per minute. */
export function readingMinutes(body: string | null, bodyHtml?: string | null): number {
  const richTextWords = countWords(bodyHtml);
  const words = richTextWords > 0 ? richTextWords : countWords(body);
  return Math.max(1, Math.ceil(words / 220));
}
