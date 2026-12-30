import { notFound } from "next/navigation";
import { site } from "@/content/site";
import { getAllPosts, getPost } from "@/lib/posts";
import { shareImage } from "@/lib/share-image";

export { size, contentType } from "@/lib/share-image";
export const alt = "Post title and thumbnail";

// Built with the site, like the post pages: the content files aren't there at request time.
export const dynamicParams = false;
export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  const { title, subtitle, thumbnail } = post.meta;
  return shareImage({ title, subtitle, name: site.name, image: thumbnail && `content/posts/${slug}/${thumbnail.replace(/^\.\//, "")}` });
}
