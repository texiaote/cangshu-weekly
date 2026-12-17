/**
 * 把 Notion 期数页和条目页整理成网站使用的已发布数据。
 * 同步脚本和网站读取共用这一份，不读文件，也不联网。
 */

import { CATEGORY_ICON_IDS, isCategoryColor, isCategorySlug } from "./category-catalog.mjs";
import { CATEGORY_SLUGS, formatIssueLabel, normalizeIssues } from "./issue-rules.mjs";

const CATEGORY_NAME_TO_SLUG = new Map([
  ["本周大事", "news"],
  ["好用工具", "tools"],
  ["教程与实践", "practice"],
  ["深度阅读", "reads"],
]);

const SLUG_TO_NAME = new Map([...CATEGORY_NAME_TO_SLUG].map(([name, slug]) => [slug, name]));

export class SyncError extends Error {
  constructor(message) {
    super(message);
    this.name = "SyncError";
  }
}

function readPages(data, label) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object" && Array.isArray(data.results)) {
    if (data.has_more === true) {
      throw new SyncError(`${label}导出不完整：has_more 为 true。请合并全部分页，并把 has_more 设为 false 后再同步。`);
    }
    return data.results;
  }
  throw new SyncError(`${label} JSON 需要是数组，或带 results 的 Notion 查询结果。`);
}

export function normalizeId(id) {
  if (typeof id !== "string") return null;
  const trimmed = id.trim();
  if (trimmed.length === 0) return null;
  const compact = trimmed.replace(/-/g, "");
  if (/^[0-9a-fA-F]{32}$/.test(compact)) return compact.toLowerCase();
  return trimmed;
}

function textItem(item) {
  if (typeof item === "string") return item;
  if (!item || typeof item !== "object") return null;
  if (typeof item.plain_text === "string") return item.plain_text;
  if (item.text && typeof item.text.content === "string") return item.text.content;
  return null;
}

function plainText(value) {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return null;
  let text = "";
  for (const item of value) {
    const part = textItem(item);
    if (part == null) return null;
    text += part;
  }
  return text;
}

function readTitle(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return null;
  if (typeof value.title === "string") return value.title;
  if (Array.isArray(value.title)) return plainText(value.title);
  return null;
}

function readRichText(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return null;
  if (typeof value.rich_text === "string") return value.rich_text;
  if (Array.isArray(value.rich_text)) return plainText(value.rich_text);
  return null;
}

function readNumber(value) {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && typeof value.number === "number") return value.number;
  return null;
}

function normalizeDate(value) {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const matched = /^(\d{4}-\d{2}-\d{2})T/.exec(trimmed);
  if (matched) return matched[1];
  return null;
}

function readDate(value) {
  if (typeof value === "string") return normalizeDate(value);
  if (!value || typeof value !== "object") return null;
  if (value.date && typeof value.date.start === "string") return normalizeDate(value.date.start);
  if (typeof value.start === "string") return normalizeDate(value.start);
  return null;
}

function readSelectName(value) {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return null;
  if (value.select && typeof value.select.name === "string") return value.select.name.trim();
  if (value.status && typeof value.status.name === "string") return value.status.name.trim();
  if (value.select === null || value.status === null) return "";
  return null;
}

function readUrl(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return null;
  if (typeof value.url === "string") return value.url;
  if (value.url === null) return "";
  return null;
}

function readOptionalImagePath(value, label) {
  if (value == null) return null;
  if (typeof value === "string") return value;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new SyncError(`${label}无法识别`);
  }
  if ("rich_text" in value) {
    const text = readRichText(value);
    if (typeof text !== "string") throw new SyncError(`${label}无法识别`);
    return text;
  }
  if ("url" in value) {
    const text = readUrl(value);
    if (typeof text !== "string") throw new SyncError(`${label}无法识别`);
    return text;
  }
  throw new SyncError(`${label}无法识别`);
}

function readRelationIds(value) {
  if (value == null) return null;
  let list = value;
  if (typeof value === "object" && !Array.isArray(value)) {
    if (!Array.isArray(value.relation)) return null;
    list = value.relation;
  }
  if (!Array.isArray(list)) return null;
  const ids = [];
  for (const item of list) {
    const raw = typeof item === "string" ? item : item && typeof item.id === "string" ? item.id : null;
    const id = raw == null ? null : normalizeId(raw);
    if (!id) return null;
    ids.push(id);
  }
  return ids;
}

function isNotionPage(record) {
  return Boolean(
    record && typeof record === "object" && record.properties && typeof record.properties === "object" && !Array.isArray(record.properties),
  );
}

function fieldSource(record) {
  return isNotionPage(record) ? record.properties : record;
}

function parseIssueRecord(record, index) {
  const position = index + 1;
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw new SyncError(`期数导出的第 ${position} 条无法识别`);
  }
  const id = normalizeId(record.id);
  if (!id) throw new SyncError(`期数导出的第 ${position} 条缺少 id`);
  const source = fieldSource(record);
  const status = readSelectName(source["状态"]);
  if (status == null) throw new SyncError(`期数页 ${id} 缺少可以识别的状态`);
  const number = readNumber(source["期号"]);
  const date = readDate(source["日期"]);
  const intro = readRichText(source["导读"]);
  const entryIds = readRelationIds(source["条目"]);

  if (status === "草稿") {
    return { kind: "draft", id, entryIds: entryIds ?? [] };
  }
  const label = Number.isInteger(number) && number >= 0 ? formatIssueLabel(number) : `期数页 ${id}`;
  if (status !== "已发布") {
    throw new SyncError(`${label}的状态无法识别：${status}。只接受「已发布」或「草稿」。`);
  }
  if (!Number.isInteger(number) || number < 0) {
    throw new SyncError(`期数页 ${id} 的期号无效：${String(number)}`);
  }
  if (date == null) throw new SyncError(`${formatIssueLabel(number)}的日期需要是 YYYY-MM-DD`);
  if (typeof intro !== "string") throw new SyncError(`${formatIssueLabel(number)}缺少导读`);
  if (entryIds == null) throw new SyncError(`${formatIssueLabel(number)}的条目关系无效`);
  if (new Set(entryIds).size !== entryIds.length) {
    throw new SyncError(`${formatIssueLabel(number)}的条目关系里有重复 id`);
  }
  const cover = readOptionalImagePath(source["封面"], `${formatIssueLabel(number)}的封面路径`);
  return { kind: "published", id, number, date, intro, entryIds, cover };
}

function readLooseText(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return null;
  if ("title" in value) return readTitle(value);
  if ("rich_text" in value) return readRichText(value);
  if ("select" in value || "status" in value) return readSelectName(value);
  return null;
}

function splitAliases(text) {
  if (typeof text !== "string" || text.trim().length === 0) return [];
  return text
    .split(/[\s,，;；]+/)
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.length > 0);
}

function invalidCatalog(message) {
  return { ok: false, reason: "invalid", message };
}

/**
 * 把栏目库整理成网站使用的栏目。
 * 名称、标识、顺序、说明、颜色都来自 Notion。不合格时整库不用，避免只显示一半。
 */
export function parseCategoryCatalog(data) {
  const records = Array.isArray(data) ? data : data && typeof data === "object" && Array.isArray(data.results) ? data.results : null;
  if (!records) return invalidCatalog("栏目数据无法识别");
  if (records.length === 0) return { ok: false, reason: "empty" };

  const parsed = [];
  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];
    const position = index + 1;
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      return invalidCatalog(`栏目库的第 ${position} 条无法识别`);
    }
    const id = normalizeId(record.id);
    if (!id) return invalidCatalog(`栏目库的第 ${position} 条缺少 id`);
    const source = fieldSource(record);
    const nameText = readTitle(source["名称"]);
    const name = typeof nameText === "string" ? nameText.trim() : "";
    const slugText = readLooseText(source["标识"]);
    const slug = typeof slugText === "string" ? slugText.trim().toLowerCase() : "";
    const order = readNumber(source["顺序"]);
    const descriptionText = readLooseText(source["说明"]);
    const description = typeof descriptionText === "string" ? descriptionText.trim() : "";
    const colorText = readLooseText(source["颜色"]);
    const color = typeof colorText === "string" ? colorText.trim().toLowerCase() : "";
    const iconText = readLooseText(source["图标"]);
    const iconRaw = typeof iconText === "string" ? iconText.trim() : "";
    const aliasText = readLooseText(source["旧标识"]);
    const aliases = splitAliases(typeof aliasText === "string" ? aliasText : "");
    const label = name.length > 0 ? name : id;

    if (name.length === 0) return invalidCatalog(`栏目「${label}」缺少名称`);
    if (!isCategorySlug(slug)) return invalidCatalog(`栏目「${label}」的标识无效：${slug || "（空）"}`);
    if (typeof order !== "number" || !Number.isFinite(order)) {
      return invalidCatalog(`栏目「${label}」的顺序需要是数字`);
    }
    if (!isCategoryColor(color)) return invalidCatalog(`栏目「${label}」的颜色需要是 #RRGGBB`);
    if (iconRaw.length > 0 && !CATEGORY_ICON_IDS.includes(iconRaw)) {
      return invalidCatalog(`栏目「${label}」的图标无法识别：${iconRaw}`);
    }
    for (const alias of aliases) {
      if (!isCategorySlug(alias)) return invalidCatalog(`栏目「${label}」的旧标识无效：${alias}`);
    }
    parsed.push({ id, slug, name, description, order, color, iconId: iconRaw, aliases });
  }

  parsed.sort((left, right) => left.order - right.order);
  const slugs = new Set();
  const orders = new Set();
  for (const category of parsed) {
    if (slugs.has(category.slug)) return invalidCatalog(`栏目标识重复：${category.slug}`);
    slugs.add(category.slug);
    if (orders.has(category.order)) return invalidCatalog(`栏目顺序重复：${category.order}`);
    orders.add(category.order);
  }
  const seenAliases = new Set();
  for (const category of parsed) {
    for (const alias of category.aliases) {
      if (alias === category.slug || slugs.has(alias) || seenAliases.has(alias)) {
        return invalidCatalog(`栏目旧标识和现用标识冲突：${alias}`);
      }
      seenAliases.add(alias);
    }
  }

  const categories = parsed.map((category, index) => ({
    id: category.id,
    slug: category.slug,
    name: category.name,
    description: category.description,
    iconId: category.iconId || CATEGORY_ICON_IDS[index % CATEGORY_ICON_IDS.length],
    color: category.color,
    aliases: category.aliases,
  }));
  return { ok: true, categories };
}

function resolveEntrySlug(source, label, issue, categoryCatalog) {
  if (!categoryCatalog) {
    const categoryName = readSelectName(source["分类"]);
    const slug = categoryName == null ? undefined : CATEGORY_NAME_TO_SLUG.get(categoryName);
    if (!slug) throw new SyncError(`${formatIssueLabel(issue.number)}有未知分类：${categoryName ?? "（空）"}`);
    return slug;
  }
  const relation = readRelationIds(source["所属栏目"]);
  if (relation == null) throw new SyncError(`${formatIssueLabel(issue.number)}的条目「${label}」缺少所属栏目`);
  if (relation.length !== 1) {
    throw new SyncError(`${formatIssueLabel(issue.number)}的条目「${label}」必须且只能属于一个栏目`);
  }
  const category = categoryCatalog.find((item) => item.id === relation[0]);
  if (!category) throw new SyncError(`${formatIssueLabel(issue.number)}的条目「${label}」的所属栏目不在栏目库里`);
  return category.slug;
}

function parseEntryRecord(record, index, issuesById, categoryCatalog) {
  const position = index + 1;
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw new SyncError(`条目导出的第 ${position} 条无法识别`);
  }
  const id = normalizeId(record.id);
  if (!id) throw new SyncError(`条目导出的第 ${position} 条缺少 id`);
  const source = fieldSource(record);
  const title = readTitle(source["标题"]);
  const label = typeof title === "string" && title.trim().length > 0 ? title.trim() : id;
  const issueIds = readRelationIds(source["所属期"]);
  if (issueIds == null) throw new SyncError(`条目「${label}」的所属期无效`);
  if (issueIds.length !== 1) throw new SyncError(`条目「${label}」必须且只能属于一期`);
  const issue = issuesById.get(issueIds[0]);
  if (!issue) throw new SyncError(`条目「${label}」的所属期不在期数导出里`);
  if (issue.kind === "draft") return { kind: "draft", id, issueId: issue.id };

  const slug = resolveEntrySlug(source, label, issue, categoryCatalog);
  const order = readNumber(source["顺序"]);
  if (typeof order !== "number" || !Number.isFinite(order)) {
    throw new SyncError(`${formatIssueLabel(issue.number)}的条目「${label}」的顺序需要是数字`);
  }
  const summary = readRichText(source["梳理"]);
  const sourceUrl = readUrl(source["来源链接"]);
  const sourceName = readRichText(source["来源名"]);
  const image = readOptionalImagePath(source["配图"], `${formatIssueLabel(issue.number)}的条目「${label}」配图路径`);
  const entry = {
    title: typeof title === "string" ? title : "",
    summary: typeof summary === "string" ? summary : "",
    sourceUrl: typeof sourceUrl === "string" ? sourceUrl : "",
    sourceName: typeof sourceName === "string" ? sourceName : "",
  };
  if (typeof image === "string") entry.image = image;
  return {
    kind: "published",
    id,
    issueId: issue.id,
    slug,
    order,
    entry,
  };
}

function sameMembers(left, right) {
  if (left.size !== right.size) return false;
  for (const id of left) {
    if (!right.has(id)) return false;
  }
  return true;
}

function relationMismatch(issue, linkedIds, relationIds) {
  const missing = [...relationIds].filter((id) => !linkedIds.has(id)).sort();
  const extra = [...linkedIds].filter((id) => !relationIds.has(id)).sort();
  const parts = [`${formatIssueLabel(issue.number)}的「条目」关系和条目库的「所属期」不一致。`];
  if (missing.length > 0) parts.push(`期数里有、但条目未指回这一期：${missing.join("、")}`);
  if (extra.length > 0) parts.push(`条目指到这一期、但期数的条目关系里没有：${extra.join("、")}`);
  return parts.join("");
}

function indexById(records, parse, label) {
  const map = new Map();
  records.forEach((record, index) => {
    const parsed = parse(record, index);
    if (map.has(parsed.id)) throw new SyncError(`${label}导出里有重复的页面 id：${parsed.id}`);
    map.set(parsed.id, parsed);
  });
  return map;
}

export function buildPublishedIssues(issuesData, entriesData, categoryCatalog = null) {
  const issuesById = indexById(readPages(issuesData, "期数"), parseIssueRecord, "期数");
  const issues = [...issuesById.values()];
  const seenNumbers = new Set();
  for (const issue of issues) {
    if (issue.kind !== "published") continue;
    if (seenNumbers.has(issue.number)) throw new SyncError(`已发布数据的期号重复：${issue.number}`);
    seenNumbers.add(issue.number);
  }

  const entriesById = indexById(
    readPages(entriesData, "条目"),
    (record, index) => parseEntryRecord(record, index, issuesById, categoryCatalog),
    "条目",
  );

  const publishedEntries = new Map();
  for (const entry of entriesById.values()) {
    if (entry.kind !== "published") continue;
    const list = publishedEntries.get(entry.issueId) ?? [];
    list.push(entry);
    publishedEntries.set(entry.issueId, list);
  }

  const built = [];
  for (const issue of issues) {
    if (issue.kind !== "published") continue;
    const linked = publishedEntries.get(issue.id) ?? [];
    const linkedIds = new Set(linked.map((entry) => entry.id));
    const relationIds = new Set(issue.entryIds);
    if (!sameMembers(linkedIds, relationIds)) {
      throw new SyncError(relationMismatch(issue, linkedIds, relationIds));
    }

    const slugOrder = categoryCatalog ? categoryCatalog.map((item) => item.slug) : CATEGORY_SLUGS;
    const nameBySlug = new Map(
      categoryCatalog
        ? categoryCatalog.map((item) => [item.slug, item.name])
        : CATEGORY_SLUGS.map((slug) => [slug, SLUG_TO_NAME.get(slug) ?? slug]),
    );
    const grouped = new Map(slugOrder.map((slug) => [slug, []]));
    for (const entry of linked) {
      const bucket = grouped.get(entry.slug);
      if (!bucket) throw new SyncError(`${formatIssueLabel(issue.number)}有未知分类：${entry.slug}`);
      if (bucket.some((item) => item.order === entry.order)) {
        const categoryName = nameBySlug.get(entry.slug) ?? entry.slug;
        throw new SyncError(`${formatIssueLabel(issue.number)}的「${categoryName}」里有重复的顺序：${entry.order}`);
      }
      bucket.push(entry);
    }

    const entries = {};
    for (const slug of slugOrder) {
      const bucket = grouped.get(slug);
      if (!bucket || bucket.length === 0) continue;
      bucket.sort((left, right) => left.order - right.order);
      entries[slug] = bucket.map((item) => item.entry);
    }
    const issueRecord = { number: issue.number, date: issue.date, intro: issue.intro, entries };
    if (typeof issue.cover === "string") issueRecord.cover = issue.cover;
    built.push(issueRecord);
  }

  const slugOrder = categoryCatalog ? categoryCatalog.map((item) => item.slug) : undefined;
  return normalizeIssues(built, "已发布数据", slugOrder);
}
