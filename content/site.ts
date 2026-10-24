// Site-wide content. Fill the [bracketed] placeholders before launch (SPEC §3).
// Site images live in content/assets/ and go through next/image (resized, modern formats).
import avatar from "./assets/avatar.jpg";
import cover from "./assets/cover.jpg";

export const site = {
  name: "Ryan Kim",
  cover, // home cover band photo
  // Ordered; `id` must match a post's `category` frontmatter.
  categories: [
    { id: "Statistics", label: "Statistics" },
    { id: "Machine learning", label: "Machine learning" },
    { id: "Essay", label: "Essays" },
  ],
  profile: {
    name: "Ryan Kim",
    bio: "[One or two lines on what you work on and what you write about.]",
    avatar,
    email: "[email@example.com]",
    links: [
      { label: "GitHub", href: "#" },
      { label: "LinkedIn", href: "#" },
    ],
    experience: [
      { role: "[Role]", org: "[Company]", years: "[2024–now]" },
      { role: "[Role]", org: "[Company]", years: "[2022–24]" },
    ],
    education: [{ role: "[Degree]", org: "[School]", years: "[2022]" }],
  },
} as const;
