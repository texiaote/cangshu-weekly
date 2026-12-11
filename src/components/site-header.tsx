import Link from "next/link";

export type NavCurrent = "home" | "archive" | "categories";

const NAV_ITEMS: readonly { id: NavCurrent; href: string; label: string }[] = [
  { id: "home", href: "/", label: "首页" },
  { id: "archive", href: "/archive/", label: "往期" },
  { id: "categories", href: "/categories/", label: "分类" },
];

export function SiteHeader({ current }: { current: NavCurrent | null }) {
  return (
    <header className="site-header">
      <div className="wrap">
        <div className="masthead-card">
          <img
            className="mascot"
            src="/assets/hamster-pencil.png"
            alt="戴圆眼镜、坐着敲笔记本的卡通仓鼠"
            width={754}
            height={825}
          />
          <div className="brand-text">
            <h1 className="site-name">
              <Link href="/">仓鼠周刊</Link>
            </h1>
            <p className="tagline">每周整理 AI 与科技的见闻</p>
          </div>
        </div>
        <nav className="nav" aria-label="主导航">
          {NAV_ITEMS.map((item) => (
            <Link key={item.id} href={item.href} aria-current={current === item.id ? "page" : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
