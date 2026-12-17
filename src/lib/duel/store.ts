import "server-only";
import { adminClient } from "../supabase/server";
import type { DuelState } from "./engine";

/**
 * Where duel state lives. With Supabase configured it is the `duel_match` table (shared by every server
 * instance); without it, an in-process map, which is enough for `npm run dev` on one machine.
 * `save` is compare-and-set on `version`, so two lock-ins racing on different instances can't overwrite each other.
 */
export interface DuelStore {
  get(id: string): Promise<DuelState | null>;
  byCode(code: string): Promise<DuelState | null>;
  insert(s: DuelState): Promise<void>;
  /** Returns false if someone else saved first. */
  save(s: DuelState, expectedVersion: number): Promise<boolean>;
}

const g = globalThis as unknown as { __duels?: Map<string, DuelState> };
const mem = (g.__duels ??= new Map());

const memoryStore: DuelStore = {
  async get(id) {
    return mem.get(id) ?? null;
  },
  async byCode(code) {
    for (const s of mem.values()) if (s.code === code) return s;
    return null;
  },
  async insert(s) {
    mem.set(s.id, s);
  },
  async save(s, expected) {
    const cur = mem.get(s.id);
    if (!cur || cur.version !== expected) return false;
    mem.set(s.id, { ...s, version: expected + 1 });
    return true;
  },
};

function supabaseStore(): DuelStore | null {
  const db = adminClient();
  if (!db) return null;
  return {
    async get(id) {
      const { data } = await db.from("duel_match").select("state").eq("id", id).maybeSingle();
      return (data?.state as DuelState) ?? null;
    },
    async byCode(code) {
      const { data } = await db.from("duel_match").select("state").eq("code", code).order("created_at", { ascending: false }).limit(1).maybeSingle();
      return (data?.state as DuelState) ?? null;
    },
    async insert(s) {
      const { error } = await db.from("duel_match").insert({ id: s.id, code: s.code, state: s, version: s.version, status: s.status });
      if (error) throw error;
    },
    async save(s, expected) {
      const next = { ...s, version: expected + 1 };
      const { data, error } = await db
        .from("duel_match")
        .update({ state: next, version: expected + 1, status: s.status, updated_at: new Date().toISOString() })
        .eq("id", s.id)
        .eq("version", expected)
        .select("id");
      if (error) throw error;
      return (data?.length ?? 0) > 0;
    },
  };
}

export function duelStore(): DuelStore {
  return supabaseStore() ?? memoryStore;
}
