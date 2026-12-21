import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { getArticleSlugs } from "@/lib/kb";
import { languageUrls, pageUrl } from "@/lib/seo";

const staticPaths = ["", "/services", "/calculator", "/track", "/faq", "/kb", "/quote"];

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [...staticPaths, ...getArticleSlugs("th").map((slug) => `/kb/${slug}`)];

  return paths.flatMap((p) =>
    locales.map((l) => ({ url: pageUrl(l, p), alternates: { languages: languageUrls(p) } })),
  );
}
