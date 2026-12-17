import "server-only";
import { adminClient } from "../supabase/server";

export type Ticket = { ticket: string; name: string; tokenHash: string; userId: string | null; createdAt: number; lastSeen: number; matchId: string | null };
export const TICKET_TTL_MS = 10_000;

/** Quick-match queue: in-process for local dev, `duel_queue` + `claim_duel_opponent()` on Supabase. */
export interface DuelQueue {
  enqueue(t: Ticket): Promise<void>;
  get(ticket: string): Promise<Ticket | null>;
  touch(ticket: string): Promise<void>;
  /** Pair with the oldest live waiting ticket and stamp both with matchId. Returns the opponent or null. */
  claim(ticket: string, matchId: string): Promise<Ticket | null>;
  cancel(ticket: string): Promise<void>;
}

const g = globalThis as unknown as { __duelQueue?: Map<string, Ticket> };
const mem = (g.__duelQueue ??= new Map());

const memoryQueue: DuelQueue = {
  async enqueue(t) {
    mem.set(t.ticket, t);
  },
  async get(ticket) {
    return mem.get(ticket) ?? null;
  },
  async touch(ticket) {
    const t = mem.get(ticket);
    if (t) t.lastSeen = Date.now();
  },
  async claim(ticket, matchId) {
    const me = mem.get(ticket);
    if (!me || me.matchId) return null;
    const now = Date.now();
    for (const [k, t] of mem) if (!t.matchId && now - t.lastSeen > 5 * 60_000) mem.delete(k); // tidy up
    const other = [...mem.values()]
      .filter((t) => t.ticket !== ticket && !t.matchId && now - t.lastSeen <= TICKET_TTL_MS)
      .sort((a, b) => a.createdAt - b.createdAt)[0];
    if (!other) return null;
    me.matchId = matchId;
    other.matchId = matchId;
    return other;
  },
  async cancel(ticket) {
    const t = mem.get(ticket);
    if (t && !t.matchId) mem.delete(ticket);
  },
};

function supabaseQueue(): DuelQueue | null {
  const db = adminClient();
  if (!db) return null;
  const row = (r: { ticket: string; name: string; token_hash: string; user_id?: string | null; created_at: string; last_seen?: string; match_id?: string | null }): Ticket => ({
    ticket: r.ticket,
    name: r.name,
    tokenHash: r.token_hash,
    userId: r.user_id ?? null,
    createdAt: Date.parse(r.created_at),
    lastSeen: r.last_seen ? Date.parse(r.last_seen) : Date.now(),
    matchId: r.match_id ?? null,
  });
  return {
    async enqueue(t) {
      const { error } = await db.from("duel_queue").insert({ ticket: t.ticket, name: t.name, token_hash: t.tokenHash, user_id: t.userId });
      if (error) throw error;
    },
    async get(ticket) {
      const { data } = await db.from("duel_queue").select("*").eq("ticket", ticket).maybeSingle();
      return data ? row(data) : null;
    },
    async touch(ticket) {
      await db.from("duel_queue").update({ last_seen: new Date().toISOString() }).eq("ticket", ticket);
    },
    async claim(ticket, matchId) {
      const { data, error } = await db.rpc("claim_duel_opponent", { p_ticket: ticket, p_match: matchId });
      if (error) throw error;
      const r = (data as { ticket: string; name: string; token_hash: string; user_id: string | null; created_at: string }[] | null)?.[0];
      return r ? row(r) : null;
    },
    async cancel(ticket) {
      await db.from("duel_queue").delete().eq("ticket", ticket).is("match_id", null);
    },
  };
}

export function duelQueue(): DuelQueue {
  return supabaseQueue() ?? memoryQueue;
}
