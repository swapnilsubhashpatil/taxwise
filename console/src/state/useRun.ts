import { useEffect, useState } from "react";
import { api, type UiSession } from "../lib/api.ts";
import { demoSession, demoStage, nextDemoStage, type DemoStage } from "../lib/demo.ts";
import { useSessionStream } from "./useSessionStream.ts";

export interface Run {
  session: UiSession | null;
  connecting: boolean;
  lost: boolean;
  start: () => Promise<void>;
  approve: (toolCallId: string, allow: boolean, reason?: string) => Promise<void>;
  answer: (toolCallId: string, content: string) => Promise<void>;
  cancel: () => Promise<void>;
  restart: () => Promise<void>;
}

const sameRun = (s: UiSession, caseId: string | null) => (caseId ? s.caseId === caseId : s.agent === "taxwise-batch");

function useLiveRun(caseId: string | null, enabled: boolean): Run {
  const [id, setId] = useState<string | null>(null);
  const { session, lost } = useSessionStream(id);

  useEffect(() => {
    setId(null);
    if (!enabled) return;
    api
      .sessions()
      .then((list) => setId(list.find((s) => sameRun(s, caseId))?.id ?? null))
      .catch(() => undefined);
  }, [caseId, enabled]);

  const start = async () => {
    const s = await api.startSession(caseId ? { caseId, agent: "desk" } : { agent: "batch" });
    setId(s.id);
  };

  return {
    session,
    connecting: id !== null && session === null,
    lost,
    start,
    approve: async (toolCallId, allow, reason) => {
      if (id) await api.approve(id, toolCallId, allow, reason);
    },
    answer: async (toolCallId, content) => {
      if (id) await api.answer(id, toolCallId, content);
    },
    cancel: async () => {
      if (id) await api.cancel(id);
    },
    restart: async () => {
      await api.reset();
      await start();
    },
  };
}

function useDemoRun(caseId: string | null, initial: DemoStage | null): Run {
  const [stage, setStage] = useState<DemoStage | null>(initial);
  const advance = async () => setStage((s) => (s ? nextDemoStage(s) : s));
  return {
    session: stage ? demoSession(stage, caseId) : null,
    connecting: false,
    lost: false,
    start: async () => setStage(caseId ? "working" : "triage"),
    approve: advance,
    answer: advance,
    cancel: async () => setStage(null),
    restart: async () => setStage(caseId ? "working" : "triage"),
  };
}

export function useSessionRun(id: string): Run {
  const { session, lost } = useSessionStream(id);
  return {
    session,
    connecting: session === null,
    lost,
    start: async () => undefined,
    approve: (toolCallId, allow, reason) => api.approve(id, toolCallId, allow, reason).then(() => undefined),
    answer: (toolCallId, content) => api.answer(id, toolCallId, content).then(() => undefined),
    cancel: () => api.cancel(id).then(() => undefined),
    restart: async () => {
      await api.reset();
      if (session?.caseId) location.hash = `#/case/${encodeURIComponent(session.caseId)}`;
    },
  };
}

export function useRun(caseId: string | null): Run {
  const stage = demoStage();
  const live = useLiveRun(caseId, stage === null);
  const demo = useDemoRun(caseId, stage);
  return stage ? demo : live;
}
