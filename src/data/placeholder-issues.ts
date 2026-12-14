import type { Entry, Issue } from "@/data/types";

/**
 * 占位周刊。期号、日期和分类分布是假的，用来把页面跑起来。
 * 正文沿用设计稿里的占位句，避免被当成已经发布的内容。
 * 最新一期按设计稿放了封面和部分条目配图。
 * Notion 和 published-issues.json 都没有可显示的期时，issues.ts 会回退到这里。
 */

const SUMMARY =
  "这里是两三句梳理的占位文字，用来展示条目正文的长度和行距。这里是第二句占位文字。";

const LATEST_INTRO =
  "这里是本期导读的占位文字，用两三句话概括这一期的主要内容。这里是第二句导读占位文字，这里是第三句。";

function entry(title: string, image?: string): Entry {
  const item: Entry = {
    title,
    summary: SUMMARY,
    sourceUrl: "https://example.com",
    sourceName: "example.com",
  };
  if (image) item.image = image;
  return item;
}

function pastIntro(number: number): string {
  return `这里是导读一句话的占位文字。这里是第 ${number} 期的第二句导读占位文字，这里是第三句。`;
}

export const placeholderIssues: Issue[] = [
  {
    number: 12,
    date: "2026-12-07",
    intro: LATEST_INTRO,
    cover: "/issues/12/cover.png",
    entries: {
      news: [entry("示例条目标题（一）", "/issues/12/news-1.png"), entry("示例条目标题（二）")],
      tools: [entry("示例条目标题（三）", "/issues/12/tools-1.png"), entry("示例条目标题（四）")],
      practice: [entry("示例条目标题（五）", "/issues/12/practice-1.png"), entry("示例条目标题（六）")],
      reads: [entry("示例条目标题（七）", "/issues/12/reads-1.png")],
    },
  },
  {
    number: 11,
    date: "2026-11-30",
    intro: pastIntro(11),
    entries: {
      news: [entry("示例条目标题（三）")],
      tools: [entry("占位开发条目（11）", "/issues/11/tools-1.png")],
      practice: [entry("占位研究条目（11）")],
      reads: [entry("占位观点条目（11）")],
    },
  },
  {
    number: 10,
    date: "2026-11-23",
    intro: pastIntro(10),
    entries: {
      news: [entry("示例条目标题（四）")],
      tools: [entry("示例条目标题（五）"), entry("占位开发条目（10）", "/issues/10/tools-2.png")],
      practice: [entry("占位行业条目（10）")],
    },
  },
  {
    number: 9,
    date: "2026-11-16",
    intro: pastIntro(9),
    entries: {
      news: [entry("占位行业条目（9）")],
      tools: [entry("占位开发条目（9）")],
      practice: [entry("占位研究条目（9）")],
      reads: [entry("占位观点条目（9）")],
    },
  },
  {
    number: 8,
    date: "2026-11-09",
    intro: pastIntro(8),
    entries: {
      tools: [entry("占位开发条目（8）")],
      practice: [entry("占位研究条目（8）")],
      reads: [entry("占位观点条目（8）")],
    },
  },
  {
    number: 7,
    date: "2026-11-02",
    intro: pastIntro(7),
    entries: {
      news: [entry("占位行业条目（7）")],
      tools: [entry("占位开发条目（7）")],
    },
  },
];
