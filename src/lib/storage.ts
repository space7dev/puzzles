import type { PuzzleImage } from "../types/puzzle";

/** Shared IndexedDB key/value store for every game's saves and settings. */
let database: Promise<IDBDatabase> | undefined;
function openDatabase() {
  return (database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("piece-by-piece", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("session");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Storage unavailable"));
  }));
}

export async function loadRecord(key: string): Promise<unknown> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("session").objectStore("session").get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveRecord(key: string, value: unknown) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("session", "readwrite");
    transaction.objectStore("session").put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

/** Ids of removed pictures, so a stale tab can't add them back. */
const REMOVED_KEY = "images:removed";
const idOf = (item: unknown) => (item as PuzzleImage | null)?.id;

/**
 * Saves pictures by merging with what is already stored, in one transaction.
 * A stale tab must never drop pictures that another tab added, so the latest
 * version of each picture (by id) wins and nothing is dropped, except
 * pictures that were removed on purpose.
 */
export async function saveImages(images: PuzzleImage[]) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("session", "readwrite");
    const store = transaction.objectStore("session");
    const removedRequest = store.get(REMOVED_KEY);
    const request = store.get("images");
    request.onsuccess = () => {
      const removed = new Set<unknown>(
        Array.isArray(removedRequest.result) ? removedRequest.result : [],
      );
      const stored: unknown[] = Array.isArray(request.result)
        ? request.result
        : [];
      const latest = new Map(
        images.filter((image) => !removed.has(image.id)).map((image) => [image.id, image]),
      );
      const merged: unknown[] = stored
        .filter((item) => !removed.has(idOf(item)))
        .map((item) => {
          const id = idOf(item);
          const replacement = typeof id === "string" && latest.get(id);
          if (replacement) latest.delete(id);
          return replacement || item;
        });
      store.put([...merged, ...latest.values()], "images");
    };
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

/** Removes a picture for good, in every tab. */
export async function removeImage(id: string) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("session", "readwrite");
    const store = transaction.objectStore("session");
    const removedRequest = store.get(REMOVED_KEY);
    const request = store.get("images");
    request.onsuccess = () => {
      const removed = Array.isArray(removedRequest.result) ? removedRequest.result : [];
      if (!removed.includes(id)) store.put([...removed, id], REMOVED_KEY);
      if (Array.isArray(request.result))
        store.put(
          request.result.filter((item: unknown) => idOf(item) !== id),
          "images",
        );
    };
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

/**
 * Reads, changes and writes one record in a single transaction, so two tabs
 * updating it at once can't lose each other's changes.
 */
export async function updateRecord<T>(
  key: string,
  change: (current: unknown) => T,
): Promise<T> {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction("session", "readwrite");
    const store = transaction.objectStore("session");
    let result: T;
    const request = store.get(key);
    request.onsuccess = () => {
      result = change(request.result);
      store.put(result, key);
    };
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}
