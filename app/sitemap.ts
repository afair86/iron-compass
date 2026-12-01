import type { MetadataRoute } from "next";
import fs from "fs";
import path from "path";
import { getAllPosts } from "@/lib/blog";
import { practicalGuides } from "@/lib/practicalGuides";
import { griefArticles } from "@/lib/articleHubs";
import { domainNarratives } from "@/app/domains/narratives";
import { CANONICAL_DOMAIN_SLUGS, absoluteUrl, HOME_HERO_IMAGE } from "@/lib/site";
import { articlePhoto, domainPhotos, pagePhotos, philosophyPhoto, pagePeoplePhotos } from "@/lib/sitePhotos";

const HOME_HERO = HOME_HERO_IMAGE;

function absoluteImages(sources: Array<string | undefined>): string[] {
  return [...new Set(sources.filter((src): src is string => Boolean(src)))].map((src) => absoluteUrl(src));
}

function imagesInMarkdown(markdown: string): string[] {
  return [...markdown.matchAll(/\]\((\/images\/[^)\s]+)\)/g)].map((match) => match[1]);
}

const STATIC_PAGE_DATES: Record<string, string> = {
  "/free-pack": "2026-12-01",
  "/": "2026-12-01",
  "/start": "2026-11-12",
  "/download": "2026-11-21",
  "/pricing": "2026-11-04",
  "/about": "2026-11-04",
  "/blog": "2026-11-13",
  "/contact": "2026-11-04",
  "/privacy": "2026-11-12",
  "/terms": "2025-11-01",
  "/domains": "2026-11-21",
  "/articles": "2026-11-04",
  "/articles/financial-power": "2026-11-04",
  "/articles/ai-mastery": "2026-11-04",
};

function lastModifiedForPath(pagePath: string): Date {
  const date = STATIC_PAGE_DATES[pagePath];
  return date ? new Date(date) : new Date("2026-01-01");
}

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/free-pack"), lastModified: lastModifiedForPath("/free-pack"), changeFrequency: "monthly", priority: 0.6 },
    {
      url: absoluteUrl("/"),
      lastModified: lastModifiedForPath("/"),
      changeFrequency: "daily",
      priority: 1,
      images: absoluteImages([HOME_HERO, ...Object.values(domainPhotos), philosophyPhoto]),
    },
    { url: absoluteUrl("/start"), lastModified: lastModifiedForPath("/start"), changeFrequency: "weekly", priority: 0.9 },
    { url: absoluteUrl("/download"), lastModified: lastModifiedForPath("/download"), changeFrequency: "weekly", priority: 0.85, images: absoluteImages(["/images/get-the-app/screens/today.webp"]) },
    { url: absoluteUrl("/pricing"), lastModified: lastModifiedForPath("/pricing"), changeFrequency: "weekly", priority: 0.9, images: absoluteImages([pagePeoplePhotos.pricing]) },
    {
      url: absoluteUrl("/about"),
      lastModified: lastModifiedForPath("/about"),
      changeFrequency: "monthly",
      priority: 0.6,
      images: absoluteImages(["/images/get-the-app/adam-family-restored.webp"]),
    },
    {
      url: absoluteUrl("/blog"),
      lastModified: lastModifiedForPath("/blog"),
      changeFrequency: "weekly",
      priority: 0.8,
      images: absoluteImages([pagePhotos.blog]),
    },
    {
      url: absoluteUrl("/contact"),
      lastModified: lastModifiedForPath("/contact"),
      changeFrequency: "monthly",
      priority: 0.6,
      images: absoluteImages([pagePhotos.contact]),
    },
    { url: absoluteUrl("/privacy"), lastModified: lastModifiedForPath("/privacy"), changeFrequency: "monthly", priority: 0.6 },
    { url: absoluteUrl("/terms"), lastModified: lastModifiedForPath("/terms"), changeFrequency: "monthly", priority: 0.6 },
    {
      url: absoluteUrl("/domains"),
      lastModified: lastModifiedForPath("/domains"),
      changeFrequency: "weekly",
      priority: 0.8,
      images: absoluteImages([pagePhotos.domains, ...Object.values(domainPhotos)]),
    },
    { url: absoluteUrl("/articles"), lastModified: lastModifiedForPath("/articles"), changeFrequency: "weekly", priority: 0.9 },
    { url: absoluteUrl("/articles/financial-power"), lastModified: lastModifiedForPath("/articles/financial-power"), changeFrequency: "weekly", priority: 0.85 },
    { url: absoluteUrl("/articles/ai-mastery"), lastModified: lastModifiedForPath("/articles/ai-mastery"), changeFrequency: "weekly", priority: 0.85 },
  ];

  const aiResourceEntry: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl("/domains/ai-mastery"),
      lastModified: lastModifiedForPath("/domains"),
      changeFrequency: "monthly",
      priority: 0.4,
      images: absoluteImages(["/images/home/scenes/home-ai.webp"]),
    },
  ];

  const domainEntries: MetadataRoute.Sitemap = CANONICAL_DOMAIN_SLUGS.map((slug) => ({
    url: absoluteUrl(`/domains/${slug}`),
    lastModified: lastModifiedForPath("/domains"),
    changeFrequency: "monthly" as const,
    priority: 0.7,
    images: absoluteImages([
      domainPhotos[slug],
      ...domainNarratives[slug].sections.map((section) => section.image?.src),
    ]),
  }));

  const articles: MetadataRoute.Sitemap = griefArticles.map((article) => ({
    url: absoluteUrl(article.path),
    lastModified: new Date(article.dateModified ?? article.datePublished),
    images: absoluteImages([practicalGuides[article.path]?.image]),
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }));

  const blogPosts: MetadataRoute.Sitemap = getAllPosts().map((post) => {
    const lastMod = post.updated ? new Date(post.updated) : post.date ? new Date(post.date) : new Date("2026-01-01");
    const filePath = path.join(process.cwd(), "content", "blog", `${post.slug}.mdx`);
    const markdown = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
    const images = absoluteImages([articlePhoto(post.image), ...imagesInMarkdown(markdown)]);
    return {
      url: absoluteUrl(`/blog/${post.slug}`),
      lastModified: lastMod,
      changeFrequency: "weekly" as const,
      priority: 0.75,
      ...(images.length > 0 ? { images } : {}),
    };
  });

  return [...staticPages, ...domainEntries, ...aiResourceEntry, ...articles, ...blogPosts];
}
