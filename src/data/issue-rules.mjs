import { FALLBACK_CATEGORY_SLUGS } from "./category-catalog.mjs";

/**
 * 期数校验。网站读取和同步脚本共用这一份，避免两边规则走样。
 * CATEGORY_SLUGS 只用于栏目库不可用时的回退数据。
 * Notion 栏目库启用后，标识和顺序由调用方传入，不经过这份名单。
 */

export const CATEGORY_SLUGS = FALLBACK_CATEGORY_SLUGS;

// 期号 0 是测试期：页面写成「第 00 期」，地址段是 00。其余期号不补零。
export function formatIssueLabel(number) {
  return number === 0 ? "第 00 期" : `第 ${number} 期`;
}

export function issueSegment(number) {
  return number === 0 ? "00" : String(number);
}

export function parseIssueSegment(value) {
  if (typeof value !== "string") return null;
  if (value === "0" || value === "00") return 0;
  if (!/^[1-9]\d*$/.test(value)) return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number)) return null;
  return number;
}

function invalidEntry(number) {
  return new Error(`${formatIssueLabel(number)}有条目缺少标题、梳理、来源名或 https 来源链接`);
}

function normalizeImagePath(value, label) {
  if (value == null) return null;
  if (typeof value !== "string") throw new Error(`${label}无效`);
  const path = value.trim();
  if (path.length === 0) return null;
  // Notion 上传文件的地址会过期。页面只保存这个站内路径，请求时再去换当前地址。
  if (/^\/notion-image\/[0-9a-f]{32}\/(cover|image)\/$/.test(path)) return path;
  const safe =
    path.startsWith("/") &&
    !path.includes("..") &&
    !path.includes("//") &&
    !path.includes("\\") &&
    !path.includes("://") &&
    !/\s/.test(path) &&
    /^\/[A-Za-z0-9._/-]+$/.test(path) &&
    /\.(png|jpe?g|webp|gif|avif)$/i.test(path);
  if (!safe) throw new Error(`${label}无效：${path}`);
  return path;
}

function normalizeEntry(item, number) {
  if (!item || typeof item !== "object") throw invalidEntry(number);
  const title = typeof item.title === "string" ? item.title.trim() : "";
  const summary = typeof item.summary === "string" ? item.summary.trim() : "";
  const sourceUrl = typeof item.sourceUrl === "string" ? item.sourceUrl.trim() : "";
  const sourceName = typeof item.sourceName === "string" ? item.sourceName.trim() : "";
  if (title.length === 0 || summary.length === 0 || sourceName.length === 0 || !sourceUrl.startsWith("https://")) {
    throw invalidEntry(number);
  }
  const entry = { title, summary, sourceUrl, sourceName };
  const image = normalizeImagePath(item.image, `${formatIssueLabel(number)}的条目「${title}」配图路径`);
  if (image) entry.image = image;
  return entry;
}

function normalizeIssue(issue, sourceLabel, allowedSlugs) {
  if (!issue || typeof issue !== "object") {
    throw new Error(`${sourceLabel}里有无法识别的期`);
  }
  const number = issue.number;
  if (!Number.isInteger(number) || number < 0) {
    throw new Error(`${sourceLabel}的期号无效：${String(number)}`);
  }
  if (typeof issue.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(issue.date)) {
    throw new Error(`${formatIssueLabel(number)}的日期需要是 YYYY-MM-DD`);
  }
  if (typeof issue.intro !== "string" || issue.intro.trim().length === 0) {
    throw new Error(`${formatIssueLabel(number)}缺少导读`);
  }
  if (!issue.entries || typeof issue.entries !== "object" || Array.isArray(issue.entries)) {
    throw new Error(`${formatIssueLabel(number)}的条目格式无效`);
  }

  const slugs = allowedSlugs ?? CATEGORY_SLUGS;
  const slugSet = new Set(slugs);
  for (const key of Object.keys(issue.entries)) {
    if (!slugSet.has(key)) {
      throw new Error(`${formatIssueLabel(number)}有未知分类：${key}`);
    }
  }

  const entries = {};
  for (const slug of slugs) {
    const list = issue.entries[slug];
    if (list == null) continue;
    if (!Array.isArray(list)) {
      throw new Error(`${formatIssueLabel(number)}的条目格式无效`);
    }
    if (list.length === 0) continue;
    entries[slug] = list.map((item) => normalizeEntry(item, number));
  }

  const entryCount = slugs.reduce((total, slug) => total + (entries[slug]?.length ?? 0), 0);
  if (entryCount === 0) {
    throw new Error(`${formatIssueLabel(number)}没有任何条目`);
  }

  const normalized = { number, date: issue.date, intro: issue.intro.trim(), entries };
  const cover = normalizeImagePath(issue.cover, `${formatIssueLabel(number)}的封面路径`);
  if (cover) normalized.cover = cover;
  return normalized;
}

export function normalizeIssues(issues, sourceLabel, allowedSlugs) {
  if (!Array.isArray(issues)) {
    throw new Error(`${sourceLabel}不是数组`);
  }
  const seen = new Set();
  const normalized = [];
  for (const issue of issues) {
    const result = normalizeIssue(issue, sourceLabel, allowedSlugs);
    if (seen.has(result.number)) {
      throw new Error(`${sourceLabel}的期号重复：${result.number}`);
    }
    seen.add(result.number);
    normalized.push(result);
  }
  normalized.sort((a, b) => b.number - a.number);
  return normalized;
}
