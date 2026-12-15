import { countdown, cx, formatDate } from "../lib/format.ts";
import { Icon } from "./Icon.tsx";

export function Deadline({ iso }: { iso: string | null }) {
  if (!iso) return <span className="text-sm text-hushed">No deadline</span>;
  const due = countdown(iso);
  return (
    <span className={cx("flex items-center gap-1.5 text-sm", due.urgent ? "text-bad" : "text-hushed")} title={`Next deadline ${formatDate(iso)}`}>
      <Icon name="deadline" size={14} />
      {due.label}
    </span>
  );
}
