import { useEffect, useState } from "react";

export function useElapsed(startedAt: number | null, live: boolean): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);
  return startedAt ? Math.max(0, Math.round((now - startedAt) / 1000)) : 0;
}
