import fs from 'fs';
import path from 'path';
import { createWavBuffer } from './audioGenerator.ts';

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
  source: 'manual_upload' | 'extension_yandex' | 'extension_vk' | 'extension_spotify' | 'extension_youtube_music' | 'seed';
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

export function initDatabase() {
  ensureDirectories();
  const db = readDB();

  // If no tracks exist, generate high-quality demo audio files
  if (db.tracks.length === 0) {
    console.log('[Music Cloud] Initializing demo audio library...');
    const seedTracks = [
      {
        id: 'track-seed-1',
        title: 'Midnight Highway (Synthwave)',
        artist: 'Kavinsky Drift',
        album: 'Neon Horizon',
        year: 2025,
        genre: 'Synthwave / Retrowave',
        duration: 16,
        bitrate: 320,
        format: 'wav' as const,
        style: 'synthwave' as const,
        cover: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80',
        source: 'seed' as const,
      },
      {
        id: 'track-seed-2',
        title: 'Lo-Fi Chill Rain & Vinyl',
        artist: 'Kyoto Coffee Beats',
        album: 'Late Night Studies Vol. 3',
        year: 2024,
        genre: 'Lo-Fi Hip Hop',
        duration: 18,
        bitrate: 256,
        format: 'wav' as const,
        style: 'lofi' as const,
        cover: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=600&auto=format&fit=crop&q=80',
        source: 'seed' as const,
      },
      {
        id: 'track-seed-3',
        title: 'Northern Lights Resonance',
        artist: 'Solaris Collective',
        album: 'Atmospheres & Space',
        year: 2026,
        genre: 'Ambient / Space',
        duration: 20,
        bitrate: 320,
        format: 'wav' as const,
        style: 'ambient' as const,
        cover: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&auto=format&fit=crop&q=80',
        source: 'seed' as const,
      },
      {
        id: 'track-seed-4',
        title: 'Elysian Nocturne in D',
        artist: 'Valeria Rostova',
        album: 'Modern Classical Reverie',
        year: 2025,
        genre: 'Neo-Classical',
        duration: 15,
        bitrate: 320,
        format: 'wav' as const,
        style: 'piano' as const,
        cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80',
        source: 'seed' as const,
      },
    ];

    for (const seed of seedTracks) {
      const filename = `${seed.id}.wav`;
      const filePath = path.join(UPLOAD_AUDIO_DIR, filename);
      const audioBuffer = createWavBuffer(seed.duration, seed.style);
      fs.writeFileSync(filePath, audioBuffer);

      db.tracks.push({
        id: seed.id,
        title: seed.title,
        artist: seed.artist,
        album: seed.album,
        year: seed.year,
        genre: seed.genre,
        duration: seed.duration,
        bitrate: seed.bitrate,
        format: seed.format,
        size: audioBuffer.length,
        filename: filename,
        coverUrl: seed.cover,
        source: seed.source,
        createdAt: new Date().toISOString(),
        playsCount: Math.floor(Math.random() * 24) + 1,
        favorite: seed.id === 'track-seed-1',
      });
    }

    // Create default playlist
    db.playlists.push({
      id: 'pl-favorites',
      name: 'Starred & Ingested',
      description: 'Quick collection of favorite tracks and browser extension ingests',
      trackIds: ['track-seed-1', 'track-seed-2'],
      coverUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    writeDB(db);
    console.log('[Music Cloud] Initialized demo tracks and playlists.');
  }
}
