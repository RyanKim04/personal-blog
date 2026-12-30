import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

// The preview shown when a link is shared: cover-band grid, blog name, title. Built once per
// page by the opengraph-image files in app/. The site's own serif (Iowan Old Style) is a system
// font that build servers don't have and that can't be bundled, so this uses Newsreader (OFL).

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// CSS variables don't exist here. Same values as app/globals.css.
const C = { bg: "#f7f6f2", text: "#1f1d1a", text2: "#5c5850", accent: "#2f6b4f", grid: "#e8e3d9" };
const STEP = 40, BAND = 160; // the grid ends above the thumbnail

type Props = { title: string; subtitle: string; name?: string; image?: string };

export async function shareImage({ title, subtitle, name, image }: Props) {
  const root = process.cwd();
  const font = await fs.readFile(path.join(root, "content/assets/fonts/Newsreader-Regular.ttf"));
  const type = image?.endsWith("png") ? "image/png" : "image/jpeg"; // the formats next/og can draw
  const src = image && /\.(png|jpe?g)$/.test(image)
    ? `data:${type};base64,${(await fs.readFile(path.join(root, image))).toString("base64")}`
    : null;
  const long = title.length > 45;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: C.bg, color: C.text, fontFamily: "Newsreader" }}>
        <svg width={size.width} height={BAND} style={{ position: "absolute", top: 0, left: 0 }}>
          {Array.from({ length: size.width / STEP }, (_, i) => <line key={`v${i}`} x1={i * STEP + 20} y1={0} x2={i * STEP + 20} y2={BAND} stroke={C.grid} strokeWidth={1.5} />)}
          {Array.from({ length: BAND / STEP }, (_, i) => <line key={`h${i}`} x1={0} y1={i * STEP + 20} x2={size.width} y2={i * STEP + 20} stroke={C.grid} strokeWidth={1.5} />)}
        </svg>
        <div style={{ position: "absolute", top: 0, left: 0, width: size.width, height: BAND, backgroundImage: "linear-gradient(to bottom, rgba(247,246,242,0), rgba(247,246,242,1))" }} />
        <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "64px 72px" }}>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: name ? "space-between" : "center", height: "100%", width: src ? 600 : 1056 }}>
            {name && <div style={{ fontSize: 34, color: C.accent }}>{name}</div>}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: name ? (long ? 64 : 84) : 120, lineHeight: 1.05, letterSpacing: "-0.035em" }}>{title}</div>
              <div style={{ marginTop: 26, fontSize: 34, lineHeight: 1.35, color: C.text2 }}>{subtitle}</div>
            </div>
          </div>
          {src && <img src={src} alt="" width={420} height={294} style={{ borderRadius: 18, objectFit: "cover" }} />}
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Newsreader", data: font, style: "normal", weight: 400 }] },
  );
}
