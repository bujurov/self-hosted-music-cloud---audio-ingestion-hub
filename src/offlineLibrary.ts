import { Playlist, Track } from './types';

const DATABASE_NAME = 'auracloud-offline';
const DATABASE_VERSION = 2;
const TRACK_STORE = 'tracks';
const PLAYLIST_STORE = 'playlists';

export interface OfflineTrack {
  userId: string;
  track: Track;
  audio: Blob;
  cover?: Blob;
  savedAt: number;
  size: number;
}

export interface OfflinePlaylist {
  userId: string;
  playlist: Playlist;
  cover?: Blob;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(TRACK_STORE)) {
        const store = database.createObjectStore(TRACK_STORE, { keyPath: ['userId', 'track.id'] });
        store.createIndex('byUser', 'userId');
      }
      if (!database.objectStoreNames.contains(PLAYLIST_STORE)) {
        const store = database.createObjectStore(PLAYLIST_STORE, { keyPath: ['userId', 'playlist.id'] });
        store.createIndex('byUser', 'userId');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local storage.'));
  });
}

export async function listOfflineTracks(userId: string): Promise<OfflineTrack[]> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const store = database.transaction(TRACK_STORE, 'readwrite').objectStore(TRACK_STORE);
    const request = store.index('byUser').getAll(userId);
    request.onsuccess = () => {
      const records = request.result as OfflineTrack[];
      const demoRecords = records.filter((record) => (record.track as unknown as { source?: string }).source === 'seed');
      demoRecords.forEach((record) => store.delete([userId, record.track.id]));
      resolve(records.filter((record) => !demoRecords.includes(record)));
    };
    request.onerror = () => reject(request.error);
    database.close();
  });
}

export async function getOfflineTrack(userId: string, trackId: string): Promise<OfflineTrack | undefined> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction(TRACK_STORE, 'readonly').objectStore(TRACK_STORE).get([userId, trackId]);
    request.onsuccess = () => resolve(request.result as OfflineTrack | undefined);
    request.onerror = () => reject(request.error);
    database.close();
  });
}

export async function saveOfflineTrack(record: OfflineTrack): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(TRACK_STORE, 'readwrite');
    transaction.objectStore(TRACK_STORE).put(record);
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error); };
    transaction.onabort = () => { database.close(); reject(transaction.error); };
  });
}

export async function deleteOfflineTrack(userId: string, trackId: string): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(TRACK_STORE, 'readwrite');
    transaction.objectStore(TRACK_STORE).delete([userId, trackId]);
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error); };
  });
}

export async function clearOfflineTracks(userId: string): Promise<void> {
  const records = await listOfflineTracks(userId);
  await Promise.all(records.map((record) => deleteOfflineTrack(userId, record.track.id)));
}

export async function listOfflinePlaylists(userId: string): Promise<Playlist[]> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const store = database.transaction(PLAYLIST_STORE, 'readwrite').objectStore(PLAYLIST_STORE);
    const request = store.index('byUser').getAll(userId);
    request.onsuccess = () => {
      const records = request.result as OfflinePlaylist[];
      const demoIds = new Set(['pl_favorites', 'pl-favorites']);
      const demoNames = new Set(['AuraCloud Favorites', 'Starred & Ingested']);
      const demoRecords = records.filter((record) => demoIds.has(record.playlist.id) || demoNames.has(record.playlist.name));
      demoRecords.forEach((record) => store.delete([userId, record.playlist.id]));
      resolve(records.filter((record) => !demoRecords.includes(record)).map((record) => ({
        ...record.playlist,
        coverUrl: record.cover ? URL.createObjectURL(record.cover) : record.playlist.coverUrl,
      })));
      database.close();
    };
    request.onerror = () => {
      database.close();
      reject(request.error);
    };
  });
}

export async function replaceOfflinePlaylists(userId: string, playlists: Playlist[]): Promise<void> {
  const records = await Promise.all(playlists.map(async (playlist): Promise<OfflinePlaylist> => {
    let cover: Blob | undefined;
    if (playlist.coverUrl && !playlist.coverUrl.startsWith('blob:') && !playlist.coverUrl.startsWith('data:')) {
      try {
        const response = await fetch(playlist.coverUrl);
        if (response.ok) cover = await response.blob();
      } catch { /* Keep playlist metadata available when a cover cannot be fetched. */ }
    }
    return { userId, playlist, cover };
  }));
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(PLAYLIST_STORE, 'readwrite');
    const store = transaction.objectStore(PLAYLIST_STORE);
    const request = store.index('byUser').getAllKeys(userId);
    request.onsuccess = () => {
      request.result.forEach((key) => store.delete(key));
      records.forEach((record) => store.put(record));
    };
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error); };
    transaction.onabort = () => { database.close(); reject(transaction.error); };
  });
}

export async function clearOfflinePlaylists(userId: string): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(PLAYLIST_STORE, 'readwrite');
    const request = transaction.objectStore(PLAYLIST_STORE).index('byUser').getAllKeys(userId);
    request.onsuccess = () => request.result.forEach((key) => transaction.objectStore(PLAYLIST_STORE).delete(key));
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error); };
    transaction.onabort = () => { database.close(); reject(transaction.error); };
  });
}
