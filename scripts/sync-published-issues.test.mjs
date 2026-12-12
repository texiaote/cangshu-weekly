import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { formatIssueLabel, issueSegment, normalizeIssues, parseIssueSegment } from "../src/data/issue-rules.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const script = join(root, "scripts/sync-published-issues.mjs");
const SUMMARY = "这是同步示例里的梳理，用来和占位文字区分开。";

function entry(title, sourceUrl, sourceName) {
  return { title, summary: SUMMARY, sourceUrl, sourceName };
}

function run(args) {
  return spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: "utf8" });
}

function tempOut() {
  return join(mkdtempSync(join(tmpdir(), "cangshu-sync-")), "published.json");
}

function syncFixture(name) {
  const out = tempOut();
  const result = run([
    `scripts/fixtures/${name}/issues.json`,
    `scripts/fixtures/${name}/entries.json`,
    "--out",
    out,
  ]);
  return { out, result };
}

function writePair(issues, entries) {
  const dir = mkdtempSync(join(tmpdir(), "cangshu-sync-"));
  const issuesPath = join(dir, "issues.json");
  const entriesPath = join(dir, "entries.json");
  writeFileSync(issuesPath, JSON.stringify(issues));
  writeFileSync(entriesPath, JSON.stringify(entries));
  return { dir, issuesPath, entriesPath };
}

test("已发布的 Notion 导出按分类顺序和条目顺序写入", () => {
  const { out, result } = syncFixture("published");
  assert.equal(result.status, 0, result.stderr);
  const data = JSON.parse(readFileSync(out, "utf8"));
  assert.deepEqual(data, {
    issues: [
      {
        number: 4,
        date: "2026-12-07",
        intro: "这一期的示例导读，用来确认网站能显示同步后的内容。模型按顺序排列。",
        entries: {
          news: [
            entry("示例：先排的模型", "https://example.com/model-early", "先排模型笔记"),
            entry("示例：后排的模型", "https://example.com/model-late", "后排模型笔记"),
          ],
          tools: [entry("示例：一个开发工具", "https://example.com/dev", "工具笔记")],
          practice: [entry("示例：一篇论文", "https://example.com/research", "论文笔记")],
          reads: [
            entry("示例：一家公司", "https://example.com/industry", "公司笔记"),
            entry("示例：一篇长文", "https://example.com/opinion", "长文笔记"),
          ],
        },
      },
      {
        number: 3,
        date: "2026-11-30",
        intro: "这是较早一期的示例导读。首页往期和归档会列出它。",
        entries: {
          tools: [entry("示例：上一期的工具", "https://example.com/prev-dev", "往期工具笔记")],
        },
      },
    ],
  });
  assert.deepEqual(Object.keys(data.issues[0].entries), ["news", "tools", "practice", "reads"]);
  assert.equal(existsSync(`${out}.${process.pid}.tmp`), false);
  assert.equal(readdirSync(join(out, "..")).some((name) => name.endsWith(".tmp")), false);
});

test("扁平 JSON 同样保留分类顺序和条目顺序", () => {
  const { out, result } = syncFixture("published-flat");
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(readFileSync(out, "utf8")), {
    issues: [
      {
        number: 1,
        date: "2026-12-14",
        intro: "扁平 JSON 也能同步。",
        entries: {
          news: [
            {
              title: "前一条模型",
              summary: "顺序数字更小，排在前面。",
              sourceUrl: "https://example.com/flat-model-1",
              sourceName: "扁平模型",
            },
            {
              title: "后一条模型",
              summary: "顺序数字更大，排在后面。",
              sourceUrl: "https://example.com/flat-model-2",
              sourceName: "扁平模型",
            },
          ],
          tools: [
            {
              title: "一条工具",
              summary: "开发分类排在模型后面。",
              sourceUrl: "https://example.com/flat-dev",
              sourceName: "扁平工具",
            },
          ],
        },
      },
    ],
  });
});

test("草稿整期跳过，不合格的草稿内容不会挡住已发布的期", () => {
  const { out, result } = syncFixture("with-drafts");
  assert.equal(result.status, 0, result.stderr);
  const data = JSON.parse(readFileSync(out, "utf8"));
  assert.deepEqual(
    data.issues.map((issue) => issue.number),
    [2],
  );
  const text = JSON.stringify(data);
  assert.equal(text.includes("草稿不应出现"), false);
  assert.equal(text.includes("这份草稿条目也不应出现"), false);
  assert.equal(text.includes("草稿"), false);
  assert.equal(data.issues[0].entries.reads[0].title, "过滤后保留的条目");
});

test("来源链接不是 https 时报错，并且不改已有输出", () => {
  const out = tempOut();
  const original = '{"issues":[{"sentinel":true}]}\n';
  writeFileSync(out, original);
  const result = run([
    "scripts/fixtures/invalid-url/issues.json",
    "scripts/fixtures/invalid-url/entries.json",
    "--out",
    out,
  ]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /第 6 期有条目缺少标题、梳理、来源名或 https 来源链接/);
  assert.equal(readFileSync(out, "utf8"), original);
  assert.equal(readdirSync(join(out, "..")).some((name) => name.endsWith(".tmp")), false);
});

test("只有草稿时写出空列表", () => {
  const { dir, issuesPath, entriesPath } = writePair(
    {
      results: [
        {
          object: "page",
          id: "draft-1",
          properties: {
            状态: { select: { name: " 草稿 " } },
            期号: { number: null },
            导读: { rich_text: [] },
          },
        },
      ],
      has_more: false,
    },
    { results: [], has_more: false },
  );
  const out = join(dir, "out.json");
  const result = run([issuesPath, entriesPath, "--out", out]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(out, "utf8"), '{\n  "issues": []\n}\n');
});

test("带横线和不带横线的 Notion id 能对上", () => {
  const issueId = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
  const entryId = "B1B2C3D4E5F67890ABCDEF1234567890";
  const { dir, issuesPath, entriesPath } = writePair(
    [
      {
        id: issueId,
        期号: 8,
        日期: "2026-12-01",
        导读: "同一条页面。",
        状态: "已发布",
        条目: [entryId],
      },
    ],
    [
      {
        id: "b1b2c3d4-e5f6-7890-abcd-ef1234567890",
        标题: "能对上的条目",
        所属期: ["a1b2c3d4e5f67890abcdef1234567890"],
        分类: "教程与实践",
        顺序: 1,
        梳理: "id 写法不同。",
        来源链接: "https://example.com/uuid",
        来源名: "uuid",
      },
    ],
  );
  const out = join(dir, "out.json");
  const result = run([issuesPath, entriesPath, "--out", out]);
  assert.equal(result.status, 0, result.stderr);
  const data = JSON.parse(readFileSync(out, "utf8"));
  assert.equal(data.issues[0].entries.practice[0].title, "能对上的条目");
});

test("不合格的数据会说明原因，并且不创建输出文件", () => {
  const cases = [
    {
      name: "期号重复",
      issues: [
        { id: "a", 期号: 1, 日期: "2026-12-01", 导读: "甲", 状态: "已发布", 条目: ["e1"] },
        { id: "b", 期号: 1, 日期: "2026-12-02", 导读: "乙", 状态: "已发布", 条目: ["e2"] },
      ],
      entries: [flatEntry("e1", "a"), flatEntry("e2", "b")],
      pattern: /期号重复：1/,
    },
    {
      name: "缺少导读",
      issues: [{ id: "a", 期号: 1, 日期: "2026-12-01", 导读: "  ", 状态: "已发布", 条目: ["e1"] }],
      entries: [flatEntry("e1", "a")],
      pattern: /第 1 期缺少导读/,
    },
    {
      name: "未知分类",
      issues: [{ id: "a", 期号: 1, 日期: "2026-12-01", 导读: "甲", 状态: "已发布", 条目: ["e1"] }],
      entries: [flatEntry("e1", "a", { 分类: "闲聊" })],
      pattern: /第 1 期有未知分类：闲聊/,
    },
    {
      name: "没有条目",
      issues: [{ id: "a", 期号: 1, 日期: "2026-12-01", 导读: "甲", 状态: "已发布", 条目: [] }],
      entries: [],
      pattern: /第 1 期没有任何条目/,
    },
    {
      name: "顺序重复",
      issues: [{ id: "a", 期号: 1, 日期: "2026-12-01", 导读: "甲", 状态: "已发布", 条目: ["e1", "e2"] }],
      entries: [flatEntry("e1", "a", { 顺序: 1 }), flatEntry("e2", "a", { 标题: "另一条", 顺序: 1 })],
      pattern: /第 1 期的「本周大事」里有重复的顺序：1/,
    },
    {
      name: "状态无法识别",
      issues: [{ id: "a", 期号: 1, 日期: "2026-12-01", 导读: "甲", 状态: "待审核", 条目: ["e1"] }],
      entries: [flatEntry("e1", "a")],
      pattern: /状态无法识别：待审核/,
    },
    {
      name: "日期格式",
      issues: [{ id: "a", 期号: 1, 日期: "2026/12/01", 导读: "甲", 状态: "已发布", 条目: ["e1"] }],
      entries: [flatEntry("e1", "a")],
      pattern: /第 1 期的日期需要是 YYYY-MM-DD/,
    },
    {
      name: "关系不一致",
      issues: [{ id: "a", 期号: 1, 日期: "2026-12-01", 导读: "甲", 状态: "已发布", 条目: [] }],
      entries: [flatEntry("e1", "a")],
      pattern: /条目」关系和条目库的「所属期」不一致/,
    },
    {
      name: "导出不完整",
      issues: { results: [], has_more: true },
      entries: [],
      pattern: /期数导出不完整：has_more 为 true/,
    },
  ];

  for (const sample of cases) {
    const { dir, issuesPath, entriesPath } = writePair(sample.issues, sample.entries);
    const out = join(dir, "out.json");
    const result = run([issuesPath, entriesPath, "--out", out]);
    assert.notEqual(result.status, 0, sample.name);
    assert.match(result.stderr, sample.pattern, `${sample.name}: ${result.stderr}`);
    assert.equal(existsSync(out), false, sample.name);
  }
});

test("缺少参数时说明用法", () => {
  const result = run([]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /用法：npm run sync:issues/);
});

test("校验规则拒绝空标题、非 https 链接、未知分类和重复期号", () => {
  const valid = {
    number: 1,
    date: "2026-12-01",
    intro: " 导读 ",
    entries: {
      news: [
        {
          title: " 标题 ",
          summary: " 梳理 ",
          sourceUrl: " https://example.com/a ",
          sourceName: " 来源 ",
          image: " /issues/1/news-1.png ",
        },
      ],
    },
  };
  const [normalized] = normalizeIssues([valid], "已发布数据");
  assert.equal(normalized.intro, "导读");
  assert.deepEqual(normalized.entries.news[0], {
    title: "标题",
    summary: "梳理",
    sourceUrl: "https://example.com/a",
    sourceName: "来源",
    image: "/issues/1/news-1.png",
  });

  assert.throws(
    () =>
      normalizeIssues(
        [
          {
            ...valid,
            entries: {
              news: [{ title: "", summary: "梳理", sourceUrl: "https://example.com", sourceName: "来源" }],
            },
          },
        ],
        "已发布数据",
      ),
    /缺少标题、梳理、来源名或 https 来源链接/,
  );
  assert.throws(
    () =>
      normalizeIssues(
        [
          {
            ...valid,
            entries: {
              news: [{ title: "标题", summary: "梳理", sourceUrl: "http://example.com", sourceName: "来源" }],
            },
          },
        ],
        "已发布数据",
      ),
    /https 来源链接/,
  );
  assert.throws(() => normalizeIssues([{ ...valid, entries: { extra: [] } }], "已发布数据"), /未知分类：extra/);
  assert.throws(() => normalizeIssues([{ ...valid, entries: { models: valid.entries.news } }], "已发布数据"), /未知分类：models/);
  assert.throws(
    () => normalizeIssues([{ ...valid, cover: "https://example.com/cover.png" }], "已发布数据"),
    /第 1 期的封面路径无效/,
  );
  const [withoutImages] = normalizeIssues([{ ...valid, cover: "  ", entries: { news: [{ ...valid.entries.news[0], image: "" }] } }], "已发布数据");
  assert.equal("cover" in withoutImages, false);
  assert.equal("image" in withoutImages.entries.news[0], false);
  assert.throws(
    () => normalizeIssues([valid, { ...valid, intro: "另一期" }], "已发布数据"),
    /已发布数据的期号重复：1/,
  );
  assert.deepEqual(
    normalizeIssues(
      [
        { ...valid, number: 2 },
        { ...valid, number: 5, intro: "更新" },
      ],
      "已发布数据",
    ).map((issue) => issue.number),
    [5, 2],
  );
});

test("封面和配图路径会写入，空路径省略，外链路径失败", () => {
  const issue = {
    id: "issue-img",
    期号: 4,
    日期: "2026-12-07",
    导读: "这一期有封面。",
    状态: "已发布",
    封面: { rich_text: [{ plain_text: " /issues/4/cover.png " }] },
    条目: ["with-image", "without-image"],
  };
  const withImage = flatEntry("with-image", "issue-img", {
    标题: "有配图",
    顺序: 1,
    配图: { url: "/issues/4/news-1.png" },
  });
  const withoutImage = flatEntry("without-image", "issue-img", {
    标题: "没有配图",
    顺序: 2,
    配图: "   ",
  });
  const { dir, issuesPath, entriesPath } = writePair([issue], [withImage, withoutImage]);
  const out = join(dir, "out.json");
  const result = run([issuesPath, entriesPath, "--out", out]);
  assert.equal(result.status, 0, result.stderr);
  const data = JSON.parse(readFileSync(out, "utf8"));
  assert.equal(data.issues[0].cover, "/issues/4/cover.png");
  assert.equal(data.issues[0].entries.news[0].image, "/issues/4/news-1.png");
  assert.equal("image" in data.issues[0].entries.news[1], false);

  const bad = writePair([{ ...issue, 封面: "https://example.com/cover.png" }], [withImage, withoutImage]);
  const badOut = join(bad.dir, "out.json");
  const failed = run([bad.issuesPath, bad.entriesPath, "--out", badOut]);
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /第 4 期的封面路径无效/);
  assert.equal(existsSync(badOut), false);
});

test("期号 0 可以通过校验，负数和非整数仍然无效", () => {
  const issue = normalizeIssues([sampleIssue(0)], "已发布数据")[0];
  assert.equal(issue.number, 0);
  assert.throws(() => normalizeIssues([sampleIssue(-1)], "已发布数据"), /期号无效：-1/);
  assert.throws(() => normalizeIssues([sampleIssue(1.5)], "已发布数据"), /期号无效：1.5/);
  assert.throws(() => normalizeIssues([sampleIssue(0), sampleIssue(0)], "已发布数据"), /期号重复：0/);
});

test("期号 0 显示为第 00 期，地址段是 00，其他期号不变", () => {
  assert.equal(formatIssueLabel(0), "第 00 期");
  assert.equal(formatIssueLabel(1), "第 1 期");
  assert.equal(formatIssueLabel(12), "第 12 期");
  assert.equal(issueSegment(0), "00");
  assert.equal(issueSegment(1), "1");
  assert.equal(issueSegment(12), "12");
});

test("单期地址接受 00 和 0，不把前导零当成其他期号", () => {
  assert.equal(parseIssueSegment("00"), 0);
  assert.equal(parseIssueSegment("0"), 0);
  assert.equal(parseIssueSegment("1"), 1);
  assert.equal(parseIssueSegment("12"), 12);
  assert.equal(parseIssueSegment("01"), null);
  assert.equal(parseIssueSegment("001"), null);
  assert.equal(parseIssueSegment(""), null);
});

test("同步接受期号 0，缺少导读时说第 00 期", () => {
  const published = writePair(
    [{ id: "a", 期号: 0, 日期: "2026-12-12", 导读: "测试期导读。", 状态: "已发布", 条目: ["e1"] }],
    [flatEntry("e1", "a", { 标题: "测试条目" })],
  );
  const out = join(published.dir, "out.json");
  const result = run([published.issuesPath, published.entriesPath, "--out", out]);
  assert.equal(result.status, 0, result.stderr);
  const data = JSON.parse(readFileSync(out, "utf8"));
  assert.equal(data.issues[0].number, 0);
  assert.equal(data.issues[0].entries.news[0].title, "测试条目");

  const invalid = writePair(
    [{ id: "a", 期号: 0, 日期: "2026-12-12", 导读: "  ", 状态: "已发布", 条目: ["e1"] }],
    [flatEntry("e1", "a")],
  );
  const invalidOut = join(invalid.dir, "out.json");
  const failed = run([invalid.issuesPath, invalid.entriesPath, "--out", invalidOut]);
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /第 00 期缺少导读/);
  assert.doesNotMatch(failed.stderr, /第 0 期/);
  assert.equal(existsSync(invalidOut), false);
});

test("同步仍然拒绝负数期号", () => {
  const { dir, issuesPath, entriesPath } = writePair(
    [{ id: "a", 期号: -1, 日期: "2026-12-12", 导读: "甲", 状态: "已发布", 条目: ["e1"] }],
    [flatEntry("e1", "a")],
  );
  const out = join(dir, "out.json");
  const result = run([issuesPath, entriesPath, "--out", out]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /期号无效：-1/);
  assert.equal(existsSync(out), false);
});

test("已发布的第 00 期原文能通过校验且不被改写", () => {
  const raw = JSON.parse(readFileSync(join(root, "src/data/published-issues.json"), "utf8"));
  const normalized = normalizeIssues(raw.issues, "已发布数据");
  assert.equal(normalized.length, 1);
  assert.deepEqual(normalized[0], raw.issues[0]);
  assert.equal(formatIssueLabel(normalized[0].number), "第 00 期");
  assert.equal(issueSegment(normalized[0].number), "00");
});

function sampleIssue(number) {
  return {
    number,
    date: "2026-12-12",
    intro: "导读",
    entries: {
      news: [
        {
          title: "标题",
          summary: "梳理",
          sourceUrl: "https://example.com/a",
          sourceName: "来源",
        },
      ],
    },
  };
}

function flatEntry(id, issueId, overrides = {}) {
  return {
    id,
    标题: "一条",
    所属期: [issueId],
    分类: "本周大事",
    顺序: 1,
    梳理: "梳理",
    来源链接: "https://example.com/item",
    来源名: "来源",
    ...overrides,
  };
}
