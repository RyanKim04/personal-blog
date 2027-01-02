// Site-wide content (SPEC §3).
// Site images live in content/assets/ and go through next/image (resized, modern formats).
import avatar from "./assets/avatar.jpg";

export const site = {
  name: "Ryan Kim",
  url: "https://ryankim-blog.vercel.app", // used in link previews; change it with the domain
  // Ordered; `id` must match a post's `category` frontmatter. Add one when its first post is ready.
  categories: [
    { id: "ML Fundamentals", label: "ML Fundamentals" },
  ],
  profile: {
    name: "Ryan Kim",
    bio: "Mathematics student at the University of Waterloo.",
    avatar,
    // Shown on the home page and at the end of every post. Hidden while empty.
    email: "ryankimhs2004@gmail.com",
    links: [
      { label: "GitHub", href: "https://github.com/RyanKim04" },
      { label: "LinkedIn", href: "https://www.linkedin.com/in/ryan-hs-kim/" },
    ],
    experience: [
      { role: "Data Scientist", org: "Wealthsimple · Co-op", years: "2027" },
      { role: "Data Analyst", org: "Super.com · Co-op", years: "2026" },
      { role: "Data Analyst", org: "HOOPP · Co-op", years: "2024–2025" },
    ],
    education: [{ role: "BMath, Statistics", org: "University of Waterloo", years: "2022–2027" }],
  },
};
