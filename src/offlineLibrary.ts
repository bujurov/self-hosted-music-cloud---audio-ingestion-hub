import { Track } from './types';

const DATABASE_NAME = 'auracloud-offline';
const DATABASE_VERSION = 1;
const TRACK_STORE = 'tracks';

export interface OfflineTrack {
  userId: string;
  track: Track;
  audio: Blob;
  cover?: Blob;
  savedAt: number;
  size: number;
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
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Не удалось открыть локальное хранилище.'));
  });
}

export async function listOfflineTracks(userId: string): Promise<OfflineTrack[]> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction(TRACK_STORE, 'readonly').objectStore(TRACK_STORE).index('byUser').getAll(userId);
    request.onsuccess = () => resolve(request.result as OfflineTrack[]);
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
