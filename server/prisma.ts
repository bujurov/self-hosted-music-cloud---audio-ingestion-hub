import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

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
        displayName: 'Administrator',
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

  const demoTracks = await prisma.track.findMany({ where: { source: 'seed' }, select: { id: true, filename: true } });
  const demoPlaylists = await prisma.playlist.findMany({
    where: { OR: [{ id: { in: ['pl_favorites', 'pl-favorites'] } }, { name: { in: ['AuraCloud Favorites', 'Starred & Ingested'] } }] },
    select: { id: true },
  });
  const demoTargetIds = [...demoTracks.map((track) => track.id), ...demoPlaylists.map((playlist) => playlist.id)];
  if (demoTargetIds.length > 0) {
    await prisma.$transaction([
      prisma.shareLink.deleteMany({ where: { targetId: { in: demoTargetIds } } }),
      prisma.playlist.deleteMany({ where: { id: { in: demoPlaylists.map((playlist) => playlist.id) } } }),
      prisma.track.deleteMany({ where: { id: { in: demoTracks.map((track) => track.id) } } }),
    ]);
    for (const track of demoTracks) {
      try { await fs.promises.unlink(path.join(UPLOAD_AUDIO_DIR, track.filename)); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
    }
    console.log(`[BOOTSTRAP] Removed ${demoTracks.length} demo tracks and ${demoPlaylists.length} demo playlists.`);
  }

  console.log(`[BOOTSTRAP] Ready. Database active with admin "${adminUsername}".`);
}
