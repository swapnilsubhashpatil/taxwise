import type { ReactNode } from "react";
import { cx } from "../lib/format.ts";
import { Icon, type IconName } from "./Icon.tsx";

export function Message({ icon, tone = "text-hushed", children }: { icon: IconName; tone?: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 py-2 text-sm" role={tone === "text-bad" ? "alert" : "status"}>
      <Icon name={icon} className={cx("mt-0.5", tone)} />
      <div className="min-w-0 text-text">{children}</div>
    </div>
  );
}
