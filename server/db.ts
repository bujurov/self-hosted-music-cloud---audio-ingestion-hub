import fs from 'fs';
import path from 'path';

export interface DBTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  year?: number;
  genre?: string;
  duration: number;
  bitrate?: number;
  format: 'mp3' | 'flac' | 'm4a' | 'ogg' | 'wav';
  size: number;
  filename: string;
  coverUrl?: string;
  source: 'manual_upload' | 'extension_yandex' | 'extension_vk' | 'extension_spotify' | 'extension_youtube_music';
  sourceUrl?: string;
  createdAt: string;
  playsCount: number;
  favorite?: boolean;
}

export interface DBPlaylist {
  id: string;
  name: string;
  description?: string;
  trackIds: string[];
  coverUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DBShareLink {
  id: string;
  token: string;
  type: 'track' | 'playlist';
  targetId: string;
  title: string;
  description?: string;
  expiresAt: string | null;
  isPublic: boolean;
  accessCount: number;
  createdAt: string;
}

export interface DBExtensionKey {
  id: string;
  name: string;
  key: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface DatabaseSchema {
  tracks: DBTrack[];
  playlists: DBPlaylist[];
  shares: DBShareLink[];
  extensionKeys: DBExtensionKey[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
export const UPLOAD_AUDIO_DIR = path.join(process.cwd(), 'uploads', 'audio');
export const UPLOAD_COVER_DIR = path.join(process.cwd(), 'uploads', 'covers');

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_AUDIO_DIR)) fs.mkdirSync(UPLOAD_AUDIO_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_COVER_DIR)) fs.mkdirSync(UPLOAD_COVER_DIR, { recursive: true });
}

export function readDB(): DatabaseSchema {
  ensureDirectories();
  if (!fs.existsSync(DB_FILE)) {
    const initial: DatabaseSchema = {
      tracks: [],
      playlists: [],
      shares: [],
      extensionKeys: [
        {
          id: 'ext-default-key',
          name: 'Personal Chrome & Firefox Extension',
          key: 'mc_live_9a87f2bc4e104d8bb631ae74',
          createdAt: new Date().toISOString(),
        },
      ],
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return { tracks: [], playlists: [], shares: [], extensionKeys: [] };
  }
}

export function writeDB(data: DatabaseSchema): void {
  ensureDirectories();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

