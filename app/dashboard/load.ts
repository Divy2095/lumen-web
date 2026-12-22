import { useEffect, useRef, useState } from "react";

export function message(error: unknown) {
  return error instanceof Error ? error.message : "Lumen could not complete this request.";
}

export function useDashboardList<T>(load: (signal: AbortSignal) => Promise<T[]>) {
  const [state, setState] = useState<{ rows: T[] | null; error: string; loading: boolean }>({
    rows: null, error: "", loading: true,
  });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState(previous => ({ ...previous, error: "", loading: true }));
    void load(controller.signal).then(
      rows => { if (!controller.signal.aborted) setState({ rows, error: "", loading: false }); },
      error => {
        if (!controller.signal.aborted) setState(previous => ({ ...previous, error: message(error), loading: false }));
      },
    );
    return () => controller.abort();
  }, [load, revision]);
  return {
    ...state,
    refresh: () => setRevision(previous => previous + 1),
    update: (change: (rows: T[]) => T[]) => setState(previous => ({
      ...previous, rows: change(previous.rows ?? []),
    })),
  };
}

export function useDashboardWrite() {
  const [busy, setBusy] = useState(false);
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => { current.current?.abort(); }, []);
  async function run(action: (signal: AbortSignal) => Promise<void>, failed: (error: unknown) => void) {
    if (current.current) return;
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    try {
      await action(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) failed(error);
    } finally {
      current.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return { busy, run };
}
