import type { ReactNode } from "react";
import { CropMarks, MicroLabel } from "./Marks";

export function TaskPanel({ title, className = "", children }: { title: string; className?: string; children?: ReactNode }) {
  return (
    <div className={`relative border border-line bg-white/90 p-3 ${className}`}>
      <CropMarks />
      <MicroLabel>{title}</MicroLabel>
      {children && <div className="mt-2.5">{children}</div>}
    </div>
  );
}
