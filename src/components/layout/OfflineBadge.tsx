import { CloudOff, RefreshCw, Cloud } from "lucide-react";
import { useOfflineSync } from "@/lib/offline";

export function OfflineBadge() {
  const { online, pending, syncing } = useOfflineSync();
  if (online && pending === 0 && !syncing) {
    return (
      <span
        className="hidden md:inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-mono uppercase tracking-[0.14em] text-secondary-fg"
        title="Connected · all entries synced"
      >
        <Cloud className="w-3.5 h-3.5" /> Synced
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-1 border text-[10px] font-mono uppercase tracking-[0.14em]"
      style={{ borderColor: online ? "var(--accent-primary)" : "#F59E0B", color: online ? "var(--accent-primary)" : "#F59E0B" }}
      title={online ? "Syncing queued entries" : "Offline — entries are saved on this device and sync automatically"}
    >
      {online ? <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} /> : <CloudOff className="w-3.5 h-3.5" />}
      {online ? (syncing ? "Syncing" : `${pending} to sync`) : `Offline${pending ? ` · ${pending}` : ""}`}
    </span>
  );
}
