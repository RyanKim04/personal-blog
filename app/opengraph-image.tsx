import { site } from "@/content/site";
import { shareImage } from "@/lib/share-image";

export { size, contentType } from "@/lib/share-image";
export const alt = `${site.name}. ${site.profile.bio}`;

export default function Image() {
  return shareImage({ title: site.name, subtitle: site.profile.bio });
}
