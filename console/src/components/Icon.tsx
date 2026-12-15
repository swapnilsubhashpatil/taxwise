import {
  Activity01Icon,
  Add01Icon,
  Alert02Icon,
  ArrowRight01Icon,
  BotIcon,
  Cancel01Icon,
  CloudUploadIcon,
  Coins01Icon,
  DashboardSquare01Icon,
  Delete02Icon,
  Folder01Icon,
  LibraryIcon,
  Search01Icon,
  SecurityCheckIcon,
  WorkHistoryIcon,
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
  activity: Activity01Icon,
  add: Add01Icon,
  forward: ArrowRight01Icon,
  agent: BotIcon,
  close: Cancel01Icon,
  upload: CloudUploadIcon,
  cost: Coins01Icon,
  dashboard: DashboardSquare01Icon,
  remove: Delete02Icon,
  cases: Folder01Icon,
  library: LibraryIcon,
  search: Search01Icon,
  audit: SecurityCheckIcon,
  runs: WorkHistoryIcon,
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
