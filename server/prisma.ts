import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { createWavBuffer } from './audioGenerator.ts';

export const prisma = new PrismaClient();

export const UPLOAD_AUDIO_DIR = path.join(process.cwd(), 'uploads', 'audio');
export const UPLOAD_COVER_DIR = path.join(process.cwd(), 'uploads', 'covers');

export function ensureStorageDirectories() {
  if (!fs.existsSync(UPLOAD_AUDIO_DIR)) fs.mkdirSync(UPLOAD_AUDIO_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_COVER_DIR)) fs.mkdirSync(UPLOAD_COVER_DIR, { recursive: true });
}

export async function bootstrapDatabase() {
  ensureStorageDirectories();

  const adminUsername = (process.env.ADMIN_USERNAME || 'admin').trim();
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin_secure_password_123';

  // 1. Auto-create or ensure Admin user exists
  let admin = await prisma.user.findUnique({
    where: { username: adminUsername },
  });

  if (!admin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    admin = await prisma.user.create({
      data: {
        username: adminUsername,
        displayName: 'Главный Администратор',
        passwordHash,
        role: 'admin',
        isActive: true,
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
      },
    });
    console.log(`[BOOTSTRAP] Created initial administrator account: "${adminUsername}"`);
  } else if (admin.role !== 'admin') {
    // Ensure admin role
    await prisma.user.update({
      where: { id: admin.id },
      data: { role: 'admin' },
    });
  }

  // 2. Ensure default extension API key
  const existingKey = await prisma.extensionKey.findFirst();
  if (!existingKey) {
    await prisma.extensionKey.create({
      data: {
        name: 'Personal Chrome & Firefox Extension',
        key: 'mc_live_9a87f2bc4e104d8bb631ae74',
        createdById: admin.id,
      },
    });
  }

  // 3. Migrate from db.json if database is empty
  const tracksCount = await prisma.track.count();
  const jsonDbPath = path.join(process.cwd(), 'data', 'db.json');

  if (tracksCount === 0 && fs.existsSync(jsonDbPath)) {
    try {
      const raw = fs.readFileSync(jsonDbPath, 'utf-8');
      const data = JSON.parse(raw);
      if (Array.isArray(data.tracks) && data.tracks.length > 0) {
        console.log(`[BOOTSTRAP] Migrating ${data.tracks.length} tracks from JSON to Prisma SQLite...`);
        for (const t of data.tracks) {
          await prisma.track.create({
            data: {
              id: t.id,
              title: t.title,
              artist: t.artist,
              album: t.album,
              year: t.year ? Number(t.year) : null,
              genre: t.genre || 'Music',
              duration: Number(t.duration) || 180,
              bitrate: t.bitrate ? Number(t.bitrate) : 320,
              format: t.format || 'mp3',
              size: Number(t.size) || 0,
              filename: t.filename,
              coverUrl: t.coverUrl || null,
              source: t.source || 'manual_upload',
              sourceUrl: t.sourceUrl || null,
              playsCount: Number(t.playsCount) || 0,
              favorite: Boolean(t.favorite),
              uploaderId: admin.id,
              createdAt: t.createdAt ? new Date(t.createdAt) : new Date(),
            },
          });
        }
      }

      if (Array.isArray(data.playlists) && data.playlists.length > 0) {
        for (const p of data.playlists) {
          const playlist = await prisma.playlist.create({
            data: {
              id: p.id,
              name: p.name,
              description: p.description || null,
              coverUrl: p.coverUrl || null,
              createdById: admin.id,
              createdAt: p.createdAt ? new Date(p.createdAt) : new Date(),
            },
          });

          if (Array.isArray(p.trackIds)) {
            for (let i = 0; i < p.trackIds.length; i++) {
              const trackId = p.trackIds[i];
              const exists = await prisma.track.findUnique({ where: { id: trackId } });
              if (exists) {
                await prisma.playlistTrack.create({
                  data: {
                    playlistId: playlist.id,
                    trackId,
                    position: i,
                  },
                });
              }
            }
          }
        }
      }
    } catch (e) {
      console.error('[BOOTSTRAP] Error migrating db.json:', e);
    }
  }

  // 4. Seed demo tracks if still 0
  const currentCount = await prisma.track.count();
  if (currentCount === 0) {
    console.log('[BOOTSTRAP] Seeding demo audio tracks...');
    const demoTracks: Array<{
      id: string;
      title: string;
      artist: string;
      album: string;
      year: number;
      genre: string;
      duration: number;
      filename: string;
      style: 'ambient' | 'synthwave' | 'lofi' | 'piano';
      coverUrl: string;
      bitrate: number;
    }> = [
      {
        id: 'track_seed_1',
        title: 'Кибернетический Закат',
        artist: 'AuraCloud Synthesizer',
        album: 'Neon Horizons 2026',
        year: 2026,
        genre: 'Synthwave / Retrowave',
        duration: 24,
        filename: 'seed_cyber_sunset.wav',
        style: 'synthwave',
        coverUrl: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=600&auto=format&fit=crop&q=80',
        bitrate: 320,
      },
      {
        id: 'track_seed_2',
        title: 'Утренняя Роса (Morning Dew)',
        artist: 'Aura Lo-Fi Sessions',
        album: 'Coffee & Code Vol. 1',
        year: 2025,
        genre: 'Lo-Fi Chillhop',
        duration: 20,
        filename: 'seed_morning_dew.wav',
        style: 'lofi',
        coverUrl: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=600&auto=format&fit=crop&q=80',
        bitrate: 320,
      },
      {
        id: 'track_seed_3',
        title: 'Глубокий Космос (Deep Space Drift)',
        artist: 'Stellar Pulse',
        album: 'Orbit Chronicles',
        year: 2026,
        genre: 'Ambient / Space',
        duration: 30,
        filename: 'seed_deep_space.wav',
        style: 'ambient',
        coverUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&auto=format&fit=crop&q=80',
        bitrate: 320,
      },
    ];

    for (const d of demoTracks) {
      const filePath = path.join(UPLOAD_AUDIO_DIR, d.filename);
      if (!fs.existsSync(filePath)) {
        const buffer = createWavBuffer(d.duration, d.style);
        fs.writeFileSync(filePath, buffer);
      }
      const stat = fs.existsSync(filePath) ? fs.statSync(filePath) : { size: 102400 };

      await prisma.track.create({
        data: {
          id: d.id,
          title: d.title,
          artist: d.artist,
          album: d.album,
          year: d.year,
          genre: d.genre,
          duration: d.duration,
          bitrate: d.bitrate,
          format: 'wav',
          size: stat.size,
          filename: d.filename,
          coverUrl: d.coverUrl,
          source: 'seed',
          playsCount: 14,
          favorite: true,
          uploaderId: admin.id,
        },
      });
    }

    // Create a demo playlist
    const pl = await prisma.playlist.create({
      data: {
        id: 'pl_favorites',
        name: 'Избранное AuraCloud',
        description: 'Коллекция стартовых треков облака',
        coverUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80',
        createdById: admin.id,
      },
    });

    for (let i = 0; i < demoTracks.length; i++) {
      await prisma.playlistTrack.create({
        data: {
          playlistId: pl.id,
          trackId: demoTracks[i].id,
          position: i,
        },
      });
    }
  }

  console.log(`[BOOTSTRAP] Ready. Database active with admin "${adminUsername}".`);
}
