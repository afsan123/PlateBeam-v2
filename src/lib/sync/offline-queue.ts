import type { SupabaseClient } from "@supabase/supabase-js";
import type { SyncPacket } from "./types";

const SNF_QUEUE_KEY = "platebeam_v2_snf_queue_v1";
const TERMINAL_ID_KEY = "platebeam_v2_terminal_id_v1";

let seqCounter = Date.now();

export function getTerminalId(): string {
  if (typeof window === "undefined") return "server";
  try {
    const existing = window.localStorage.getItem(TERMINAL_ID_KEY);
    if (existing) return existing;
    const created = crypto.randomUUID();
    window.localStorage.setItem(TERMINAL_ID_KEY, created);
    return created;
  } catch {
    return "terminal-local";
  }
}

export function makeIdempotencyKey(entityType: string, entityId: string, suffix?: string): string {
  const base = `${getTerminalId()}:${entityType}:${entityId}`;
  return suffix ? `${base}:${suffix}` : base;
}

export function readSnfQueue(): SyncPacket[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SNF_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SyncPacket[]) : [];
  } catch {
    return [];
  }
}

export function writeSnfQueue(queue: SyncPacket[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SNF_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore quota errors
  }
}

export function enqueueSnfPackets(
  packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">>
): SyncPacket[] {
  const existing = readSnfQueue();
  const next: SyncPacket[] = [...existing];
  for (const pkt of packets) {
    seqCounter += 1;
    next.push({
      ...pkt,
      sequence: seqCounter,
      attempts: 0,
      status: "pending",
      createdAt: new Date().toISOString(),
    });
  }
  writeSnfQueue(next);
  return next;
}

export function getInFlightEntityIds(): Set<string> {
  const ids = new Set<string>();
  for (const pkt of readSnfQueue()) {
    if (pkt.status === "pending") ids.add(pkt.entityId);
  }
  return ids;
}

export function dismissConflictPacket(packetId: string): SyncPacket[] {
  const next = readSnfQueue().filter((p) => p.id !== packetId);
  writeSnfQueue(next);
  return next;
}

function isTransientError(code?: string, message?: string): boolean {
  const msg = (message || "").toLowerCase();
  if (!code && (msg.includes("fetch") || msg.includes("network") || msg.includes("timeout"))) {
    return true;
  }
  if (code === "PGRST301" || code === "429" || code === "08006" || code === "08001") return true;
  return false;
}

export async function flushSnfQueue(
  sb: SupabaseClient,
  onConflict?: (packet: SyncPacket, reason: string) => void
): Promise<{ remaining: SyncPacket[]; flushedCount: number; hasConflict: boolean }> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const current = readSnfQueue();
    return {
      remaining: current,
      flushedCount: 0,
      hasConflict: current.some((p) => p.status === "conflict"),
    };
  }

  const queue = readSnfQueue().sort((a, b) => a.sequence - b.sequence);
  if (queue.length === 0) {
    return { remaining: [], flushedCount: 0, hasConflict: false };
  }

  const remaining: SyncPacket[] = [];
  const failedIds = new Set<string>();
  let flushedCount = 0;

  for (const pkt of queue) {
    if (pkt.status === "conflict") {
      remaining.push(pkt);
      continue;
    }

    if (pkt.dependsOnPacketId && failedIds.has(pkt.dependsOnPacketId)) {
      remaining.push(pkt);
      failedIds.add(pkt.id);
      continue;
    }

    let err: { code?: string; message?: string } | null = null;
    try {
      if (pkt.operation === "upsert") {
        const res = await sb
          .from(pkt.entityType)
          .upsert(pkt.payload, pkt.conflictTarget ? { onConflict: pkt.conflictTarget } : undefined);
        err = res.error;
      } else if (pkt.operation === "insert") {
        const res = await sb.from(pkt.entityType).insert(pkt.payload);
        err = res.error;
      } else if (pkt.operation === "update") {
        let q = sb.from(pkt.entityType).update(pkt.payload);
        for (const [k, v] of Object.entries(pkt.match || { id: pkt.entityId })) {
          q = q.eq(k, v);
        }
        const res = await q;
        err = res.error;
      } else if (pkt.operation === "delete") {
        let q = sb.from(pkt.entityType).delete();
        for (const [k, v] of Object.entries(pkt.match || { id: pkt.entityId })) {
          q = q.eq(k, v);
        }
        const res = await q;
        err = res.error;
      }
    } catch (e) {
      err = { message: e instanceof Error ? e.message : "Network error" };
    }

    if (!err || err.code === "23505") {
      flushedCount += 1;
      continue;
    }

    if (isTransientError(err.code, err.message)) {
      failedIds.add(pkt.id);
      remaining.push({
        ...pkt,
        attempts: pkt.attempts + 1,
        lastError: err.message || "Transient sync error",
      });
      continue;
    }

    // 4xx / business constraint conflict
    const conflictPkt: SyncPacket = {
      ...pkt,
      attempts: pkt.attempts + 1,
      status: "conflict",
      lastError: err.message || err.code || "Sync conflict",
    };
    remaining.push(conflictPkt);
    failedIds.add(pkt.id);
    onConflict?.(conflictPkt, conflictPkt.lastError || "Sync conflict");
  }

  writeSnfQueue(remaining);
  return {
    remaining,
    flushedCount,
    hasConflict: remaining.some((p) => p.status === "conflict"),
  };
}
