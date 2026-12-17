import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { entryImagePaths, selectBackSheets, sliverIsQuiet, sliverLooksQuiet } from "../src/lib/cover-stack.mjs";

const POS_BL = "0% 100%";
const POS_BR = "100% 100%";

function issue(partial) {
  return {
    number: partial.number ?? 1,
    date: "2026-12-12",
    intro: "导读",
    entries: partial.entries ?? {},
    ...partial,
  };
}

function entry(image) {
  return {
    title: "标题",
    summary: "梳理",
    sourceUrl: "https://example.com",
    sourceName: "来源",
    ...(image ? { image } : {}),
  };
}

function rgba(width, height, paint) {
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = paint(x, y);
      const index = (y * width + x) * 4;
      pixels[index] = r;
      pixels[index + 1] = g;
      pixels[index + 2] = b;
      pixels[index + 3] = a;
    }
  }
  return pixels;
}

test("新栏目标识下的配图也能做封面后层", () => {
  const paths = entryImagePaths(
    issue({
      number: 4,
      entries: { "custom-one": [entry("/issues/4/news-1.png")] },
    }),
  );
  assert.deepEqual(paths, ["/issues/4/news-1.png"]);
});

test("后层只用这一期的条目配图，封面、重复路径和别的期都不算", () => {
  const paths = entryImagePaths(
    issue({
      number: 4,
      cover: "/issues/4/cover.png",
      entries: {
        news: [entry("/issues/4/news-1.png"), entry("/issues/4/news-1.png"), entry("/issues/4/cover.png")],
        tools: [entry("/issues/4/tools-1.png"), entry()],
        reads: [entry("/issues/3/reads-1.png")],
      },
    }),
  );
  assert.deepEqual(paths, ["/issues/4/news-1.png", "/issues/4/tools-1.png"]);
});

test("没有干净窄边时两张都是空白纸", () => {
  const sheets = selectBackSheets(
    issue({
      entries: { news: [entry("/issues/4/news-1.png"), entry("/issues/4/news-2.png")] },
    }),
    () => false,
  );
  assert.deepEqual(sheets, { b1: null, b2: null });
});

test("只有一张合适的配图时两张后层都用它，并错开两个角", () => {
  const sheets = selectBackSheets(
    issue({
      number: 4,
      entries: { news: [entry("/issues/4/news-2.png"), entry("/issues/4/news-1.png")] },
    }),
    (src) => src.endsWith("news-1.png"),
  );
  assert.deepEqual(sheets, {
    b1: { src: "/issues/4/news-1.png", objectPosition: POS_BL },
    b2: { src: "/issues/4/news-1.png", objectPosition: POS_BR },
  });
});

test("两张都合适时各用一张，不拿别的期来凑", () => {
  const sheets = selectBackSheets(
    issue({
      number: 8,
      entries: {
        news: [entry("/issues/8/news-1.png")],
        tools: [entry("/issues/8/tools-1.png"), entry("/issues/7/news-1.png")],
      },
    }),
    () => true,
  );
  assert.equal(sheets.b1.src, "/issues/8/news-1.png");
  assert.equal(sheets.b1.objectPosition, POS_BL);
  assert.equal(sheets.b2.src, "/issues/8/tools-1.png");
  assert.equal(sheets.b2.objectPosition, POS_BR);
});

test("某个角会切到内容时不用那个角", () => {
  const sheets = selectBackSheets(
    issue({ number: 4, entries: { news: [entry("/issues/4/news-1.png")] } }),
    (src, position) => src.endsWith("news-1.png") && position === POS_BR,
  );
  assert.equal(sheets.b1.objectPosition, POS_BR);
  assert.equal(sheets.b2.objectPosition, POS_BR);
});

test("画面中间的字被正面盖住，露出来的窄边没有字就可以用", () => {
  const width = 320;
  const height = 180;
  const centerText = rgba(width, height, (x, y) => {
    const inText = x > 110 && x < 210 && y > 70 && y < 110;
    return inText ? [255, 255, 255, 255] : [12, 22, 48, 255];
  });
  assert.equal(sliverLooksQuiet(width, height, centerText, POS_BR), true);
  assert.equal(sliverLooksQuiet(width, height, centerText, POS_BL), true);

  const edgeText = rgba(width, height, (x, y) => {
    const inText = x > 280 && x < 318 && y > 20 && y < 150;
    return inText ? [255, 255, 255, 255] : [12, 22, 48, 255];
  });
  assert.equal(sliverLooksQuiet(width, height, edgeText, POS_BR), false);
});

test("第 00 期只用星空配图做后层，网页截图不露出来", () => {
  const published = JSON.parse(readFileSync(new URL("../src/data/published-issues.json", import.meta.url), "utf8"));
  const issue00 = published.issues[0];
  assert.equal(sliverIsQuiet("/issues/00/news-1.png", POS_BL), true);
  assert.equal(sliverIsQuiet("/issues/00/news-1.png", POS_BR), true);
  assert.equal(sliverIsQuiet("/issues/00/news-2.png", POS_BR), false);
  assert.equal(sliverIsQuiet("/issues/00/tools-2.png", POS_BR), false);
  assert.equal(sliverIsQuiet("/issues/00/news-2.png", POS_BL), false);
  assert.equal(sliverIsQuiet("/issues/00/tools-2.png", POS_BL), false);

  const sheets = selectBackSheets(issue00, sliverIsQuiet);
  assert.deepEqual(sheets, {
    b1: { src: "/issues/00/news-1.png", objectPosition: POS_BL },
    b2: { src: "/issues/00/news-1.png", objectPosition: POS_BR },
  });
});

test("读不了的图片当成不合适，页面仍可以只放空白纸", () => {
  assert.equal(sliverIsQuiet("/issues/00/missing.png", POS_BR), false);
  assert.equal(sliverIsQuiet("https://example.com/a.png", POS_BR), false);
});
