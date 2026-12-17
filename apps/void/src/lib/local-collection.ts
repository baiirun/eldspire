/**
 * A named list of records kept in the browser's localStorage.
 * Characters use it now; other play tools can keep their own collections the same way.
 */
export type StorageLike = Pick<Storage, "getItem" | "setItem">;

export type StoredRecord = { id: string; updatedAt: string };

type Envelope<T> = { version: number; records: T[] };

export function browserStorage(): StorageLike | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

export function createLocalCollection<T extends StoredRecord>(
  key: string,
  version: number,
  storage: () => StorageLike | undefined = browserStorage,
) {
  function readAll(): T[] {
    const raw = storage()?.getItem(key);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as Envelope<T>;
      return parsed.version === version && Array.isArray(parsed.records) ? parsed.records : [];
    } catch {
      return [];
    }
  }

  function writeAll(records: T[]) {
    storage()?.setItem(key, JSON.stringify({ version, records } satisfies Envelope<T>));
  }

  return {
    /** Most recently changed first. */
    list(): T[] {
      return readAll().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    get(id: string): T | undefined {
      return readAll().find((record) => record.id === id);
    },
    save(record: T): T {
      const saved = { ...record, updatedAt: new Date().toISOString() };
      const records = readAll().filter((existing) => existing.id !== record.id);
      writeAll([saved, ...records]);
      return saved;
    },
    remove(id: string) {
      writeAll(readAll().filter((record) => record.id !== id));
    },
  };
}

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
