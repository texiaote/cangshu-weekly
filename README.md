# 仓鼠周刊

每周整理 AI 与科技的见闻。站点按水彩绘本设计稿做成五个页面：首页、单期、往期、分类总览、分类详情。

页面只通过 `src/data/issues.ts` 读取周刊。这个入口优先使用 `src/data/published-issues.json`。这份文件里没有已发布的期时，继续使用 `src/data/placeholder-issues.ts` 的占位内容，页脚仍会标明占位数据。有已发布的期时，页面显示这些期，页脚不再写「占位数据」。

网站运行时和 Vercel 构建时都不访问 Notion。Notion 密钥不要放进仓库，也不要配到 Vercel。

## 本地运行

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
npm start
```

## 页面

- `/` 最新一期的期号、日期、封面和导读，整块点进这一期。下面按期号倒序列出更早的期；没有更早的期时仍保留「往期」标题，列表为空
- `/issues/<期号>/` 单期，含上一期 / 下一期。第 00 期的地址是 `/issues/00/`，`/issues/0/` 会转到这里。其他期号仍是 `/issues/1/` 这种写法
- `/archive/` 全部期数，按期号从新到旧
- `/categories/` 四个固定分类
- `/categories/<分类标识>/` 该分类在各期里的条目

分类标识：`news` 本周大事、`tools` 好用工具、`practice` 教程与实践、`reads` 深度阅读。某一期里没有条目的分类不会画出来。

旧分类地址 `/categories/models/`、`/categories/dev/`、`/categories/research/`、`/categories/industry/`、`/categories/opinion/` 会转到 `/categories/`。

封面和条目配图都是可选的。有封面时，首页最新一期和单期页在期号下方放同一张大封面：正面是和条目配图一样的撕边纸，整张按 16:9 完整显示，不裁切；后面两张撕边纸往右下错开。后面露出的窄边只用这一期自己的条目配图，并且只露没有切到文字或主体的那一截；没有合适的配图时，后面是空白撕边纸。条目配图仍在标题上方，按原比例完整显示。首页往期列表里的小图仍是白边缩略图，按 16:9 显示；没有封面的期不放图。往期页 `/archive/` 不放封面。图片文件放在仓库的 `public` 里，按期号分目录，例如 `public/issues/12/cover.png`。数据里只记站内路径，例如 `/issues/12/cover.png`。没有图的期和条目保持原来的版式。

期号越大越新。

## 发布新一期

在 Notion 里写好一期，把状态改成「已发布」。然后在自己的电脑上从两个库导出 JSON，运行同步脚本，检查生成的数据，再用 PR 把 `src/data/published-issues.json` 更新到网站。

### Notion 里的两个库

**仓鼠周刊 · 期数**

| 属性 | 类型 | 写入网站时 |
| --- | --- | --- |
| 标题 | title | 不写入。网站用期号显示「第 N 期」。期号 0 显示为「第 00 期」 |
| 期号 | number | 大于等于 0 的整数，已发布的期之间不能重复。0 是测试期，页面上写成「第 00 期」 |
| 日期 | date | 显示为 `YYYY-MM-DD`。若带时间，取前面的日期 |
| 导读 | text | 不能为空 |
| 封面 | text 或 url | 可选。站内图片路径，例如 `/issues/12/cover.png`。空着表示没有封面 |
| 状态 | select | `草稿` 或 `已发布`。只有「已发布」会出现在网站上 |
| 条目 | relation | 指向「仓鼠周刊 · 条目」，并要和条目的「所属期」一致 |

**仓鼠周刊 · 条目**

| 属性 | 类型 | 写入网站时 |
| --- | --- | --- |
| 标题 | title | 不能为空 |
| 所属期 | relation | 只能属于一期 |
| 分类 | select | 只能是：本周大事、好用工具、教程与实践、深度阅读 |
| 顺序 | number | 同一期、同一分类里不能重复。数字小的排在前面 |
| 梳理 | text | 不能为空 |
| 来源链接 | url | 必须以 `https://` 开头 |
| 来源名 | text | 不能为空 |
| 配图 | text 或 url | 可选。站内图片路径，例如 `/issues/12/news-1.png`。空着表示这条没有配图 |

已发布的每一期至少要有一条。分类在数据文件和页面上都按上面四个分类的固定顺序排列。封面和配图只读取路径文字，脚本不会下载文件，也不会联网。把对应图片放进 `public`，再把这份数据提交到仓库。

### 从 Notion 导出

在本仓库和 Vercel 之外导出。密钥只留在你自己的电脑上。

先用数据库 ID 取出 data source ID。两个库各做一次，下面以期数库为例。数据库 ID、data source ID 和密钥都放在环境变量里，不要写进仓库：

```bash
curl -s "https://api.notion.com/v1/databases/$NOTION_ISSUES_DB" \
  -H "Authorization: Bearer $NOTION_TOKEN" \
  -H "Notion-Version: 2026-03-11"
```

响应里 `data_sources[0].id` 就是查询要用的 ID。然后把该库的页面查出来：

```bash
curl -s "https://api.notion.com/v1/data_sources/$NOTION_ISSUES_DATA_SOURCE/query" \
  -H "Authorization: Bearer $NOTION_TOKEN" \
  -H "Notion-Version: 2026-03-11" \
  -H "Content-Type: application/json" \
  -d '{"page_size":100}' \
  -o issues.json
```

条目库同样查询，保存为 `entries.json`。这里用 `Notion-Version: 2026-03-11`，响应会带上全部属性。如果改用 `2026-12-01`，必须在查询字符串里重复加上 `filter_properties`，把「标题、期号、日期、导读、封面、状态、条目」或条目库的对应属性（含「配图」）都列进去；不带这个参数时，响应里只剩标题，同步会因缺字段失败。

如果响应里 `has_more` 是 `true`，用返回的 `next_cursor` 继续查询，把每一页的 `results` 合并到同一个数组，并把合并后的 `has_more` 设为 `false`。同步脚本看到 `has_more: true` 会直接报错，避免少同步几页。

脚本接受两种 JSON：

1. Notion 查询响应，里面有 `results` 数组。
2. 页面数组。每一项可以是 Notion 页面（有 `properties`），也可以是扁平字段。

扁平的期：

```json
{
  "id": "issue-1",
  "标题": "第 1 期",
  "期号": 1,
  "日期": "2026-12-14",
  "导读": "这一期的导读。",
  "状态": "已发布",
  "条目": ["entry-1"]
}
```

扁平的条目用这些字段：`id`、`标题`、`所属期`、`分类`、`顺序`、`梳理`、`来源链接`、`来源名`。`所属期` 是 id 数组。期可以多一个可选的 `封面`，条目可以多一个可选的 `配图`，值都是站内路径。

仓库里的示例输入：

- `scripts/fixtures/published/`：两期都已发布的 Notion 查询结果
- `scripts/fixtures/published-flat/`：同样结果的扁平 JSON
- `scripts/fixtures/with-drafts/`：含草稿。草稿不会写进网站
- `scripts/fixtures/invalid-url/`：来源链接不是 https，同步会失败

可以先用示例确认脚本：

```bash
npm run test:sync
```

### 运行同步

在仓库根目录：

```bash
npm run sync:issues -- issues.json entries.json
```

脚本只读这两个本地文件，不联网，也不读密钥。它把已发布的期写成 `src/data/published-issues.json`。草稿整期跳过，连同它下面的条目。校验不通过时，终端会说明是哪一期、哪一项不合格，并且不会改动已有的数据文件，也不会留下半份 JSON。

生成的文件形如：

```json
{
  "issues": [
    {
      "number": 1,
      "date": "2026-12-14",
      "intro": "这一期的导读。",
      "cover": "/issues/1/cover.png",
      "entries": {
        "news": [
          {
            "title": "条目标题",
            "summary": "梳理",
            "sourceUrl": "https://example.com/post",
            "sourceName": "来源名",
            "image": "/issues/1/news-1.png"
          }
        ]
      }
    }
  ]
}
```

期号从新到旧。`entries` 的分类键按 `news`、`tools`、`practice`、`reads` 排列，没有条目的分类不写。同一分类里的条目按 Notion 的「顺序」从小到大排列。`cover` 和 `image` 没有时不会写进文件。上面的例子带了这两个字段，只是为了展示路径长什么样。

如果导出里没有任何已发布的期，脚本会把 `issues` 写成空数组。这时网站继续显示占位内容。

### 检查结果

1. 打开 `src/data/published-issues.json`，确认只有状态为「已发布」的期，期号、日期、导读和条目都在，没有草稿。
2. 跑校验和构建：

```bash
npm run typecheck
npm run build
```

3. 本地看页面：

```bash
npm run dev
```

看首页、`/issues/<期号>/`、`/archive/`、`/categories/` 和对应的分类页。有已发布的期时，这些页面显示这份数据，页脚是「仓鼠周刊」，不再写「占位数据」。数据文件仍是空数组时，页面应和现在的占位内容一致，页脚仍写占位数据。

确认无误后，只提交 `src/data/published-issues.json` 和你打算一起带上的改动，开 PR 更新网站。不要提交 Notion 密钥，也不必提交原始导出 JSON。
