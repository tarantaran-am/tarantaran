import type { Metadata } from "next";
import { getRequestLocale } from "@/i18n/locale";
import { getBlogPost } from "@/features/blog/posts";
import { localizedAlternates, localizedOpenGraph } from "@/shared/config/seo";
import { titleWithinLimit } from "@/shared/lib/meta-text";

export async function getArticleMetadata(slug: string): Promise<Metadata> {
  const post = getBlogPost(slug, await getRequestLocale());
  if (!post) return {};
  return {
    title: titleWithinLimit(post.title),
    description: post.excerpt,
    ...(await localizedAlternates(`/blog/${slug}`)),
    openGraph: await localizedOpenGraph(`/blog/${slug}`, {
      title: post.title,
      description: post.excerpt,
      type: "article",
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      images: post.cover ? [post.cover] : undefined,
    }),
  };
}
