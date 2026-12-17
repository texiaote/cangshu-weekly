import assert from "node:assert/strict";
import test from "node:test";
import {
  FALLBACK_CATEGORIES,
  categoryRoute,
  categoryWash,
  chooseCategories,
} from "./category-catalog.mjs";
import { normalizeIssues } from "./issue-rules.mjs";
import { buildPublishedIssues, parseCategoryCatalog } from "./notion-pages.mjs";

const entry = {
  title: "标题",
  summary: "梳理",
  sourceUrl: "https://example.com/a",
  sourceName: "来源",
};

test("读不到栏目时仍是原来的四个栏目", () => {
  assert.deepEqual(
    chooseCategories("local-after-empty-notion", undefined).map((category) => category.name),
    ["本周大事", "好用工具", "教程与实践", "深度阅读"],
  );
  assert.equal(chooseCategories("notion", undefined), FALLBACK_CATEGORIES);
  assert.equal(chooseCategories("notion", []), FALLBACK_CATEGORIES);
  assert.equal(
    chooseCategories("local-after-notion-error", [
      { slug: "made-up", name: "临时栏目", description: "", iconId: "i-news", color: "#123456" },
    ]),
    FALLBACK_CATEGORIES,
  );
});

test("栏目名称和颜色来自数据，不限于固定名单", () => {
  const parsed = parseCategoryCatalog([
    {
      id: "cat-late",
      名称: "临时起的名字",
      标识: "Made-Up",
      顺序: 2,
      颜色: "#ABCDEF",
      旧标识: "news, old-name",
    },
    {
      id: "cat-early",
      名称: "另一个新栏目",
      标识: "other-one",
      顺序: 1,
      说明: "一行说明",
      颜色: "#123456",
      图标: "i-reads",
    },
  ]);
  assert.equal(parsed.ok, true);
  assert.deepEqual(
    parsed.categories.map((category) => [category.slug, category.name, category.iconId, category.color]),
    [
      ["other-one", "另一个新栏目", "i-reads", "#123456"],
      ["made-up", "临时起的名字", "i-tools", "#abcdef"],
    ],
  );
  assert.equal(parsed.categories[0].description, "一行说明");
  assert.deepEqual(parsed.categories[1].aliases, ["news", "old-name"]);
  assert.deepEqual(categoryRoute(parsed.categories, "news"), {
    kind: "redirect",
    href: "/categories/made-up/",
  });
  assert.equal(categoryRoute(parsed.categories, "other-one").kind, "match");
  assert.deepEqual(categoryRoute(parsed.categories, "tools"), { kind: "redirect", href: "/categories/" });
  assert.equal(categoryRoute(FALLBACK_CATEGORIES, "tools").kind, "match");
  assert.equal(categoryRoute(FALLBACK_CATEGORIES, "models").href, "/categories/");
  assert.equal(categoryRoute(FALLBACK_CATEGORIES, "missing"), null);
});

test("栏目库不合格时整库不用", () => {
  assert.equal(parseCategoryCatalog([]).reason, "empty");
  assert.match(parseCategoryCatalog([{ id: "cat-1", 名称: "甲", 标识: "a", 顺序: 1, 颜色: "orange" }]).message, /颜色/);
  assert.match(
    parseCategoryCatalog([
      { id: "cat-1", 名称: "甲", 标识: "same", 顺序: 1, 颜色: "#112233" },
      { id: "cat-2", 名称: "乙", 标识: "same", 顺序: 2, 颜色: "#445566" },
    ]).message,
    /标识重复/,
  );
  assert.match(
    parseCategoryCatalog([
      { id: "cat-1", 名称: "甲", 标识: "alpha", 顺序: 1, 颜色: "#112233", 图标: "i-spark" },
    ]).message,
    /图标无法识别/,
  );
});

test("条目归属跟着所属栏目，旧的分类单选不再决定栏目", () => {
  const catalog = parseCategoryCatalog([
    { id: "cat-1", 名称: "临时起的名字", 标识: "made-up", 顺序: 1, 颜色: "#123456" },
  ]);
  const issues = [
    {
      id: "issue-1",
      期号: 0,
      日期: "2026-12-12",
      导读: "导读",
      状态: "已发布",
      条目: ["entry-1"],
    },
  ];
  const entries = [
    {
      id: "entry-1",
      标题: "一条",
      所属期: ["issue-1"],
      所属栏目: ["cat-1"],
      分类: "不存在的旧分类",
      顺序: 1,
      梳理: "梳理",
      来源链接: "https://example.com/a",
      来源名: "来源",
    },
  ];
  const built = buildPublishedIssues(issues, entries, catalog.categories);
  assert.equal(built[0].entries["made-up"][0].title, "一条");
  assert.equal(built[0].entries.news, undefined);
});

test("回退数据仍只接受原来的四个分类，显式传入的标识则可以是新的", () => {
  const issue = {
    number: 1,
    date: "2026-12-12",
    intro: "导读",
    entries: { "made-up": [entry] },
  };
  assert.throws(() => normalizeIssues([issue], "已发布数据"), /未知分类：made-up/);
  const [normalized] = normalizeIssues([issue], "已发布数据", ["made-up"]);
  assert.equal(normalized.entries["made-up"][0].title, "标题");
});

test("栏目颜色换成现有水彩条用的浅色", () => {
  assert.equal(categoryWash("#E58A4A"), "rgba(243, 202, 174, 0.85)");
  assert.equal(categoryWash("nope"), "rgba(182, 166, 224, 0.85)");
});

test("Notion 栏目只有在来源是 Notion 时才替换回退栏目", () => {
  const notionCategories = [
    { slug: "made-up", name: "临时起的名字", description: "说明", iconId: "i-practice", color: "#123456" },
  ];
  assert.equal(chooseCategories("notion", notionCategories)[0].name, "临时起的名字");
  assert.equal(chooseCategories("notion", [{ slug: "bad slug", name: "坏", description: "", iconId: "i-news", color: "#123456" }]), FALLBACK_CATEGORIES);
});
