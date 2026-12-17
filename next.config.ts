import type { NextConfig } from "next";
import { LEGACY_CATEGORY_SLUGS } from "./src/data/category-catalog.mjs";

const nextConfig: NextConfig = {
  trailingSlash: true,
  async redirects() {
    return [
      ...LEGACY_CATEGORY_SLUGS.map((slug) => ({
        source: `/categories/${slug}`,
        destination: "/categories/",
        permanent: true,
      })),
      {
        source: "/issues/0",
        destination: "/issues/00/",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
