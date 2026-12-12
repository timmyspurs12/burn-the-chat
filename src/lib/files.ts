/**
 * Browser-local evidence file storage (IndexedDB).
 *
 * Files selected by the user are persisted in the browser's IndexedDB — never
 * sent to any server, never put in the case record itself. The case record keeps
 * metadata only (fileName/fileSize/hasFile). Retrieval is on demand (preview /
 * download), never automatic on read.
 *
 * Safe to import anywhere: every function is a no-op outside the browser (SSR,
 * Node) and swallows individual storage failures.
 */

const DB_NAME = "gridproof-files";
const STORE = "evidence-files";
const DB_VERSION = 1;

interface EvidenceFileRow {
  id: string;
  blob: Blob;
  name: string;
  size: number;
  type: string;
  savedAt: string;
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isBrowser()) {
      reject(new Error("IndexedDB is not available in this environment"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}

/** Run one mutation and resolve with its result, or reject honestly. */
async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const request = run(store);
    tx.oncomplete = () => {
      db.close();
      resolve(request.result);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("IndexedDB transaction failed"));
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error("IndexedDB request failed"));
    };
  });
}

/** Persist one evidence file's bytes. */
export async function saveEvidenceFile(id: string, file: File): Promise<void> {
  const row: EvidenceFileRow = {
    id,
    blob: file,
    name: file.name,
    size: file.size,
    type: file.type,
    savedAt: new Date().toISOString(),
  };
  await withStore("readwrite", (store) => store.put(row) as IDBRequest<IDBValidKey>);
}

/**
 * Load a previously stored file. Returns null when the bytes are not present
 * (storage cleared, evicted, or never written) — callers must degrade honestly.
 */
export async function loadEvidenceFile(
  id: string,
): Promise<{ blob: Blob; name: string; size: number; type: string } | null> {
  try {
    const row = await withStore<EvidenceFileRow | undefined>("readonly", (store) => store.get(id));
    if (!row) return null;
    return { blob: row.blob, name: row.name, size: row.size, type: row.type };
  } catch {
    return null;
  }
}

/** Delete one file. */
export async function deleteEvidenceFile(id: string): Promise<void> {
  try {
    await withStore("readwrite", (store) => store.delete(id) as IDBRequest<IDBValidKey | undefined>);
  } catch {
    /* best effort */
  }
}

/** Delete every stored file. Used only when the whole case set is discarded. */
export async function clearEvidenceFiles(): Promise<void> {
  try {
    await withStore("readwrite", (store) => store.clear() as IDBRequest<undefined>);
  } catch {
    /* best effort */
  }
}
