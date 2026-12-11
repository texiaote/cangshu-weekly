import type { Metadata } from "next";
import { SiteFrame } from "@/components/site-frame";

export const metadata: Metadata = {
  title: "没有这一页",
};

export default function NotFound() {
  return (
    <SiteFrame current={null}>
      <div className="page-head">
        <h2 className="page-title">没有这一页</h2>
        <p className="page-sub">这个地址没有对应的期数或分类。</p>
      </div>
    </SiteFrame>
  );
}
