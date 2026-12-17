#!/usr/bin/env node
/**
 * 把 Notion 两个库导出的 JSON 写成 src/data/published-issues.json。
 * 只读本地文件，不联网，也不读取密钥。校验失败时不会改输出文件。
 * 网站发布不依赖这个脚本。它只用来更新仓库里的回退数据。
 *
 * 用法：npm run sync:issues -- <期数.json> <条目.json> [--out 输出路径]
 */

import { readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SyncError, buildPublishedIssues } from "../src/data/notion-pages.mjs";

const DEFAULT_OUT = resolve(dirname(fileURLToPath(import.meta.url)), "../src/data/published-issues.json");

function parseArgs(argv) {
  const positional = [];
  let outPath = null;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--out") {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) throw new SyncError("缺少 --out 的路径");
      outPath = value;
      index += 1;
      continue;
    }
    if (arg.startsWith("--")) throw new SyncError(`无法识别的参数：${arg}`);
    positional.push(arg);
  }
  if (positional.length !== 2) {
    throw new SyncError("用法：npm run sync:issues -- <期数.json> <条目.json> [--out 输出路径]");
  }
  return {
    issuesPath: resolve(positional[0]),
    entriesPath: resolve(positional[1]),
    outPath: resolve(outPath ?? DEFAULT_OUT),
  };
}

function readJson(path, label) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    const missing = error && error.code === "ENOENT";
    throw new SyncError(`无法读取${label}文件 ${path}：${missing ? "文件不存在" : error.message}`);
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new SyncError(`无法解析${label} JSON（${path}）：${error.message}`);
  }
}

function writeAtomic(path, data) {
  const temporary = `${path}.${process.pid}.tmp`;
  try {
    writeFileSync(temporary, `${JSON.stringify({ issues: data }, null, 2)}\n`, "utf8");
    renameSync(temporary, path);
  } catch (error) {
    try {
      unlinkSync(temporary);
    } catch {
      // 临时文件可能尚未创建。
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new SyncError(`无法写入 ${path}：${message}`);
  }
}

function main() {
  try {
    const args = parseArgs(process.argv.slice(2));
    const issues = buildPublishedIssues(readJson(args.issuesPath, "期数"), readJson(args.entriesPath, "条目"));
    writeAtomic(args.outPath, issues);
    console.log(`已写入 ${issues.length} 期到 ${args.outPath}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exitCode = 1;
  }
}

function invokedDirectly() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(resolve(entry)).href;
}

if (invokedDirectly()) main();
