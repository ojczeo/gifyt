const DATABASE_NAME = "gifyt-local-gallery";
const STORE_NAME = "gifs";

function openGalleryDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("This browser does not support local GIF storage."));
      return;
    }

    const request = window.indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open the local GIF gallery."));
  });
}

function runGalleryRequest(mode, createRequest) {
  return openGalleryDatabase().then((database) => new Promise((resolve, reject) => {
    let result;
    let settled = false;
    let transaction;
    let request;
    try {
      transaction = database.transaction(STORE_NAME, mode);
      request = createRequest(transaction.objectStore(STORE_NAME));
    } catch (error) {
      database.close();
      reject(error);
      return;
    }

    request.onsuccess = () => {
      result = request.result;
    };

    transaction.oncomplete = () => {
      settled = true;
      database.close();
      resolve(result);
    };

    transaction.onabort = () => {
      if (settled) return;
      settled = true;
      database.close();
      reject(transaction.error || request.error || new Error("The local GIF gallery operation failed."));
    };

    transaction.onerror = () => {
      if (settled) return;
      settled = true;
      database.close();
      reject(transaction.error || request.error || new Error("The local GIF gallery operation failed."));
    };
  }));
}

export async function listGalleryGifs() {
  const gifs = await runGalleryRequest("readonly", (store) => store.getAll());
  return gifs
    .sort((first, second) => second.createdAt - first.createdAt)
    .map(({ bytes, ...gif }) => ({ ...gif, blob: new Blob([bytes], { type: "image/gif" }) }));
}

export async function saveGalleryGif(blob, width, height) {
  if (!(blob instanceof Blob) || blob.type !== "image/gif") {
    throw new Error("Only generated GIF images can be saved to the gallery.");
  }

  const id = typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const bytes = await blob.arrayBuffer();

  return runGalleryRequest("readwrite", (store) => store.add({
    id,
    bytes,
    width,
    height,
    createdAt: Date.now(),
  }));
}

export function clearGalleryGifs() {
  return runGalleryRequest("readwrite", (store) => store.clear());
}
