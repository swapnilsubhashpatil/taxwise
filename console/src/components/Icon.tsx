import {
  Alert02Icon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowReloadHorizontalIcon,
  Calculator01Icon,
  Calendar03Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  CircleIcon,
  Clock01Icon,
  Files01Icon,
  HelpCircleIcon,
  JusticeScale01Icon,
  LinkSquare02Icon,
  Loading03Icon,
  PlayIcon,
  SquareLock02Icon,
  StopIcon,
  TaskDone01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { cx } from "../lib/format.ts";

const ICONS = {
  alert: Alert02Icon,
  chevron: ArrowDown01Icon,
  back: ArrowLeft01Icon,
  reset: ArrowReloadHorizontalIcon,
  numbers: Calculator01Icon,
  deadline: Calendar03Icon,
  denied: CancelCircleIcon,
  done: CheckmarkCircle02Icon,
  idle: CircleIcon,
  waiting: Clock01Icon,
  files: Files01Icon,
  question: HelpCircleIcon,
  decide: JusticeScale01Icon,
  external: LinkSquare02Icon,
  running: Loading03Icon,
  run: PlayIcon,
  blocked: SquareLock02Icon,
  stop: StopIcon,
  act: TaskDone01Icon,
  team: UserGroupIcon,
};

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <HugeiconsIcon
      icon={ICONS[name]}
      size={size}
      strokeWidth={1.5}
      color="currentColor"
      aria-hidden="true"
      className={cx("shrink-0", name === "running" && "spin", className)}
    />
  );
}
