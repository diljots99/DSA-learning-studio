/**
 * DSA Learning Studio is served at diljotsingh.com/dsa (a Next.js multi-zone;
 * diljotsingh.com rewrites /dsa/* to this app). next/link and the router add
 * this prefix themselves; plain <a href> links and chapter HTML need withBase().
 */
export const BASE_PATH = "/dsa";

/** "/privacy/" → "/dsa/privacy/". Leaves absolute URLs, "#hash" and relative links alone. */
export function withBase(href: string): string {
  return href.startsWith("/") && !href.startsWith("//") && !href.startsWith(`${BASE_PATH}/`) ? `${BASE_PATH}${href}` : href;
}
