import { CoverBand } from "@/components/CoverBand";
import { Mascot } from "@/components/mascot/Mascot";
import { PostIndex } from "@/components/home/PostIndex";
import { Sidebar } from "@/components/home/Sidebar";
import { site } from "@/content/site";
import { getAllPosts } from "@/lib/posts";
import { loadThumbnails } from "@/lib/thumbnails";
import styles from "@/components/home/home.module.css";

export default async function Home() {
  const posts = getAllPosts();
  const thumbnails = await loadThumbnails(posts);
  return (
    <>
      <CoverBand fade={35} image={site.cover}>
        <div className={`container container-wide ${styles.bandRow}`}>
          <h1 className={styles.blogName}>{site.name}</h1>
          <Mascot />
        </div>
      </CoverBand>
      <div className={`container container-wide ${styles.body}`}>
        <main className={styles.main}>
          <PostIndex posts={posts} thumbnails={thumbnails} categories={site.categories} showStatus={process.env.NODE_ENV !== "production"} />
        </main>
        <Sidebar />
      </div>
    </>
  );
}
