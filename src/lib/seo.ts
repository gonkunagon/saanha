import type { Metadata } from "next";
import { defaultLocale, locales, type Locale } from "@/i18n/config";
import { site } from "@/config/site";

// URL เต็มของหน้า — path ไม่มีภาษานำหน้า เช่น "/faq" ("" = หน้าแรก)
export const pageUrl = (locale: Locale, path: string) => `${site.url}/${locale}${path}`;

// บอก Google ว่าหน้าเดียวกันมีภาษาไหนบ้าง (hreflang)
export const languageUrls = (path: string): Record<string, string> => ({
  ...Object.fromEntries(locales.map((l) => [l, pageUrl(l, path)])),
  "x-default": pageUrl(defaultLocale, path),
});

type PageMeta = {
  locale: Locale;
  path: string;
  title: string;
  description: string;
  type?: "website" | "article";
};

// metadata ของทุกหน้าสาธารณะ: title, description, canonical, hreflang และข้อมูลตอนแชร์ลิงก์
export function pageMetadata({ locale, path, title, description, type = "website" }: PageMeta): Metadata {
  const url = pageUrl(locale, path);
  return {
    title,
    description,
    alternates: { canonical: url, languages: languageUrls(path) },
    openGraph: {
      type,
      url,
      siteName: site.name,
      title,
      description,
      locale: locale === "th" ? "th_TH" : "en_US",
      // openGraph ของหน้าย่อยทับของ layout ทั้งก้อน จึงต้องระบุรูปเอง
      images: [{ url: `/${locale}/opengraph-image`, width: 1200, height: 630, alt: site.name }],
    },
    twitter: { card: "summary_large_image" },
  };
}
