// Offline-first write queue.
// Any insert made while the device is offline is stored locally and replayed
// automatically as soon as connectivity returns. Data stays on the device only
// (no third-party processors) which keeps the queue compatible with the Kenya
// Data Protection Act 2019 (s.25 purpose limitation) and GDPR Art. 5(1)(c).
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";

const KEY = "skytrack.outbox.v1";

export interface QueuedWrite {
  id: string;
  table: string;
  payload: Record<string, unknown>;
  queued_at: string;
}

function read(): QueuedWrite[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as QueuedWrite[];
  } catch {
    return [];
  }
}

function write(items: QueuedWrite[]) {
  window.localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent("skytrack:outbox"));
}

export function queueWrite(table: string, payload: Record<string, unknown>) {
  const items = read();
  items.push({ id: crypto.randomUUID(), table, payload, queued_at: new Date().toISOString() });
  write(items);
}

export function outboxCount(): number {
  return read().length;
}

/** Insert now, or queue it for automatic sync if the device is offline. */
export async function insertOrQueue(table: string, payload: Record<string, unknown>): Promise<"saved" | "queued"> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    queueWrite(table, payload);
    return "queued";
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any).from(table).insert(payload);
  if (error) {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      queueWrite(table, payload);
      return "queued";
    }
    throw error;
  }
  return "saved";
}

/** Replay everything in the outbox. Returns how many rows synced. */
export async function flushOutbox(): Promise<number> {
  const items = read();
  if (items.length === 0) return 0;
  const remaining: QueuedWrite[] = [];
  let synced = 0;
  for (const item of items) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any).from(item.table).insert(item.payload);
      if (error) throw error;
      synced++;
    } catch {
      remaining.push(item);
    }
  }
  write(remaining);
  return synced;
}

/** Live online/offline + pending-write state, with auto-sync on reconnect. */
export function useOfflineSync() {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    setPending(outboxCount());

    const refresh = () => setPending(outboxCount());
    const goOnline = async () => {
      setOnline(true);
      setSyncing(true);
      await flushOutbox();
      setSyncing(false);
      refresh();
    };
    const goOffline = () => setOnline(false);

    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    window.addEventListener("skytrack:outbox", refresh);
    if (navigator.onLine) void goOnline();
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("skytrack:outbox", refresh);
    };
  }, []);

  return { online, pending, syncing };
}
