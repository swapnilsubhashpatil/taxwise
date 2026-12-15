import { useEffect, useState } from "react";
import { api, type UiSession } from "../lib/api.ts";

export function useSessionStream(id: string | null): { session: UiSession | null; lost: boolean } {
  const [session, setSession] = useState<UiSession | null>(null);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    setSession(null);
    setLost(false);
    if (!id) return;
    const source = new EventSource(api.streamUrl(id));
    source.onmessage = (event) => {
      setLost(false);
      setSession(JSON.parse(event.data as string) as UiSession);
    };
    source.onerror = () => setLost(true);
    return () => source.close();
  }, [id]);

  return { session, lost };
}
