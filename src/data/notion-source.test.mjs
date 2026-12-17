import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { normalizeIssues } from "./issue-rules.mjs";
import {
  COVER_FILE_PROPERTY,
  DEFAULT_ENTRIES_DATA_SOURCE_ID,
  DEFAULT_ISSUES_DATA_SOURCE_ID,
  ENTRIES_DATABASE_ID,
  ENTRY_FILE_PROPERTY,
  ISSUES_DATABASE_ID,
  NOTION_REVALIDATE_SECONDS,
  NOTION_VERSION,
  notionImagePath,
  readPublishedIssuesFromNotion,
  readServerEnv,
  resolveNotionImageUrl,
  selectIssueSource,
} from "./notion-source.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const TOKEN = "secret-notion-token";

function fixture(name, file) {
  return JSON.parse(readFileSync(join(root, "scripts/fixtures", name, file), "utf8"));
}

function localIssues() {
  return JSON.parse(readFileSync(join(root, "src/data/published-issues.json"), "utf8")).issues;
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function textProperty(value) {
  return { type: "rich_text", rich_text: [{ type: "text", plain_text: value }] };
}

function notionIssue({ id, number, status = "已发布", entryIds, cover, coverFile }) {
  const properties = {
    标题: { type: "title", title: [{ type: "text", plain_text: `第 ${number} 期` }] },
    期号: { type: "number", number },
    日期: { type: "date", date: { start: "2026-12-14" } },
    导读: textProperty("这一期的导读。"),
    状态: { type: "select", select: { name: status } },
    条目: { type: "relation", relation: entryIds.map((entryId) => ({ id: entryId })) },
  };
  if (cover != null) properties["封面"] = textProperty(cover);
  if (coverFile) properties[COVER_FILE_PROPERTY] = coverFile;
  return { object: "page", id, properties };
}

function notionEntry({ id, issueId, title, order = 1, image, imageFile, sourceUrl = "https://example.com/post", categoryId }) {
  const properties = {
    标题: { type: "title", title: [{ type: "text", plain_text: title }] },
    所属期: { type: "relation", relation: [{ id: issueId }] },
    分类: { type: "select", select: { name: "本周大事" } },
    顺序: { type: "number", number: order },
    梳理: textProperty("这一条的梳理。"),
    来源链接: { type: "url", url: sourceUrl },
    来源名: textProperty("示例来源"),
  };
  if (image != null) properties["配图"] = textProperty(image);
  if (imageFile) properties[ENTRY_FILE_PROPERTY] = imageFile;
  if (categoryId) properties["所属栏目"] = { type: "relation", relation: [{ id: categoryId }] };
  return { object: "page", id, properties };
}

function fileProperty(url) {
  return {
    type: "files",
    files: [{ name: "pic.png", type: "file", file: { url, expiry_time: "2026-12-14T12:00:00.000Z" } }],
  };
}

function createFetch(handler) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const call = { url: String(url), init };
    calls.push(call);
    return handler(call, calls.length);
  };
  return { fetchImpl, calls };
}

function queryResponses({ issues, entries }) {
  return createFetch((call) => {
    if (call.url.includes(`/data_sources/${DEFAULT_ISSUES_DATA_SOURCE_ID}/query`)) return jsonResponse(issues);
    if (call.url.includes(`/data_sources/${DEFAULT_ENTRIES_DATA_SOURCE_ID}/query`)) return jsonResponse(entries);
    throw new Error(`未预期的请求：${call.url}`);
  });
}

function placeholderIssue() {
  return {
    number: 7,
    date: "2026-01-01",
    intro: "占位导读",
    entries: {
      news: [{ title: "占位条目", summary: "占位梳理", sourceUrl: "https://example.com/placeholder", sourceName: "占位来源" }],
    },
  };
}

test("只保留已发布的期，草稿期和草稿条目都不会出现", async () => {
  const { fetchImpl, calls } = queryResponses({
    issues: fixture("with-drafts", "issues.json"),
    entries: fixture("with-drafts", "entries.json"),
  });
  const logs = [];
  const result = await readPublishedIssuesFromNotion({ token: TOKEN, fetchImpl, log: (message) => logs.push(message) });
  assert.equal(result.ok, true);
  assert.deepEqual(
    result.issues.map((issue) => issue.number),
    [2],
  );
  const serialized = JSON.stringify(result);
  assert.match(serialized, /过滤后保留的条目/);
  assert.equal(serialized.includes("草稿不应出现"), false);
  assert.equal(serialized.includes("这份草稿条目也不应出现"), false);
  assert.equal(serialized.includes("第 9 期"), false);
  assert.equal(serialized.includes(TOKEN), false);

  const issueCall = calls.find((call) => call.url.includes(DEFAULT_ISSUES_DATA_SOURCE_ID));
  const issueBody = JSON.parse(issueCall.init.body);
  assert.deepEqual(issueBody.filter, { property: "状态", select: { equals: "已发布" } });
  assert.equal(issueCall.init.headers.Authorization, `Bearer ${TOKEN}`);
  assert.equal(issueCall.init.headers["Notion-Version"], NOTION_VERSION);
  assert.equal(issueCall.url.includes(TOKEN), false);

  const entryCall = calls.find((call) => call.url.includes(DEFAULT_ENTRIES_DATA_SOURCE_ID));
  const entryBody = JSON.parse(entryCall.init.body);
  assert.equal(entryBody.filter.relation.contains, "issue-2");
  assert.equal(JSON.stringify(entryBody).includes("issue-9"), false);
  assert.equal(logs.join("\n").includes(TOKEN), false);
});

test("Notion 返回已发布的期时，不把仓库里的第 00 期拼进去", async () => {
  const { fetchImpl } = queryResponses({
    issues: fixture("published", "issues.json"),
    entries: fixture("published", "entries.json"),
  });
  const notion = await readPublishedIssuesFromNotion({ token: TOKEN, fetchImpl });
  const selected = selectIssueSource({ notion, localIssues: localIssues(), placeholderIssues: [placeholderIssue()] });
  assert.equal(selected.source, "notion");
  assert.equal(selected.placeholder, false);
  assert.deepEqual(
    selected.issues.map((issue) => issue.number),
    [4, 3],
  );
  assert.equal(
    selected.issues.some((issue) => issue.number === 0),
    false,
  );
});

test("Notion 没有任何已发布的期时仍返回第 00 期", async () => {
  const { fetchImpl, calls } = queryResponses({
    issues: { object: "list", results: [], has_more: false, next_cursor: null },
    entries: { object: "list", results: [], has_more: false, next_cursor: null },
  });
  const logs = [];
  const notion = await readPublishedIssuesFromNotion({ token: TOKEN, fetchImpl, log: (message) => logs.push(message) });
  assert.equal(notion.ok, true);
  assert.deepEqual(notion.issues, []);
  assert.equal(calls.length, 1);
  const selected = selectIssueSource({ notion, localIssues: localIssues(), placeholderIssues: [placeholderIssue()] });
  assert.equal(selected.source, "local-after-empty-notion");
  assert.equal(selected.placeholder, false);
  assert.equal(selected.issues[0].number, 0);
  assert.match(selected.issues[0].intro, /GPT-6\.3 Astra/);
  assert.match(logs.join("\n"), /没有已发布的期/);
});

test("没有密钥、接口失败或网络失败时不抛错，并回退到第 00 期", async () => {
  const logs = [];
  const missingFetch = createFetch(() => {
    throw new Error("不应该请求 Notion");
  });
  const missing = await readPublishedIssuesFromNotion({
    token: "  ",
    fetchImpl: missingFetch.fetchImpl,
    log: (message) => logs.push(message),
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.reason, "missing-token");
  assert.equal(missingFetch.calls.length, 0);

  const httpFailed = createFetch(() => jsonResponse({ message: TOKEN }, 500));
  const httpResult = await readPublishedIssuesFromNotion({
    token: TOKEN,
    fetchImpl: httpFailed.fetchImpl,
    log: (message) => logs.push(message),
  });
  assert.equal(httpResult.ok, false);
  assert.equal(httpResult.reason, "failed");

  const networkFailed = createFetch(() => {
    throw new Error(`connect ${TOKEN}`);
  });
  const networkResult = await readPublishedIssuesFromNotion({
    token: TOKEN,
    fetchImpl: networkFailed.fetchImpl,
    log: (message) => logs.push(message),
  });
  assert.equal(networkResult.ok, false);
  assert.equal(networkResult.reason, "failed");

  for (const notion of [missing, httpResult, networkResult]) {
    const selected = selectIssueSource({ notion, localIssues: localIssues(), placeholderIssues: [placeholderIssue()] });
    assert.equal(selected.source, "local-after-notion-error");
    assert.equal(selected.placeholder, false);
    assert.equal(selected.issues[0].number, 0);
    assert.equal(JSON.stringify(notion).includes(TOKEN), false);
  }
  const logText = logs.join("\n");
  assert.match(logText, /没有配置 NOTION_TOKEN/);
  assert.match(logText, /HTTP 500/);
  assert.equal(logText.includes(TOKEN), false);
});

test("Notion 和仓库都没有可显示的期时改用占位内容", () => {
  const selected = selectIssueSource({
    notion: { ok: false, reason: "failed" },
    localIssues: [],
    placeholderIssues: [placeholderIssue()],
  });
  assert.equal(selected.placeholder, true);
  assert.equal(selected.issues[0].number, 7);
  assert.equal(selected.issues[0].entries.news[0].title, "占位条目");
});

test("一条已发布数据不合法时跳过它，其他已发布的期仍然返回", async () => {
  const goodId = "cccccccc-cccc-cccc-cccc-cccccccccccc";
  const badId = "dddddddd-dddd-dddd-dddd-dddddddddddd";
  const issues = {
    results: [
      notionIssue({ id: goodId, number: 6, entryIds: ["entry-good"] }),
      notionIssue({ id: badId, number: 5, entryIds: ["entry-bad"] }),
    ],
    has_more: false,
  };
  const entries = {
    results: [
      notionEntry({ id: "entry-good", issueId: goodId, title: "合格条目" }),
      notionEntry({ id: "entry-bad", issueId: badId, title: "链接不合格", sourceUrl: "http://example.com/bad" }),
    ],
    has_more: false,
  };
  const { fetchImpl } = queryResponses({ issues, entries });
  const logs = [];
  const result = await readPublishedIssuesFromNotion({ token: TOKEN, fetchImpl, log: (message) => logs.push(message) });
  assert.equal(result.ok, true);
  assert.deepEqual(
    result.issues.map((issue) => issue.number),
    [6],
  );
  assert.equal(JSON.stringify(result).includes("链接不合格"), false);
  assert.match(logs.join("\n"), /https 来源链接/);
  assert.equal(logs.join("\n").includes(TOKEN), false);
});

test("已发布的数据全部不合法时返回失败，交给第 00 期回退", async () => {
  const asQuery = (data) => (Array.isArray(data) ? { results: data, has_more: false } : data);
  const { fetchImpl } = queryResponses({
    issues: asQuery(fixture("invalid-url", "issues.json")),
    entries: asQuery(fixture("invalid-url", "entries.json")),
  });
  const notion = await readPublishedIssuesFromNotion({ token: TOKEN, fetchImpl });
  assert.equal(notion.ok, false);
  assert.equal(notion.reason, "invalid");
  const selected = selectIssueSource({ notion, localIssues: localIssues(), placeholderIssues: [placeholderIssue()] });
  assert.equal(selected.issues[0].number, 0);
  assert.equal(selected.placeholder, false);
});

test("文件属性优先于站内路径，没有文件时继续用站内路径", async () => {
  const issueId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const withFile = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const textOnly = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";
  const issues = {
    results: [
      notionIssue({
        id: issueId,
        number: 8,
        entryIds: [withFile, textOnly],
        cover: "/issues/8/cover.png",
        coverFile: fileProperty("https://prod-files-secure.s3.us-west-2.amazonaws.com/cover.png?X-Amz-Signature=1"),
      }),
    ],
    has_more: false,
  };
  const entries = {
    results: [
      notionEntry({
        id: withFile,
        issueId,
        title: "有文件",
        order: 1,
        image: "/issues/8/news-1.png",
        imageFile: fileProperty("https://prod-files-secure.s3.us-west-2.amazonaws.com/news.png"),
      }),
      notionEntry({
        id: textOnly,
        issueId,
        title: "只有路径",
        order: 2,
        image: "/issues/8/news-2.png",
      }),
    ],
    has_more: false,
  };
  const { fetchImpl } = queryResponses({ issues, entries });
  const result = await readPublishedIssuesFromNotion({ token: TOKEN, fetchImpl });
  assert.equal(result.ok, true);
  const issue = result.issues[0];
  assert.equal(issue.cover, notionImagePath(issueId, "cover"));
  assert.equal(issue.entries.news[0].image, notionImagePath(withFile, "image"));
  assert.equal(issue.entries.news[1].image, "/issues/8/news-2.png");
  assert.equal(JSON.stringify(issue).includes("prod-files-secure"), false);
});

test("期数查询会翻页，条目关系按已发布的期分批过滤", async () => {
  const first = notionIssue({ id: "issue-a", number: 2, entryIds: ["entry-a"] });
  const second = notionIssue({ id: "issue-b", number: 1, entryIds: ["entry-b"] });
  const entryA = notionEntry({ id: "entry-a", issueId: "issue-a", title: "甲" });
  const entryB = notionEntry({ id: "entry-b", issueId: "issue-b", title: "乙" });
  const { fetchImpl, calls } = createFetch((call) => {
    if (call.url.includes(DEFAULT_ISSUES_DATA_SOURCE_ID)) {
      const body = JSON.parse(call.init.body);
      if (!body.start_cursor) {
        return jsonResponse({ results: [first], has_more: true, next_cursor: "page-2" });
      }
      assert.equal(body.start_cursor, "page-2");
      return jsonResponse({ results: [second], has_more: false, next_cursor: null });
    }
    const body = JSON.parse(call.init.body);
    const ids = body.filter.or.map((item) => item.relation.contains).sort();
    assert.deepEqual(ids, ["issue-a", "issue-b"]);
    return jsonResponse({ results: [entryA, entryB], has_more: false });
  });
  const result = await readPublishedIssuesFromNotion({ token: TOKEN, fetchImpl });
  assert.equal(result.ok, true);
  assert.deepEqual(
    result.issues.map((issue) => issue.number),
    [2, 1],
  );
  assert.equal(calls.filter((call) => call.url.includes(DEFAULT_ISSUES_DATA_SOURCE_ID)).length, 2);
});

test("关系属性超过第一页时继续取全，再和条目对齐", async () => {
  const issue = notionIssue({ id: "issue-rel", number: 3, entryIds: ["wrong-entry"] });
  issue.properties["条目"].has_more = true;
  issue.properties["条目"].id = "rel-prop";
  const entry = notionEntry({ id: "entry-real", issueId: "issue-rel", title: "补全后的条目" });
  const { fetchImpl, calls } = createFetch((call) => {
    if (call.url.includes("/properties/rel-prop")) {
      return jsonResponse({
        object: "list",
        results: [{ type: "relation", relation: { id: "entry-real" } }],
        has_more: false,
      });
    }
    if (call.url.includes(DEFAULT_ISSUES_DATA_SOURCE_ID)) {
      return jsonResponse({ results: [issue], has_more: false });
    }
    return jsonResponse({ results: [entry], has_more: false });
  });
  const result = await readPublishedIssuesFromNotion({ token: TOKEN, fetchImpl });
  assert.equal(result.ok, true);
  assert.equal(result.issues[0].entries.news[0].title, "补全后的条目");
  assert.equal(
    calls.some((call) => call.url.includes("/pages/issue-rel/properties/rel-prop")),
    true,
  );
});

test("超过 100 个已发布期时，条目查询拆成多批", async () => {
  const issues = [];
  const entries = [];
  for (let number = 1; number <= 101; number += 1) {
    const issueId = `issue-${number}`;
    const entryId = `entry-${number}`;
    issues.push(notionIssue({ id: issueId, number, entryIds: [entryId] }));
    entries.push(notionEntry({ id: entryId, issueId, title: `条目 ${number}` }));
  }
  const entryCalls = [];
  const { fetchImpl } = createFetch((call) => {
    if (call.url.includes(DEFAULT_ISSUES_DATA_SOURCE_ID)) {
      return jsonResponse({ results: issues, has_more: false });
    }
    const body = JSON.parse(call.init.body);
    entryCalls.push(body.filter);
    const ids = body.filter.or
      ? body.filter.or.map((item) => item.relation.contains)
      : [body.filter.relation.contains];
    return jsonResponse({
      results: entries.filter((entry) => ids.includes(entry.properties["所属期"].relation[0].id)),
      has_more: false,
    });
  });
  const result = await readPublishedIssuesFromNotion({ token: TOKEN, fetchImpl });
  assert.equal(result.ok, true);
  assert.equal(result.issues.length, 101);
  assert.equal(entryCalls.length, 2);
  assert.equal(entryCalls[0].or.length, 100);
  assert.equal(entryCalls[1].relation.contains.startsWith("issue-"), true);
  assert.equal(entryCalls[1].or, undefined);
});

test("分页没有尽头时停止并回退，而不是一直请求", async () => {
  let count = 0;
  const { fetchImpl } = createFetch(() => {
    count += 1;
    return jsonResponse({ results: [], has_more: true, next_cursor: `cursor-${count}` });
  });
  const result = await readPublishedIssuesFromNotion({ token: TOKEN, fetchImpl });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "failed");
  assert.equal(count, 20);
});

test("配图地址只接受这两个库里的 https 文件", async () => {
  const pageId = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  const signed = "https://prod-files-secure.s3.us-west-2.amazonaws.com/cover.png?X-Amz-Signature=1";
  const coverPage = {
    parent: { type: "database_id", database_id: ISSUES_DATABASE_ID },
    properties: { [COVER_FILE_PROPERTY]: fileProperty(signed) },
  };
  const { fetchImpl, calls } = createFetch((call) => {
    assert.equal(call.init.headers.Authorization, `Bearer ${TOKEN}`);
    assert.equal(call.url.includes(TOKEN), false);
    return jsonResponse(coverPage);
  });
  const resolved = await resolveNotionImageUrl({ token: TOKEN, pageId, slot: "cover", fetchImpl });
  assert.equal(resolved, signed);
  assert.equal(calls[0].url, `https://api.notion.com/v1/pages/${pageId}`);

  const externalPage = {
    parent: { type: "data_source_id", data_source_id: DEFAULT_ENTRIES_DATA_SOURCE_ID },
    properties: {
      [ENTRY_FILE_PROPERTY]: {
        type: "files",
        files: [{ type: "external", external: { url: "https://images.example/pic.png" } }],
      },
    },
  };
  const external = await resolveNotionImageUrl({
    token: TOKEN,
    pageId,
    slot: "image",
    fetchImpl: async () => jsonResponse(externalPage),
  });
  assert.equal(external, "https://images.example/pic.png");

  const insecure = await resolveNotionImageUrl({
    token: TOKEN,
    pageId,
    slot: "cover",
    fetchImpl: async () =>
      jsonResponse({
        parent: { database_id: ISSUES_DATABASE_ID },
        properties: { [COVER_FILE_PROPERTY]: fileProperty("http://images.example/pic.png") },
      }),
  });
  assert.equal(insecure, null);

  const wrongDatabase = await resolveNotionImageUrl({
    token: TOKEN,
    pageId,
    slot: "cover",
    fetchImpl: async () =>
      jsonResponse({
        parent: { database_id: ENTRIES_DATABASE_ID },
        properties: { [COVER_FILE_PROPERTY]: fileProperty(signed) },
      }),
  });
  assert.equal(wrongDatabase, null);

  let called = false;
  const missingToken = await resolveNotionImageUrl({
    token: "",
    pageId,
    slot: "cover",
    fetchImpl: async () => {
      called = true;
      return jsonResponse(coverPage);
    },
  });
  assert.equal(missingToken, null);
  assert.equal(called, false);

  const uploadId = "ffffffff-ffff-ffff-ffff-ffffffffffff";
  const uploadUrl = "https://prod-files-secure.s3.us-west-2.amazonaws.com/upload.png";
  const uploaded = await resolveNotionImageUrl({
    token: TOKEN,
    pageId,
    slot: "cover",
    fetchImpl: async (url) => {
      if (String(url).includes("/file_uploads/")) return jsonResponse({ url: uploadUrl });
      return jsonResponse({
        parent: { database_id: ISSUES_DATABASE_ID },
        properties: {
          [COVER_FILE_PROPERTY]: { type: "files", files: [{ type: "file_upload", file_upload: { id: uploadId } }] },
        },
      });
    },
  });
  assert.equal(uploaded, uploadUrl);
});

test("站内代理路径可以通过校验，外链和伪装路径不行", () => {
  const cover = notionImagePath("AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA", "cover");
  const image = notionImagePath("bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb", "image");
  assert.equal(cover, "/notion-image/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/cover/");
  assert.equal(image, "/notion-image/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/image/");
  assert.equal(notionImagePath("issue-2", "cover"), null);
  const [issue] = normalizeIssues(
    [
      {
        number: 1,
        date: "2026-12-14",
        intro: "导读",
        cover,
        entries: {
          news: [{ title: "标题", summary: "梳理", sourceUrl: "https://example.com/a", sourceName: "来源", image }],
        },
      },
    ],
    "已发布数据",
  );
  assert.equal(issue.cover, cover);
  assert.equal(issue.entries.news[0].image, image);
  assert.throws(
    () => normalizeIssues([{ ...issue, cover: "https://example.com/cover.png" }], "已发布数据"),
    /封面路径无效/,
  );
  assert.throws(
    () => normalizeIssues([{ ...issue, cover: "/notion-image/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/../cover/" }], "已发布数据"),
    /封面路径无效/,
  );
});

test("页面缓存时间是 60 秒，说明和示例环境变量没有密钥", () => {
  assert.equal(NOTION_REVALIDATE_SECONDS, 60);
  const layout = readFileSync(join(root, "src/app/layout.tsx"), "utf8");
  assert.match(layout, /export const revalidate = 60/);
  const route = readFileSync(join(root, "src/app/notion-image/[pageId]/[slot]/route.ts"), "utf8");
  assert.match(route, /max-age=60/);
  const readme = readFileSync(join(root, "README.md"), "utf8");
  assert.match(readme, /封面文件/);
  assert.match(readme, /配图文件/);
  assert.match(readme, /NOTION_TOKEN/);
  assert.doesNotMatch(readme, /都不访问 Notion/);
  const example = readFileSync(join(root, ".env.example"), "utf8");
  assert.match(example, /^NOTION_TOKEN=$/m);
  assert.doesNotMatch(example, /secret_[A-Za-z0-9]/);
});

const CATEGORIES_DATA_SOURCE_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

function notionCategory({ id, name, slug, order, color, description = "", icon, aliases }) {
  const properties = {
    名称: { type: "title", title: [{ type: "text", plain_text: name }] },
    标识: { type: "rich_text", rich_text: [{ type: "text", plain_text: slug }] },
    顺序: { type: "number", number: order },
    说明: { type: "rich_text", rich_text: [{ type: "text", plain_text: description }] },
    颜色: { type: "rich_text", rich_text: [{ type: "text", plain_text: color }] },
  };
  if (icon) properties["图标"] = { type: "rich_text", rich_text: [{ type: "text", plain_text: icon }] };
  if (aliases) properties["旧标识"] = { type: "rich_text", rich_text: [{ type: "text", plain_text: aliases }] };
  return { object: "page", id, properties };
}

test("栏目库决定名称、顺序、颜色和条目归属", async () => {
  const issueId = "11111111-1111-1111-1111-111111111111";
  const entryLate = "22222222-2222-2222-2222-222222222222";
  const entryEarly = "33333333-3333-3333-3333-333333333333";
  const catLate = "44444444-4444-4444-4444-444444444444";
  const catEarly = "55555555-5555-5555-5555-555555555555";
  const { fetchImpl } = createFetch((call) => {
    if (call.url.includes(`/data_sources/${DEFAULT_ISSUES_DATA_SOURCE_ID}/query`)) {
      return jsonResponse({
        results: [notionIssue({ id: issueId, number: 8, entryIds: [entryLate, entryEarly] })],
        has_more: false,
      });
    }
    if (call.url.includes(`/data_sources/${DEFAULT_ENTRIES_DATA_SOURCE_ID}/query`)) {
      return jsonResponse({
        results: [
          notionEntry({ id: entryLate, issueId, title: "后一条", order: 2, categoryId: catLate }),
          notionEntry({ id: entryEarly, issueId, title: "先一条", order: 1, categoryId: catEarly }),
        ],
        has_more: false,
      });
    }
    if (call.url.includes(`/data_sources/${CATEGORIES_DATA_SOURCE_ID}/query`)) {
      return jsonResponse({
        results: [
          notionCategory({ id: catLate, name: "随便起的栏目", slug: "custom-late", order: 2, color: "#112233", description: "说明甲" }),
          notionCategory({
            id: catEarly,
            name: "另一个栏目",
            slug: "custom-early",
            order: 1,
            color: "#AABBCC",
            description: "说明乙",
            icon: "i-reads",
            aliases: "news",
          }),
        ],
        has_more: false,
      });
    }
    throw new Error(`未预期的请求：${call.url}`);
  });
  const logs = [];
  const result = await readPublishedIssuesFromNotion({
    token: TOKEN,
    fetchImpl,
    categoriesDataSourceId: CATEGORIES_DATA_SOURCE_ID,
    log: (message) => logs.push(message),
  });
  assert.equal(result.ok, true, logs.join("\n"));
  assert.deepEqual(
    result.categories.map((category) => [category.slug, category.name, category.color, category.iconId]),
    [
      ["custom-early", "另一个栏目", "#aabbcc", "i-reads"],
      ["custom-late", "随便起的栏目", "#112233", "i-tools"],
    ],
  );
  assert.deepEqual(result.categories[0].aliases, ["news"]);
  assert.deepEqual(Object.keys(result.issues[0].entries), ["custom-early", "custom-late"]);
  assert.equal(result.issues[0].entries["custom-early"][0].title, "先一条");
  assert.equal(result.issues[0].entries["custom-late"][0].title, "后一条");
  assert.equal(logs.length, 0);
});

test("栏目库读失败或条目还没有所属栏目时，仍用原来的分类", async () => {
  const issues = fixture("published", "issues.json");
  const entries = fixture("published", "entries.json");
  const failed = createFetch((call) => {
    if (call.url.includes(`/data_sources/${DEFAULT_ISSUES_DATA_SOURCE_ID}/query`)) return jsonResponse(issues);
    if (call.url.includes(`/data_sources/${DEFAULT_ENTRIES_DATA_SOURCE_ID}/query`)) return jsonResponse(entries);
    if (call.url.includes(`/data_sources/${CATEGORIES_DATA_SOURCE_ID}/query`)) return jsonResponse({ message: "nope" }, 500);
    throw new Error(`未预期的请求：${call.url}`);
  });
  const failedLogs = [];
  const failedResult = await readPublishedIssuesFromNotion({
    token: TOKEN,
    fetchImpl: failed.fetchImpl,
    categoriesDataSourceId: CATEGORIES_DATA_SOURCE_ID,
    log: (message) => failedLogs.push(message),
  });
  assert.equal(failedResult.ok, true);
  assert.equal(failedResult.categories, undefined);
  assert.equal(failedResult.issues[0].entries.news.length > 0, true);
  assert.match(failedLogs.join("\n"), /读取栏目失败/);

  const unread = createFetch((call) => {
    if (call.url.includes(`/data_sources/${DEFAULT_ISSUES_DATA_SOURCE_ID}/query`)) return jsonResponse(issues);
    if (call.url.includes(`/data_sources/${DEFAULT_ENTRIES_DATA_SOURCE_ID}/query`)) return jsonResponse(entries);
    if (call.url.includes(`/data_sources/${CATEGORIES_DATA_SOURCE_ID}/query`)) {
      return jsonResponse({
        results: [notionCategory({ id: "cat-1", name: "还没挂上条目", slug: "unused", order: 1, color: "#123456" })],
        has_more: false,
      });
    }
    throw new Error(`未预期的请求：${call.url}`);
  });
  const unreadLogs = [];
  const unreadResult = await readPublishedIssuesFromNotion({
    token: TOKEN,
    fetchImpl: unread.fetchImpl,
    categoriesDataSourceId: `  ${CATEGORIES_DATA_SOURCE_ID}  `,
    log: (message) => unreadLogs.push(message),
  });
  assert.equal(unreadResult.ok, true);
  assert.equal(unreadResult.categories, undefined);
  assert.equal(unreadResult.issues[0].entries.news[0].title.length > 0, true);
  assert.match(unreadLogs.join("\n"), /还没有「所属栏目」/);
});

test("readServerEnv 读取服务端变量并去掉空白", () => {
  const previous = process.env.NOTION_TOKEN;
  process.env.NOTION_TOKEN = "  from-env  ";
  try {
    assert.equal(readServerEnv("NOTION_TOKEN"), "from-env");
    assert.equal(readServerEnv("NOTION_DOES_NOT_EXIST"), undefined);
  } finally {
    if (previous === undefined) delete process.env.NOTION_TOKEN;
    else process.env.NOTION_TOKEN = previous;
  }
});
