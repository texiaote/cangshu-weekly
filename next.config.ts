import type { NextConfig } from "next";

// 与 src/data/categories.ts 的 LEGACY_CATEGORY_SLUGS 保持一致。
const LEGACY_CATEGORY_SLUGS = ["models", "dev", "research", "industry", "opinion"];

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
