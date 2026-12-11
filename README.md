# 仓鼠周刊

每周整理 AI 与科技的见闻。站点按水彩绘本设计稿做成五个页面：首页、单期、往期、分类总览、分类详情。

这一版的周刊内容是占位数据，写在 `src/data/placeholder-issues.ts`。页面不直接读这份文件，只通过 `src/data/issues.ts` 取数。下一步接入 Notion 时，替换这个读取入口即可，页面组件不用改。当前没有连接 Notion。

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

- `/` 最新一期，并列出最近三期往期
- `/issues/<期号>/` 单期，含上一期 / 下一期
- `/archive/` 全部期数，按期号从新到旧
- `/categories/` 五个固定分类
- `/categories/<分类标识>/` 该分类在各期里的条目

分类标识：`models` 模型与产品、`dev` 开发与工具、`research` 研究与论文、`industry` 行业与公司、`opinion` 观点与长文。某一期里没有条目的分类不会画出来。

期号越大越新。在占位数据里追加一期后重新构建，首页、往期、分类和相邻期导航都会带上它。
