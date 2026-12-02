/**
 * The second half of the "entering a new world" transition from
 * diljotsingh.com. That site ends its exit animation on a sheet of ruled
 * paper with "DSA Learning Studio" written on it, then links here with
 * ?via=diljotsingh. This script runs in <head>, before the first paint, and
 * shows the same sheet, so the two pages join without a flash. Once the
 * hand-drawn font is ready the sheet lifts away and the studio fades in
 * (styles: html[data-portal] in app/globals.css).
 *
 * Then the ?via flag is removed from the address bar, so it is never shared
 * or bookmarked. Readers who prefer reduced motion never see the sheet.
 */
const SCRIPT = `(function () {
  try {
    var url = new URL(location.href);
    if (url.searchParams.get("via") !== "diljotsingh") return;
    url.searchParams.delete("via");
    var clean = url.pathname + url.search + url.hash;
    var root = document.documentElement;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) root.setAttribute("data-portal", "hold");
    var go = function () {
      if (root.getAttribute("data-portal") !== "hold") return;
      root.setAttribute("data-portal", "go");
      setTimeout(function () { root.removeAttribute("data-portal"); }, 1000);
    };
    var start = function () {
      setTimeout(go, 450);
      if (document.fonts && document.fonts.load) document.fonts.load("700 64px Caveat").then(go, go);
      else go();
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
    // After Next.js has started its router (it records the initial URL), so
    // the router keeps the clean address too.
    var tidy = function (tries) {
      if (location.search.indexOf("via=diljotsingh") === -1) return;
      history.replaceState(history.state, "", clean);
      if (tries > 0) setTimeout(function () { tidy(tries - 1); }, 400);
    };
    addEventListener("load", function () { setTimeout(function () { tidy(5); }, 300); });
  } catch (e) {
    document.documentElement.removeAttribute("data-portal");
  }
})();`;

/** Goes in <head>: decides before the first paint whether to show the sheet. */
export function PortalArrivalScript() {
  return <script id="portal-arrival" dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}

/** Goes first in <body>: the sheet itself, hidden unless html[data-portal] is set. */
export function PortalSheet() {
  return (
    <div className="portal-sheet" aria-hidden="true">
      <p className="portal-title">
        DSA Learning Studio
        <svg className="portal-underline" viewBox="0 0 320 24">
          <path d="M6 16 C 60 6, 120 22, 170 12 S 270 6, 314 14" />
        </svg>
      </p>
      <p className="portal-sub">data structures &amp; algorithms, illustrated</p>
    </div>
  );
}
