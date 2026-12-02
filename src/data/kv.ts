export interface KeyValueStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

const DB_NAME = 'playoff-picture';
const STORE = 'kv';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.addEventListener('upgradeneeded', () => request.result.createObjectStore(STORE));
    request.addEventListener('success', () => resolve(request.result));
    request.addEventListener('error', () => reject(request.error));
  });
}

function wrap<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.addEventListener('success', () => resolve(request.result));
    request.addEventListener('error', () => reject(request.error));
  });
}

export function indexedDbStore(): KeyValueStore {
  let db: Promise<IDBDatabase> | null = null;
  const open = () => (db ??= openDb());
  return {
    async get(key) {
      try {
        const store = (await open()).transaction(STORE).objectStore(STORE);
        return await wrap(store.get(key));
      } catch {
        return undefined;
      }
    },
    async set(key, value) {
      try {
        const store = (await open()).transaction(STORE, 'readwrite').objectStore(STORE);
        await wrap(store.put(value, key));
      } catch {
        return;
      }
    },
  };
}

export function memoryStore(): KeyValueStore & { readonly size: number } {
  const map = new Map<string, unknown>();
  return {
    get size() {
      return map.size;
    },
    get: (key) => Promise.resolve(map.get(key)),
    set: (key, value) => {
      map.set(key, value);
      return Promise.resolve();
    },
  };
}
