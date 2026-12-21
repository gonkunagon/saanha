import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getArticle, getArticles, getArticleSlugs } from "@/lib/kb";
import { pageMetadata, pageUrl } from "@/lib/seo";
import { site } from "@/config/site";
import { JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/PageHeader";

type Props = { params: Promise<{ locale: string; slug: string }> };

export function generateStaticParams() {
  return locales.flatMap((locale) =>
    getArticleSlugs(locale).map((slug) => ({ locale, slug })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const article = await getArticle(locale, slug);
  if (!article) return {};
  return pageMetadata({
    locale,
    path: `/kb/${slug}`,
    title: `${article.title} | SAANHA`,
    description: article.description,
    type: "article",
  });
}

export default async function KbArticlePage({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const article = await getArticle(locale, slug);
  if (!article) notFound();
  const dict = getDictionary(locale);
  const t = dict.kb;
  // บทความหมวดเดียวกันก่อน แล้วเติมด้วยหมวดอื่นให้ครบ 3
  const others = getArticles(locale).filter((a) => a.slug !== slug);
  const related = [
    ...others.filter((a) => a.category === article.category),
    ...others.filter((a) => a.category !== article.category),
  ].slice(0, 3);
  const url = pageUrl(locale, `/kb/${slug}`);
  const publisher = { "@type": "Organization", "@id": `${site.url}/#business`, name: site.name, url: site.url };
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: article.title,
        description: article.description,
        inLanguage: locale,
        mainEntityOfPage: url,
        image: `${site.url}/${locale}/opengraph-image`,
        author: publisher,
        publisher,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { name: dict.nav.home, item: pageUrl(locale, "") },
          { name: dict.nav.kb, item: pageUrl(locale, "/kb") },
          { name: article.title, item: url },
        ].map((b, i) => ({ "@type": "ListItem", position: i + 1, ...b })),
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <PageHeader title={article.title} subtitle={article.description} width="max-w-3xl">
        <Link href={`/${locale}/kb`} className="text-sm text-brand-100 hover:text-white hover:underline">
          ← {t.back}
        </Link>
        <p className="mt-4 mb-1 text-sm font-medium text-accent-300">{t.categories[article.category]}</p>
      </PageHeader>
      <article className="mx-auto max-w-3xl px-4 py-10">
        <div className="prose-kb" dangerouslySetInnerHTML={{ __html: article.html }} />
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href={`/${locale}/quote`} className="btn-cta">{dict.home.ctaQuote}</Link>
          <Link href={`/${locale}/calculator`} className="btn-secondary">{dict.home.ctaCalc}</Link>
        </div>
        <h2 className="mt-12 mb-3 text-lg font-semibold text-brand-700">{t.related}</h2>
        <ul className="space-y-3">
          {related.map((a) => (
            <li key={a.slug}>
              <Link
                href={`/${locale}/kb/${a.slug}`}
                className="block rounded-lg border border-gray-100 border-l-4 border-l-brand-500 bg-white p-4 shadow-sm hover:border-brand-200 hover:border-l-brand-600"
              >
                <p className="font-medium">{a.title}</p>
                <p className="mt-1 text-sm text-gray-600">{a.description}</p>
              </Link>
            </li>
          ))}
        </ul>
      </article>
    </>
  );
}
