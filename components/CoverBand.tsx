import styles from "./CoverBand.module.css";

// Graph-paper band that fades out toward the bottom (SPEC §5).
export function CoverBand({ fade, children }: { fade: 30 | 35; children: React.ReactNode }) {
  const mask = { "--solid": `${fade}%` } as React.CSSProperties;
  return (
    <header className={styles.band}>
      <div aria-hidden="true" className={styles.grid} style={mask} />
      <div className={styles.inner}>{children}</div>
    </header>
  );
}
