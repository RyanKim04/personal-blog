import Image, { type StaticImageData } from "next/image";
import styles from "./CoverBand.module.css";

// Graph-paper band that fades out toward the bottom (SPEC §5). With `image`, a photo
// fills the band instead and fades into the page the same way.
export function CoverBand({ fade, image, children }: { fade: 30 | 35; image?: StaticImageData; children: React.ReactNode }) {
  const mask = { "--solid": `${fade}%` } as React.CSSProperties;
  return (
    <header className={styles.band}>
      {image ? (
        <div aria-hidden="true" className={styles.photo} style={mask}>
          <Image src={image} alt="" fill sizes="100vw" preload placeholder="blur" className={styles.photoImg} />
        </div>
      ) : (
        <div aria-hidden="true" className={styles.grid} style={mask} />
      )}
      <div className={styles.inner}>{children}</div>
    </header>
  );
}
