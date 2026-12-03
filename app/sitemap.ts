import type { MetadataRoute } from "next";
import site from "@/content/site.json";
import { listChapters } from "@/lib/content";

/** Served at /dsa/sitemap.xml; diljotsingh.com's robots.txt points to it. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${site.siteUrl}/`, changeFrequency: "weekly", priority: 0.9 },
    ...listChapters().map((c) => ({ url: `${site.siteUrl}/chapters/${c.slug}/`, changeFrequency: "monthly" as const, priority: 0.8 })),
    { url: `${site.siteUrl}/privacy/`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
