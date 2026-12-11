import type { Entry, Issue } from "@/data/types";

/**
 * 占位周刊。期号、日期和分类分布是假的，用来把页面跑起来。
 * 正文沿用设计稿里的占位句，避免被当成已经发布的内容。
 * published-issues.json 里没有已发布的期时，issues.ts 会回退到这里。
 */

const SUMMARY =
  "这里是两三句梳理的占位文字，用来展示条目正文的长度和行距。这里是第二句占位文字。";

const LATEST_INTRO =
  "这里是本期导读的占位文字，用两三句话概括这一期的主要内容。这里是第二句导读占位文字，这里是第三句。";

function entry(title: string): Entry {
  return {
    title,
    summary: SUMMARY,
    sourceUrl: "https://example.com",
    sourceName: "example.com",
  };
}

function pastIntro(number: number): string {
  return `这里是导读一句话的占位文字。这里是第 ${number} 期的第二句导读占位文字，这里是第三句。`;
}

export const placeholderIssues: Issue[] = [
  {
    number: 12,
    date: "2026-12-07",
    intro: LATEST_INTRO,
    entries: {
      models: [entry("示例条目标题（一）"), entry("示例条目标题（二）")],
      dev: [entry("示例条目标题（三）"), entry("示例条目标题（四）")],
      research: [entry("示例条目标题（五）")],
      industry: [entry("示例条目标题（六）")],
      opinion: [entry("示例条目标题（七）")],
    },
  },
  {
    number: 11,
    date: "2026-11-30",
    intro: pastIntro(11),
    entries: {
      models: [entry("示例条目标题（三）")],
      dev: [entry("占位开发条目（11）")],
      research: [entry("占位研究条目（11）")],
      opinion: [entry("占位观点条目（11）")],
    },
  },
  {
    number: 10,
    date: "2026-11-23",
    intro: pastIntro(10),
    entries: {
      models: [entry("示例条目标题（四）"), entry("示例条目标题（五）")],
      dev: [entry("占位开发条目（10）")],
      industry: [entry("占位行业条目（10）")],
    },
  },
  {
    number: 9,
    date: "2026-11-16",
    intro: pastIntro(9),
    entries: {
      dev: [entry("占位开发条目（9）")],
      research: [entry("占位研究条目（9）")],
      industry: [entry("占位行业条目（9）")],
      opinion: [entry("占位观点条目（9）")],
    },
  },
  {
    number: 8,
    date: "2026-11-09",
    intro: pastIntro(8),
    entries: {
      dev: [entry("占位开发条目（8）")],
      research: [entry("占位研究条目（8）")],
      opinion: [entry("占位观点条目（8）")],
    },
  },
  {
    number: 7,
    date: "2026-11-02",
    intro: pastIntro(7),
    entries: {
      dev: [entry("占位开发条目（7）")],
      industry: [entry("占位行业条目（7）")],
    },
  },
];
