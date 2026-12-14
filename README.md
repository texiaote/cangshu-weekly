# 仓鼠周刊

每周整理 AI 与科技的见闻。站点按水彩绘本设计稿做成五个页面：首页、单期、往期、分类总览、分类详情。

页面只通过 `src/data/issues.ts` 读取周刊。这个入口在服务端读取 Notion 里状态为「已发布」的期。草稿不会出现在任何页面。Notion 密钥只放在服务端环境变量 `NOTION_TOKEN`，不写进仓库，也不要加 `NEXT_PUBLIC_` 前缀。

查询结果在服务端缓存 60 秒。在 Notion 里把一期改成「已发布」之后，大约一分钟内刷新网站就能看到。不需要重新部署，也不需要导出 Notion、运行同步脚本、改仓库数据文件，或为这一期开 PR。缓存过期后的第一次访问如果赶上重新生成，可能要再刷新一次才换上新内容。

Notion 暂时读不到（没有密钥、网络失败、接口报错），或者已发布的内容没有一期能通过校验，又或者 Notion 里还没有任何已发布的期时，网站改用 `src/data/published-issues.json`。这份文件现在是第 00 期，所以网站不会变成空白或报错页。这份文件也是空的时候，才使用 `src/data/placeholder-issues.ts` 的占位内容，页脚会标明占位数据。显示 Notion 数据或仓库里的第 00 期时，页脚都是「仓鼠周刊」。

## 本地运行

```bash
npm install
npm run dev
```

不设置 `NOTION_TOKEN` 时，页面显示仓库里的第 00 期。要在本地直接看 Notion，把密钥放在 `.env.local`（这个文件不会被 git 跟踪）：

```bash
NOTION_TOKEN=密钥
```

生产构建：

```bash
npm run build
npm start
```

构建时如果 Notion 读不到，构建仍会成功，页面先用仓库里的回退数据。运行中的服务带有密钥之后，最多约 60 秒就会改读 Notion。

## 环境变量

| 变量 | 必填 | 作用 |
| --- | --- | --- |
| `NOTION_TOKEN` | 要读 Notion 时必填 | Notion 内部集成的密钥。只放在服务端 |
| `NOTION_ISSUES_DATA_SOURCE` | 否 | 期数库的 data source ID。不填则使用「仓鼠周刊 · 期数」 |
| `NOTION_ENTRIES_DATA_SOURCE` | 否 | 条目库的 data source ID。不填则使用「仓鼠周刊 · 条目」 |

在 Vercel 项目的 Settings → Environment Variables 里添加 `NOTION_TOKEN`。Production、Preview、Development 都要填。值是 Notion 内部集成的 Internal Integration Secret，不要勾选暴露给浏览器，也不要使用 `NEXT_PUBLIC_` 前缀。

集成要能读取这两个库：在 Notion 里打开「仓鼠周刊 · 期数」和「仓鼠周刊 · 条目」，用「连接」或 Add connections 把这个集成加上。

添加或更换 `NOTION_TOKEN` 之后，重新部署一次，正在运行的函数才会带上新变量。这一次部署之后，再在 Notion 里发布新的一期就不需要重新部署。

## 页面

- `/` 最新一期，并列出最近三期往期
- `/issues/<期号>/` 单期，含上一期 / 下一期。第 00 期的地址是 `/issues/00/`，`/issues/0/` 会转到这里。其他期号仍是 `/issues/1/` 这种写法
- `/archive/` 全部期数，按期号从新到旧
- `/categories/` 四个固定分类
- `/categories/<分类标识>/` 该分类在各期里的条目

分类标识：`news` 本周大事、`tools` 好用工具、`practice` 教程与实践、`reads` 深度阅读。某一期里没有条目的分类不会画出来。

旧分类地址 `/categories/models/`、`/categories/dev/`、`/categories/research/`、`/categories/industry/`、`/categories/opinion/` 会转到 `/categories/`。

期号越大越新。新的期号不在构建时的列表里也可以直接打开。

## 发布新一期

在「仓鼠周刊 · 期数」写好一期，在「仓鼠周刊 · 条目」写好它的条目，把期的状态改成「已发布」。网站大约 60 秒内会读到它。

已发布的期号是大于等于 0 的整数，彼此不能重复。0 在页面上写成「第 00 期」。每一期至少要有一条。日期显示为 `YYYY-MM-DD`。导读、标题、梳理、来源名不能为空。来源链接必须以 `https://` 开头。分类只能是：本周大事、好用工具、教程与实践、深度阅读。同一期、同一分类里的「顺序」不能重复，数字小的排在前面。

某一期校验不通过时，网站跳过这一期，继续显示其他已发布的期，并在服务端日志里写原因。如果没有任何一期能通过，网站改用仓库里的回退数据，而不是整站报错。

### 封面和配图

文字属性「封面」和「配图」继续表示站内路径，例如 `/issues/12/cover.png`、`/issues/12/news-1.png`。对应文件放在仓库的 `public` 里。空着表示没有图。没有图的期和条目保持原来的版式。

要把图片直接放在 Notion 里、以后加图不用往仓库提交文件，需要在两个库里各加一个文件属性。这次没有改 Notion 库，需要你自己加：

**仓鼠周刊 · 期数**

- 属性名：`封面文件`
- 类型：文件和媒体（Files & media）
- 怎么填：上传一张图片。可以空着。有文件时，网站用这张图做封面，不再看文字「封面」。没有文件时，仍使用「封面」里的站内路径。

**仓鼠周刊 · 条目**

- 属性名：`配图文件`
- 类型：文件和媒体（Files & media）
- 怎么填：上传一张图片。可以空着。有文件时优先于文字「配图」。没有文件时，仍使用「配图」里的站内路径。

Notion 给上传文件的地址大约一小时就会失效。页面不写入这个临时地址，而是使用站内路径 `/notion-image/<页面 id>/cover/` 或 `/notion-image/<页面 id>/image/`。浏览器请求这个路径时，服务端再向 Notion 取当前地址，并跳转过去。跳转缓存 60 秒。换一张图之后，大约一分钟内会更新。

### 第 00 期

第 00 期目前只在 `src/data/published-issues.json` 里，不在 Notion。两个库现在是空的。

这次改动合并并部署之后，只要还没配 `NOTION_TOKEN`，或者 Notion 里还没有已发布的期，正式站仍显示第 00 期，地址仍是 `/issues/00/`。上线前不必先把第 00 期写入 Notion。

一旦 Notion 里出现任意一期「已发布」，网站只显示 Notion 里的已发布期，不再把仓库里的第 00 期拼进去。如果还想在网站上看到第 00 期，要在 Notion 里把它写成「已发布」，并写上它的条目。封面可以继续用文字路径 `/issues/00/cover.png`（文件已经在仓库里），也可以改用「封面文件」。

### Notion 里的两个库

**仓鼠周刊 · 期数**（database `433814a65eca8109ba4fe755652176c9`，data source `433814a6-5eca-81c6-b8b9-000ba9313b33`）

| 属性 | 类型 | 网站怎么用 |
| --- | --- | --- |
| 标题 | title | 不显示。网站用期号显示「第 N 期」。期号 0 显示为「第 00 期」 |
| 期号 | number | 大于等于 0 的整数。已发布的期之间不能重复 |
| 日期 | date | 显示为 `YYYY-MM-DD`。若带时间，取前面的日期 |
| 导读 | text | 不能为空 |
| 封面 | text | 可选。站内图片路径。有「封面文件」时被它取代 |
| 封面文件 | files | 可选，需要自行添加。上传一张图片 |
| 状态 | select | `草稿` 或 `已发布`。只有「已发布」会出现在网站上 |
| 条目 | relation | 指向「仓鼠周刊 · 条目」，并要和条目的「所属期」一致 |

**仓鼠周刊 · 条目**（database `433814a65eca8174b970f9625875c94e`，data source `433814a6-5eca-81c0-922c-000bbc72c212`）

| 属性 | 类型 | 网站怎么用 |
| --- | --- | --- |
| 标题 | title | 不能为空 |
| 所属期 | relation | 只能属于一期 |
| 分类 | select | 只能是：本周大事、好用工具、教程与实践、深度阅读 |
| 顺序 | number | 同一期、同一分类里不能重复。数字小的排在前面 |
| 梳理 | text | 不能为空 |
| 来源链接 | url | 必须以 `https://` 开头 |
| 来源名 | text | 不能为空 |
| 配图 | text | 可选。站内图片路径。有「配图文件」时被它取代 |
| 配图文件 | files | 可选，需要自行添加。上传一张图片 |

查询使用 `Notion-Version: 2026-03-11`。这个版本的响应会带上全部属性；库里还没有「封面文件」或「配图文件」时，网站只读文字路径，不会报错。

## 可选的离线脚本

`npm run sync:issues` 仍可以把导出的 JSON 写成 `src/data/published-issues.json`。网站运行时不会跑它，发布新一期也不需要它。它只适合更新上面说的回退文件。脚本不联网，也不读密钥。输入格式和 `scripts/fixtures` 没有改。

```bash
npm run test:sync
npm run sync:issues -- issues.json entries.json
```

## 检查

```bash
npm test
npm run typecheck
npm run build
```
