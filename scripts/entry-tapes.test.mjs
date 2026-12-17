import assert from "node:assert/strict";
import test from "node:test";
import { TAPE_SIDES, tapesForEntry } from "../src/lib/entry-tapes.ts";

const PUBLISHED = [
  [0, 0, "OpenAI 发布新旗舰模型 GPT-6.3 Astra"],
  [0, 1, "Claude Duet 结束研究预览，取消候补名单"],
  [0, 1, "OpenPencil：能直接打开 Figma 文件的开源设计编辑器"],
];

test("每张配图的胶带是 1 到 4 条，且每条边最多一条", () => {
  for (let issue = 0; issue < 12; issue += 1) {
    for (let index = 0; index < 6; index += 1) {
      const tapes = tapesForEntry(issue, index, `条目 ${issue}-${index}`);
      assert.ok(tapes.length >= 1 && tapes.length <= 4);
      assert.equal(new Set(tapes.map((tape) => tape.side)).size, tapes.length);
      for (const tape of tapes) {
        assert.ok(TAPE_SIDES.includes(tape.side));
        assert.ok(tape.shift >= 28 && tape.shift <= 72);
      }
    }
  }
});

test("同一条两次计算得到同一种贴法", () => {
  const first = tapesForEntry(0, 0, "OpenAI 发布新旗舰模型 GPT-6.3 Astra");
  const second = tapesForEntry(0, 0, "OpenAI 发布新旗舰模型 GPT-6.3 Astra");
  assert.deepEqual(first, second);
});

test("第 00 期三张配图的数量和边不完全相同", () => {
  const layouts = PUBLISHED.map(([issueNumber, index, title]) => tapesForEntry(issueNumber, index, title));
  const counts = layouts.map((tapes) => tapes.length);
  const sides = layouts.map((tapes) => tapes.map((tape) => tape.side).sort().join("+"));
  assert.deepEqual(counts, [2, 1, 4]);
  assert.deepEqual(sides, ["bottom+left", "right", "bottom+left+right+top"]);
  assert.equal(new Set(counts).size, 3);
  assert.equal(new Set(sides.join("+").split("+")).size, 4);
});
