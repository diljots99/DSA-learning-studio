import { CARRY_KEYS, NEW_ORIGIN } from "@/lib/carry";

export const dynamic = "force-static";

/**
 * Used on the old host (dsa.diljotsingh.com/dsa/carry/; see next.config.ts and lib/carry.ts).
 * Framed by diljotsingh.com/dsa, it reads this origin's saved progress and posts
 * it to diljotsingh.com only. Opened directly, it just goes to the new address.
 */
export function GET() {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>DSA Learning Studio</title></head>
<body><script>
(function () {
  var target = ${JSON.stringify(NEW_ORIGIN)};
  if (window.parent === window) { location.replace(target + "/dsa/"); return; }
  var keys = ${JSON.stringify(CARRY_KEYS)};
  var items = {};
  try {
    keys.forEach(function (k) { var v = localStorage.getItem(k); if (v !== null) items[k] = v; });
  } catch (e) { /* storage blocked: nothing to carry */ }
  window.parent.postMessage({ type: "dsa-carry", items: items }, target);
})();
</script></body></html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": `default-src 'none'; script-src 'unsafe-inline'; frame-ancestors ${NEW_ORIGIN}`,
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "public, max-age=300",
    },
  });
}
