import type { MetadataRoute } from "next";

/** Lets people install the website on a phone as an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Vhudzulo", short_name: "Vhudzulo", description: "Find a Place. Discover a Community.",
    start_url: "/", display: "standalone", background_color: "#f4f4f6", theme_color: "#17312d",
    icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png", purpose: "any" as const })),
  };
}
