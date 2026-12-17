/**
 * 从 Notion 读取状态为「已发布」的期。
 * 密钥只从参数或服务端环境变量进入，调用结果里不会带回密钥。
 * 草稿会被丢掉。校验失败的期会跳过；一期都不剩时返回失败，由调用方改用仓库数据。
 */

import { normalizeIssues } from "./issue-rules.mjs";
import { buildPublishedIssues, normalizeId, parseCategoryCatalog } from "./notion-pages.mjs";

export const NOTION_VERSION = "2026-03-11";
export const NOTION_REVALIDATE_SECONDS = 60;
export const COVER_FILE_PROPERTY = "封面文件";
export const ENTRY_FILE_PROPERTY = "配图文件";

export const ISSUES_DATABASE_ID = "433814a65eca8109ba4fe755652176c9";
export const ENTRIES_DATABASE_ID = "433814a65eca8174b970f9625875c94e";
export const DEFAULT_ISSUES_DATA_SOURCE_ID = "433814a6-5eca-81c6-b8b9-000ba9313b33";
export const DEFAULT_ENTRIES_DATA_SOURCE_ID = "433814a6-5eca-81c0-922c-000bbc72c212";

const MAX_QUERY_PAGES = 20;
const RELATION_FILTER_LIMIT = 100;

export function readServerEnv(name) {
  if (typeof name !== "string" || name.length === 0) return undefined;
  const value = process.env[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function notionImagePath(pageId, slot) {
  const id = normalizeId(pageId);
  if (!id || !/^[0-9a-f]{32}$/.test(id)) return null;
  if (slot !== "cover" && slot !== "image") return null;
  return `/notion-image/${id}/${slot}/`;
}

function notionHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    "Notion-Version": NOTION_VERSION,
    "Content-Type": "application/json",
  };
}

function errorText(error) {
  if (error instanceof Error && typeof error.message === "string" && error.message.length > 0) return error.message;
  return "读取 Notion 失败";
}

function safeText(token, value) {
  const text = typeof value === "string" ? value : errorText(value);
  if (!token) return text;
  return text.split(token).join("[redacted]");
}

function chosenDataSourceId(value, fallback) {
  const chosen = typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
  const compact = normalizeId(chosen);
  if (!compact || !/^[0-9a-f]{32}$/.test(compact)) {
    throw new Error("Notion data source ID 无效");
  }
  return /^[0-9a-fA-F-]{32,36}$/.test(chosen) ? chosen : compact;
}

function queryUrl(dataSourceId) {
  return `https://api.notion.com/v1/data_sources/${dataSourceId}/query`;
}

async function readJson(response, label) {
  try {
    return await response.json();
  } catch {
    throw new Error(`${label}不是 JSON`);
  }
}

async function queryAll(fetchImpl, token, dataSourceId, body) {
  const pages = [];
  let cursor;
  for (let attempt = 0; attempt < MAX_QUERY_PAGES; attempt += 1) {
    const payload = { page_size: 100, ...body };
    if (cursor) payload.start_cursor = cursor;
    const response = await fetchImpl(queryUrl(dataSourceId), {
      method: "POST",
      headers: notionHeaders(token),
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error(`Notion 查询失败（HTTP ${response.status}）`);
    const data = await readJson(response, "Notion 查询响应");
    if (!data || !Array.isArray(data.results)) throw new Error("Notion 查询响应缺少 results");
    pages.push(...data.results);
    if (data.has_more !== true) return pages;
    if (typeof data.next_cursor !== "string" || data.next_cursor.length === 0) {
      throw new Error("Notion 分页缺少 next_cursor");
    }
    cursor = data.next_cursor;
  }
  throw new Error("Notion 分页过多");
}

function relationItemId(item) {
  if (!item || typeof item !== "object") return null;
  if (item.relation && typeof item.relation.id === "string") return item.relation.id;
  if (typeof item.id === "string") return item.id;
  return null;
}

async function listRelationIds(fetchImpl, token, pageId, propertyId) {
  const ids = [];
  let cursor;
  for (let attempt = 0; attempt < MAX_QUERY_PAGES; attempt += 1) {
    const url = new URL(
      `https://api.notion.com/v1/pages/${encodeURIComponent(pageId)}/properties/${encodeURIComponent(propertyId)}`,
    );
    if (cursor) url.searchParams.set("start_cursor", cursor);
    const response = await fetchImpl(url.toString(), {
      method: "GET",
      headers: notionHeaders(token),
    });
    if (!response.ok) throw new Error(`Notion 关系分页失败（HTTP ${response.status}）`);
    const data = await readJson(response, "Notion 关系分页");
    if (!data || !Array.isArray(data.results)) throw new Error("Notion 关系分页缺少 results");
    for (const item of data.results) {
      const id = relationItemId(item);
      if (id) ids.push(id);
    }
    if (data.has_more !== true) return ids;
    if (typeof data.next_cursor !== "string" || data.next_cursor.length === 0) {
      throw new Error("Notion 关系分页缺少 next_cursor");
    }
    cursor = data.next_cursor;
  }
  throw new Error("Notion 关系分页过多");
}

async function expandRelationProperty(fetchImpl, token, page, propertyName) {
  if (!page || typeof page !== "object" || !page.properties || typeof page.properties !== "object") return page;
  const property = page.properties[propertyName];
  if (!property || property.type !== "relation" || property.has_more !== true) return page;
  if (typeof property.id !== "string" || property.id.length === 0 || typeof page.id !== "string") {
    throw new Error("Notion 关系属性分页缺少 property id");
  }
  const ids = await listRelationIds(fetchImpl, token, page.id, property.id);
  return {
    ...page,
    properties: {
      ...page.properties,
      [propertyName]: {
        ...property,
        has_more: false,
        relation: ids.map((id) => ({ id })),
      },
    },
  };
}

function pageStatus(page) {
  if (!page || typeof page !== "object") return "";
  const source =
    page.properties && typeof page.properties === "object" && !Array.isArray(page.properties) ? page.properties : page;
  const value = source["状态"];
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";
  if (value.select && typeof value.select.name === "string") return value.select.name.trim();
  if (value.status && typeof value.status.name === "string") return value.status.name.trim();
  return "";
}

function readIdList(value) {
  if (value == null) return [];
  let list = value;
  if (typeof value === "object" && !Array.isArray(value)) {
    if (!Array.isArray(value.relation)) return [];
    list = value.relation;
  }
  if (!Array.isArray(list)) return [];
  const ids = [];
  for (const item of list) {
    const raw = typeof item === "string" ? item : item && typeof item.id === "string" ? item.id : null;
    const id = raw == null ? null : normalizeId(raw);
    if (id) ids.push(id);
  }
  return ids;
}

function entryIssueIds(page) {
  if (!page || typeof page !== "object") return [];
  const source =
    page.properties && typeof page.properties === "object" && !Array.isArray(page.properties) ? page.properties : page;
  return readIdList(source["所属期"]);
}

function uniqueStrings(values) {
  const seen = new Set();
  const result = [];
  for (const value of values) {
    if (typeof value !== "string" || value.length === 0 || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}

function entriesFilter(ids) {
  const clauses = ids.map((id) => ({ property: "所属期", relation: { contains: id } }));
  if (clauses.length === 1) return clauses[0];
  return { or: clauses };
}

async function queryEntries(fetchImpl, token, dataSourceId, issueIds) {
  const pages = [];
  for (let index = 0; index < issueIds.length; index += RELATION_FILTER_LIMIT) {
    const chunk = issueIds.slice(index, index + RELATION_FILTER_LIMIT);
    const batch = await queryAll(fetchImpl, token, dataSourceId, { filter: entriesFilter(chunk) });
    pages.push(...batch);
  }
  return pages;
}

function firstFile(property) {
  if (!property || typeof property !== "object" || property.type !== "files" || !Array.isArray(property.files)) return null;
  return property.files[0] ?? null;
}

function hasResolvableNotionFile(property) {
  const file = firstFile(property);
  if (!file || typeof file !== "object") return false;
  if (file.type === "file" && file.file && typeof file.file.url === "string" && file.file.url.startsWith("https://")) return true;
  if (file.type === "external" && file.external && typeof file.external.url === "string" && file.external.url.startsWith("https://")) {
    return true;
  }
  if (file.type === "file_upload" && file.file_upload && typeof file.file_upload.id === "string" && file.file_upload.id.length > 0) {
    return true;
  }
  return false;
}

function withProxyImage(page, filePropertyName, textPropertyName, slot) {
  if (!page || typeof page !== "object" || !page.properties || typeof page.properties !== "object") return page;
  if (!hasResolvableNotionFile(page.properties[filePropertyName])) return page;
  const proxy = notionImagePath(page.id, slot);
  if (!proxy) return page;
  return {
    ...page,
    properties: {
      ...page.properties,
      [textPropertyName]: proxy,
    },
  };
}

function presentCategories(catalog) {
  return catalog.map((category) => {
    const presented = {
      slug: category.slug,
      name: category.name,
      description: category.description,
      iconId: category.iconId,
      color: category.color,
    };
    if (Array.isArray(category.aliases) && category.aliases.length > 0) presented.aliases = category.aliases;
    return presented;
  });
}

function entriesHaveCategoryRelation(pages) {
  return pages.some((page) => {
    if (!page || typeof page !== "object") return false;
    const source =
      page.properties && typeof page.properties === "object" && !Array.isArray(page.properties) ? page.properties : page;
    return source["所属栏目"] !== undefined;
  });
}

function assemblePublishedIssues(issuePages, entryPages, categoryCatalog) {
  const issuesPayload = { results: issuePages, has_more: false };
  const entriesPayload = { results: entryPages, has_more: false };
  try {
    return { ok: true, issues: buildPublishedIssues(issuesPayload, entriesPayload, categoryCatalog), warnings: [] };
  } catch (error) {
    const warnings = [];
    const issues = [];
    for (const page of issuePages) {
      if (pageStatus(page) !== "已发布") continue;
      const id = normalizeId(page.id);
      const ownEntries = entryPages.filter((entry) => {
        const ids = entryIssueIds(entry);
        return id != null && ids.length === 1 && ids[0] === id;
      });
      try {
        issues.push(
          ...buildPublishedIssues({ results: [page], has_more: false }, { results: ownEntries, has_more: false }, categoryCatalog),
        );
      } catch (inner) {
        warnings.push(errorText(inner));
      }
    }
    if (issues.length === 0) {
      return { ok: false, message: warnings[0] || errorText(error), warnings };
    }
    const numbers = new Set();
    for (const issue of issues) {
      if (numbers.has(issue.number)) {
        return { ok: false, message: `已发布数据的期号重复：${issue.number}`, warnings };
      }
      numbers.add(issue.number);
    }
    issues.sort((left, right) => right.number - left.number);
    return { ok: true, issues, warnings };
  }
}

export async function readPublishedIssuesFromNotion(options) {
  const token = typeof options.token === "string" ? options.token.trim() : "";
  const log = typeof options.log === "function" ? options.log : () => {};
  if (!token) {
    log("没有配置 NOTION_TOKEN，网站改用仓库里的已发布数据。");
    return { ok: false, reason: "missing-token" };
  }
  if (typeof options.fetchImpl !== "function") {
    log("读取 Notion 失败：缺少 fetch。网站改用仓库里的已发布数据。");
    return { ok: false, reason: "failed" };
  }

  try {
    const issuesDataSourceId = chosenDataSourceId(options.issuesDataSourceId, DEFAULT_ISSUES_DATA_SOURCE_ID);
    const entriesDataSourceId = chosenDataSourceId(options.entriesDataSourceId, DEFAULT_ENTRIES_DATA_SOURCE_ID);
    const issuePages = await queryAll(options.fetchImpl, token, issuesDataSourceId, {
      filter: { property: "状态", select: { equals: "已发布" } },
    });
    const expandedIssues = [];
    for (const page of issuePages) {
      expandedIssues.push(await expandRelationProperty(options.fetchImpl, token, page, "条目"));
    }
    const published = expandedIssues.filter((page) => pageStatus(page) === "已发布" && typeof page.id === "string");
    if (published.length === 0) {
      log("Notion 里没有已发布的期，网站改用仓库里的已发布数据。");
      return { ok: true, issues: [] };
    }

    const publishedIds = new Set(published.map((page) => normalizeId(page.id)).filter((id) => id != null));
    const entryPages = await queryEntries(
      options.fetchImpl,
      token,
      entriesDataSourceId,
      uniqueStrings(published.map((page) => page.id)),
    );
    const expandedEntries = [];
    for (const page of entryPages) {
      expandedEntries.push(await expandRelationProperty(options.fetchImpl, token, page, "所属期"));
    }
    const relatedEntries = expandedEntries.filter((page) => {
      const ids = entryIssueIds(page);
      return ids.length === 1 && publishedIds.has(ids[0]);
    });

    let categoryCatalog = null;
    const categoriesDataSourceId =
      typeof options.categoriesDataSourceId === "string" && options.categoriesDataSourceId.trim().length > 0
        ? options.categoriesDataSourceId.trim()
        : undefined;
    if (categoriesDataSourceId) {
      try {
        const categoryPages = await queryAll(
          options.fetchImpl,
          token,
          chosenDataSourceId(categoriesDataSourceId, categoriesDataSourceId),
          {},
        );
        const parsed = parseCategoryCatalog(categoryPages);
        if (!parsed.ok) {
          const reason = parsed.reason === "empty" ? "栏目库还没有栏目" : `栏目库无法使用：${parsed.message}`;
          log(`${reason}。网站仍按原来的四个分类显示。`);
        } else if (!entriesHaveCategoryRelation(relatedEntries)) {
          log("已读到栏目库，但条目还没有「所属栏目」。网站仍按原来的四个分类显示。");
        } else {
          categoryCatalog = parsed.categories;
        }
      } catch (error) {
        log(`读取栏目失败：${safeText(token, error)}。网站仍按原来的四个分类显示。`);
      }
    }

    let entriesForAssembly = relatedEntries;
    if (categoryCatalog) {
      entriesForAssembly = [];
      for (const page of relatedEntries) {
        entriesForAssembly.push(await expandRelationProperty(options.fetchImpl, token, page, "所属栏目"));
      }
    }

    const stampedIssues = published.map((page) => withProxyImage(page, COVER_FILE_PROPERTY, "封面", "cover"));
    const stampedEntries = entriesForAssembly.map((page) => withProxyImage(page, ENTRY_FILE_PROPERTY, "配图", "image"));
    const assembled = assemblePublishedIssues(stampedIssues, stampedEntries, categoryCatalog);
    if (!assembled.ok) {
      log(`读取 Notion 失败：${safeText(token, assembled.message)}。网站改用仓库里的已发布数据。`);
      return { ok: false, reason: "invalid" };
    }
    if (assembled.warnings.length > 0) {
      log(`有已发布内容未通过校验，已跳过：${assembled.warnings.map((item) => safeText(token, item)).join("；")}`);
    }
    const result = { ok: true, issues: assembled.issues };
    if (categoryCatalog) result.categories = presentCategories(categoryCatalog);
    return result;
  } catch (error) {
    log(`读取 Notion 失败：${safeText(token, error)}。网站改用仓库里的已发布数据。`);
    return { ok: false, reason: "failed" };
  }
}

export function selectIssueSource({ notion, localIssues, placeholderIssues }) {
  if (notion && notion.ok === true && Array.isArray(notion.issues) && notion.issues.length > 0) {
    return { issues: notion.issues, placeholder: false, source: "notion" };
  }
  const published = Array.isArray(localIssues) ? localIssues : [];
  const usePlaceholder = published.length === 0;
  const source = notion && notion.ok === true ? "local-after-empty-notion" : "local-after-notion-error";
  const issues = normalizeIssues(usePlaceholder ? placeholderIssues : published, usePlaceholder ? "占位数据" : "已发布数据");
  return { issues, placeholder: usePlaceholder, source };
}

function httpsUrl(value) {
  if (typeof value !== "string" || !value.startsWith("https://")) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function httpsFileUrl(property) {
  const file = firstFile(property);
  if (!file || typeof file !== "object") return null;
  if (file.type === "file") return httpsUrl(file.file && file.file.url);
  if (file.type === "external") return httpsUrl(file.external && file.external.url);
  if (file.type === "file_upload") return httpsUrl(file.file_upload && file.file_upload.url);
  return null;
}

function fileUploadId(property) {
  const file = firstFile(property);
  if (!file || file.type !== "file_upload" || !file.file_upload) return null;
  const id = file.file_upload.id;
  if (typeof id !== "string" || !/^[0-9a-fA-F-]{32,36}$/.test(id)) return null;
  return id;
}

function parentMatches(parent, databaseId, dataSourceId) {
  if (!parent || typeof parent !== "object") return false;
  const database = normalizeId(parent.database_id);
  const dataSource = normalizeId(parent.data_source_id);
  return (
    (database != null && database === normalizeId(databaseId)) ||
    (dataSource != null && dataSource === normalizeId(dataSourceId))
  );
}

export async function resolveNotionImageUrl(options) {
  const token = typeof options.token === "string" ? options.token.trim() : "";
  const id = normalizeId(options.pageId);
  const slot = options.slot;
  if (!token || !id || !/^[0-9a-f]{32}$/.test(id) || (slot !== "cover" && slot !== "image")) return null;
  if (typeof options.fetchImpl !== "function") return null;

  const issuesDatabaseId = options.issuesDatabaseId || ISSUES_DATABASE_ID;
  const entriesDatabaseId = options.entriesDatabaseId || ENTRIES_DATABASE_ID;
  const issuesDataSourceId = options.issuesDataSourceId || DEFAULT_ISSUES_DATA_SOURCE_ID;
  const entriesDataSourceId = options.entriesDataSourceId || DEFAULT_ENTRIES_DATA_SOURCE_ID;
  const expectedDatabase = slot === "cover" ? issuesDatabaseId : entriesDatabaseId;
  const expectedDataSource = slot === "cover" ? issuesDataSourceId : entriesDataSourceId;
  const propertyName = slot === "cover" ? COVER_FILE_PROPERTY : ENTRY_FILE_PROPERTY;

  try {
    const response = await options.fetchImpl(`https://api.notion.com/v1/pages/${id}`, {
      method: "GET",
      headers: notionHeaders(token),
    });
    if (!response.ok) return null;
    const page = await readJson(response, "Notion 页面");
    if (!parentMatches(page.parent, expectedDatabase, expectedDataSource)) return null;
    const property = page.properties ? page.properties[propertyName] : null;
    const direct = httpsFileUrl(property);
    if (direct) return direct;
    const uploadId = fileUploadId(property);
    if (!uploadId) return null;
    const uploadResponse = await options.fetchImpl(`https://api.notion.com/v1/file_uploads/${encodeURIComponent(uploadId)}`, {
      method: "GET",
      headers: notionHeaders(token),
    });
    if (!uploadResponse.ok) return null;
    const upload = await readJson(uploadResponse, "Notion 文件");
    return httpsUrl(upload.url) ?? httpsUrl(upload.file && upload.file.url) ?? null;
  } catch {
    return null;
  }
}
