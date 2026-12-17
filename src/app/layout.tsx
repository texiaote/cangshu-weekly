import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SvgSprite } from "@/components/svg-sprite";

// 与 src/data/notion-source.mjs 的 NOTION_REVALIDATE_SECONDS 保持一致。
export const revalidate = 60;

export const metadata: Metadata = {
  title: {
    default: "仓鼠周刊",
    template: "%s · 仓鼠周刊",
  },
  description: "每周整理 AI 与科技的见闻",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="stylesheet" href="/style.css" />
      </head>
      <body>
        <SvgSprite />
        {children}
      </body>
    </html>
  );
}
