import type { Issue } from "@/data/types";
import { type CoverBackSheet, selectBackSheets, sliverIsQuiet } from "@/lib/cover-stack.mjs";
import { formatIssueLabel } from "@/lib/paths";

export function IssueCover({ issue }: { issue: Issue }) {
  if (!issue.cover) return null;
  const backs = selectBackSheets(issue, sliverIsQuiet);
  return (
    <figure className="cover-stack">
      <BackSheetView sheet={backs.b2} place="b2" />
      <BackSheetView sheet={backs.b1} place="b1" />
      <span className="sheet front">
        <span className="tape tape-l" aria-hidden="true" />
        <span className="tape tape-r" aria-hidden="true" />
        <span className="paper">
          <img src={issue.cover} alt={`${formatIssueLabel(issue.number)}封面`} width={1280} height={720} />
        </span>
      </span>
    </figure>
  );
}

function BackSheetView({ sheet, place }: { sheet: CoverBackSheet | null; place: "b1" | "b2" }) {
  const positionClass = sheet?.objectPosition === "0% 100%" ? "pos-bl" : "pos-br";
  return (
    <span className={sheet ? `sheet back ${place} ${positionClass}` : `sheet back ${place}`} aria-hidden="true">
      <span className="paper">{sheet ? <img src={sheet.src} alt="" /> : null}</span>
    </span>
  );
}
