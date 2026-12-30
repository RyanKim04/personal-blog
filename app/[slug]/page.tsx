import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CoverBand } from "@/components/CoverBand";
import { Toc } from "@/components/post/Toc";
import { site } from "@/content/site";
import { formatMonthYear } from "@/lib/format";
import { getAllPosts, getPost, getToc } from "@/lib/posts";
import styles from "@/components/post/post.module.css";

type Props = { params: Promise<{ slug: string }> };

// The editor and its import disappear from production builds.
const InlineEditor =
  process.env.NODE_ENV === "development" && process.env.BLOG_EDITOR === "1"
    ? (await import("@/components/dev/InlineEditor")).InlineEditor
    : null;
const editField = (field: string, value: string) =>
  InlineEditor ? { "data-edit-field": field, "data-edit-source": value } : {};

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  const { title, subtitle: description, date } = post.meta;
  return { title, description, openGraph: { type: "article", url: `/${post.meta.slug}`, siteName: site.name, title, description, publishedTime: date } };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  const { meta } = post;
  const { default: Content } = await import(`@/content/posts/${slug}/index.mdx`);
  const toc = getToc(slug);
  const showStatus = process.env.NODE_ENV !== "production" && meta.status !== "published";

  return (
    <>
      {InlineEditor && <InlineEditor key={slug} slug={slug} />}
      <CoverBand fade={30}>
        <div className="container">
          <div className={styles.topRow}>
            <Link href="/" className={styles.blogName}>{site.name}</Link>
          </div>
          <div className={styles.headRow}>
            <div aria-hidden="true" className={styles.side} />
            <div className={styles.head}>
              <Link href="/" className={styles.back}>← All writing</Link>
              <div className={`meta ${styles.meta}`}>
                <span className="cat">{meta.category}</span>
                <span>{formatMonthYear(meta.date)}</span>
                {showStatus && <span className="status-label">{meta.status}</span>}
              </div>
              <h1 className={styles.title} {...editField("title", meta.title)}>{meta.title}</h1>
              {meta.subtitle && <p className={styles.subtitle} {...editField("subtitle", meta.subtitle)}>{meta.subtitle}</p>}
              <div className={styles.byline}>
                <span className={styles.author}>{site.profile.name}</span>
                <span aria-hidden="true" className={styles.dot} />
                {site.profile.links.map((l) => (
                  <a key={l.label} href={l.href}>{l.label}</a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </CoverBand>

      <div className="container">
        <div className={styles.body}>
          <Toc items={toc} />
          <article className={`prose ${styles.article}`}>
            <Content />
            <div className="post-end">
              <span aria-hidden="true" className="post-end-mark">∎</span>
              <p>
                Thanks for reading.{site.profile.email && <> Spot a mistake? <a href={`mailto:${site.profile.email}`}>Tell me</a>.</>}
              </p>
            </div>
          </article>
        </div>
      </div>
    </>
  );
}
