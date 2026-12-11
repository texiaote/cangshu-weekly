import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader, type NavCurrent } from "@/components/site-header";

export function SiteFrame({ current, children }: { current: NavCurrent | null; children: ReactNode }) {
  return (
    <>
      <SiteHeader current={current} />
      <main>
        <div className="wrap">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
