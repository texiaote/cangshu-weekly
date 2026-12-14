import { isUsingPlaceholderIssues } from "@/data/issues";

export async function SiteFooter() {
  const caption = (await isUsingPlaceholderIssues())
    ? "仓鼠周刊 · 占位数据（示例内容均为占位文字）"
    : "仓鼠周刊";
  return (
    <footer className="site-footer">
      <div className="wrap">
        <span className="foot-card">
          <img src="/assets/hamster-pencil-small.png" alt="" width={377} height={412} />
          {caption}
        </span>
      </div>
    </footer>
  );
}
