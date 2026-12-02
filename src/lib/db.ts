import type { MediaItem, PlayerSettings, Playlist } from '../types/media';

const DB_NAME = 'my-player-db';
const DB_VERSION = 1;

const STORES = {
  MEDIA: 'media',
  HANDLES: 'handles',
  BLOBS: 'blobs',
  PLAYLISTS: 'playlists',
  SETTINGS: 'settings',
} as const;

export const DEFAULT_SETTINGS: PlayerSettings = {
  theme: 'dark',
  defaultSpeed: 1,
  rememberPosition: true,
  keyboardShortcutsEnabled: true,
  defaultVolume: 0.9,
  autoplayNext: true,
  subtitles: {
    enabled: true,
    size: 'medium',
    color: 'white',
    background: 'subtle',
    position: 'bottom',
    delaySeconds: 0,
  },
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.MEDIA)) {
        db.createObjectStore(STORES.MEDIA, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.HANDLES)) {
        db.createObjectStore(STORES.HANDLES);
      }
      if (!db.objectStoreNames.contains(STORES.BLOBS)) {
        db.createObjectStore(STORES.BLOBS);
      }
      if (!db.objectStoreNames.contains(STORES.PLAYLISTS)) {
        db.createObjectStore(STORES.PLAYLISTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB.'));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error(`IndexedDB error in ${storeName}`));
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

export async function getAllMediaItems(): Promise<MediaItem[]> {
  try {
    return await withStore<MediaItem[]>(STORES.MEDIA, 'readonly', (s) => s.getAll());
  } catch {
    return [];
  }
}

export async function saveMediaItem(item: MediaItem): Promise<void> {
  await withStore(STORES.MEDIA, 'readwrite', (s) => s.put(item));
}

export async function deleteMediaItem(id: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORES.MEDIA, STORES.HANDLES, STORES.BLOBS], 'readwrite');
    tx.objectStore(STORES.MEDIA).delete(id);
    tx.objectStore(STORES.HANDLES).delete(id);
    tx.objectStore(STORES.BLOBS).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function saveFileHandle(id: string, handle: FileSystemFileHandle): Promise<void> {
  try {
    await withStore(STORES.HANDLES, 'readwrite', (s) => s.put(handle, id));
  } catch {
    // Ignore if browser does not support structured cloning of FileSystemFileHandle
  }
}

export async function getFileHandle(id: string): Promise<FileSystemFileHandle | undefined> {
  try {
    return await withStore<FileSystemFileHandle | undefined>(STORES.HANDLES, 'readonly', (s) =>
      s.get(id)
    );
  } catch {
    return undefined;
  }
}

/**
 * Optionally caches smaller local files (<= 120 MB) in IndexedDB so audio/clips
 * remain playable across reloads without requiring re-selection.
 * Large videos (> 120 MB) stay streamed from File or FileSystemFileHandle to protect memory and quota.
 */
export async function tryCacheMediaBlob(id: string, file: File): Promise<boolean> {
  const MAX_CACHE_BYTES = 120 * 1024 * 1024;
  if (file.size > MAX_CACHE_BYTES) return false;
  try {
    await withStore(STORES.BLOBS, 'readwrite', (s) => s.put(file, id));
    return true;
  } catch {
    // QuotaExceededError or private mode
    return false;
  }
}

export async function getCachedMediaBlob(id: string): Promise<File | Blob | undefined> {
  try {
    return await withStore<File | Blob | undefined>(STORES.BLOBS, 'readonly', (s) => s.get(id));
  } catch {
    return undefined;
  }
}

export async function getAllPlaylists(): Promise<Playlist[]> {
  try {
    return await withStore<Playlist[]>(STORES.PLAYLISTS, 'readonly', (s) => s.getAll());
  } catch {
    return [];
  }
}

export async function savePlaylist(playlist: Playlist): Promise<void> {
  await withStore(STORES.PLAYLISTS, 'readwrite', (s) => s.put(playlist));
}

export async function deletePlaylist(id: string): Promise<void> {
  await withStore(STORES.PLAYLISTS, 'readwrite', (s) => s.delete(id));
}

export async function getSettings(): Promise<PlayerSettings> {
  try {
    const saved = await withStore<PlayerSettings | undefined>(STORES.SETTINGS, 'readonly', (s) =>
      s.get('user_settings')
    );
    if (!saved) return DEFAULT_SETTINGS;
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      subtitles: {
        ...DEFAULT_SETTINGS.subtitles,
        ...(saved.subtitles || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: PlayerSettings): Promise<void> {
  await withStore(STORES.SETTINGS, 'readwrite', (s) => s.put(settings, 'user_settings'));
}

export async function clearAllLibraryData(): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORES.MEDIA, STORES.HANDLES, STORES.BLOBS, STORES.PLAYLISTS],
      'readwrite'
    );
    tx.objectStore(STORES.MEDIA).clear();
    tx.objectStore(STORES.HANDLES).clear();
    tx.objectStore(STORES.BLOBS).clear();
    tx.objectStore(STORES.PLAYLISTS).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
