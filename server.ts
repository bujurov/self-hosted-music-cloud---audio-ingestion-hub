import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import { createServer as createViteServer } from 'vite';
import {
  prisma,
  bootstrapDatabase,
  UPLOAD_AUDIO_DIR,
  UPLOAD_COVER_DIR,
} from './server/prisma.ts';
import {
  createToken,
  authMiddleware,
  adminMiddleware,
  optionalAuth,
} from './server/auth.ts';
import { createExtensionZip, generateExtensionFiles } from './server/extensionPackager.ts';
import { probeAudioDuration, isMpegTsFile, convertTsToCleanMp3, normalizeIngestedAudio, detectAudioContainer } from './server/audioProbe.ts';

const PORT = 3000;

// Set up Multer for handling file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'cover') {
      cb(null, UPLOAD_COVER_DIR);
    } else {
      cb(null, UPLOAD_AUDIO_DIR);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.mp3';
    const cleanName = `track_${Date.now()}_${Math.random().toString(36).substring(2, 8)}${ext}`;
    cb(null, cleanName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
});

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) callback(null, true);
    else callback(new Error('Images must be JPEG, PNG, or WebP.'));
  },
});

function isSupportedImage(file: Express.Multer.File) {
  const isJpeg = file.mimetype === 'image/jpeg' && file.buffer[0] === 0xff && file.buffer[1] === 0xd8;
  const isPng = file.mimetype === 'image/png' && file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isWebp = file.mimetype === 'image/webp' && file.buffer.toString('ascii', 0, 4) === 'RIFF' && file.buffer.toString('ascii', 8, 12) === 'WEBP';
  return isJpeg || isPng || isWebp;
}

function getImageExtension(mimeType: string) {
  return ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' } as Record<string, string>)[mimeType];
}

function getPlaylistCoverUrl(coverUrl?: string | null) {
  return coverUrl?.startsWith('/uploads/covers/') ? coverUrl : '/icons/AuraCloud.svg';
}

async function startServer() {
  const app = express();

  // Basic middlewares
  app.use(cors());
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Initialize Prisma database, auto-create admin from .env and seed initial data
  await bootstrapDatabase();

  // Static serving for uploaded cover art
  app.use('/uploads/covers', express.static(UPLOAD_COVER_DIR));

  // --- API Routes ---

  // 1. Health check
  app.get('/api/v1/health', (req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'MyCloud Music Hub (Prisma ORM SQLite)',
      version: '2.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // ==========================================
  // AUTHENTICATION & USER MANAGEMENT ROUTES
  // ==========================================

  // Login
  app.post('/api/v1/auth/login', async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: 'Логин и пароль обязательны' });
      }

      const user = await prisma.user.findFirst({
        where: {
          username: {
            equals: username.trim(),
          },
        },
      });

      if (!user) {
        return res.status(401).json({ error: 'Неверный логин или пароль' });
      }

      if (!user.isActive) {
        return res.status(403).json({ error: 'Учетная запись заблокирована администратором' });
      }

      const isValidPassword = await bcrypt.compare(password, user.passwordHash);
      if (!isValidPassword) {
        return res.status(401).json({ error: 'Неверный логин или пароль' });
      }

      const token = createToken({
        id: user.id,
        username: user.username,
        role: user.role,
      });

      res.json({
        success: true,
        token,
        user: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          avatarUrl: user.avatarUrl,
          createdAt: user.createdAt,
        },
      });
    } catch (err: any) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Ошибка сервера при авторизации' });
    }
  });

  // Get current user profile
  app.get('/api/v1/auth/me', authMiddleware, async (req: Request, res: Response) => {
    res.json({ user: req.user });
  });

  app.put('/api/v1/auth/me/avatar', authMiddleware, (req: Request, res: Response, next) => {
    imageUpload.single('avatar')(req, res, (error) => {
      if (error) return res.status(400).json({ error: error.message });
      next();
    });
  }, async (req: Request, res: Response) => {
    try {
      const file = req.file;
      if (!file) return res.status(400).json({ error: 'Choose a JPEG, PNG, or WebP image.' });
      if (!isSupportedImage(file)) return res.status(400).json({ error: 'The selected file is not a valid JPEG, PNG, or WebP image.' });

      const filename = `avatar_${req.user!.id}_${Date.now()}${getImageExtension(file.mimetype)}`;
      const avatarUrl = `/uploads/covers/${filename}`;
      await fs.promises.writeFile(path.join(UPLOAD_COVER_DIR, filename), file.buffer);
      const user = await prisma.user.update({ where: { id: req.user!.id }, data: { avatarUrl } });
      res.json({ user: { id: user.id, username: user.username, displayName: user.displayName, role: user.role, avatarUrl: user.avatarUrl, isActive: user.isActive, createdAt: user.createdAt } });
    } catch {
      res.status(500).json({ error: 'Could not update profile picture.' });
    }
  });

  // Verify Invite Token (Public endpoint for registration screen)
  app.get('/api/v1/auth/invite-info/:token', async (req: Request, res: Response) => {
    try {
      const { token } = req.params;
      const invite = await prisma.inviteToken.findUnique({
        where: { token },
        include: {
          createdBy: {
            select: {
              username: true,
              displayName: true,
            },
          },
        },
      });

      if (!invite) {
        return res.status(404).json({ valid: false, error: 'Приглашение не найдено' });
      }

      if (invite.isUsed) {
        return res.status(410).json({ valid: false, error: 'Данное приглашение уже было использовано' });
      }

      if (new Date(invite.expiresAt).getTime() < Date.now()) {
        return res.status(410).json({ valid: false, error: 'Срок действия приглашения истек' });
      }

      res.json({
        valid: true,
        note: invite.note,
        targetRole: invite.targetRole,
        creator: invite.createdBy,
        expiresAt: invite.expiresAt,
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка проверки ссылки приглашения' });
    }
  });

  // Register via Invite Link (The ONLY way to create an account!)
  app.post('/api/v1/auth/register-invite', async (req: Request, res: Response) => {
    try {
      const { token, username, displayName, password } = req.body;

      if (!token) {
        return res.status(403).json({ error: 'Регистрация возможна только по персональному приглашению от администратора' });
      }

      if (!username || !password) {
        return res.status(400).json({ error: 'Логин и пароль обязательны' });
      }

      const cleanUsername = username.trim().toLowerCase();
      if (cleanUsername.length < 3) {
        return res.status(400).json({ error: 'Логин должен содержать не менее 3 символов' });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: 'Пароль должен быть не менее 6 символов' });
      }

      // Check invite token
      const invite = await prisma.inviteToken.findUnique({
        where: { token },
      });

      if (!invite) {
        return res.status(403).json({ error: 'Недействительная ссылка приглашения' });
      }

      if (invite.isUsed) {
        return res.status(403).json({ error: 'Это приглашение уже использовано' });
      }

      if (new Date(invite.expiresAt).getTime() < Date.now()) {
        return res.status(403).json({ error: 'Срок действия приглашения истек' });
      }

      // Check if username taken
      const existingUser = await prisma.user.findUnique({
        where: { username: cleanUsername },
      });

      if (existingUser) {
        return res.status(400).json({ error: 'Пользователь с таким логином уже существует' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const cleanDisplayName = (displayName || username).trim();

      // Create user and mark invite used in transaction
      const newUser = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            username: cleanUsername,
            displayName: cleanDisplayName,
            passwordHash,
            role: invite.targetRole || 'user',
            isActive: true,
            avatarUrl: '/icons/AuraCloud.svg',
          },
        });

        await tx.inviteToken.update({
          where: { id: invite.id },
          data: {
            isUsed: true,
            usedById: user.id,
          },
        });

        return user;
      });

      const authToken = createToken({
        id: newUser.id,
        username: newUser.username,
        role: newUser.role,
      });

      res.status(201).json({
        success: true,
        message: 'Аккаунт успешно создан!',
        token: authToken,
        user: {
          id: newUser.id,
          username: newUser.username,
          displayName: newUser.displayName,
          role: newUser.role,
          avatarUrl: newUser.avatarUrl,
          createdAt: newUser.createdAt,
        },
      });
    } catch (err: any) {
      console.error('Registration error:', err);
      res.status(500).json({ error: err.message || 'Не удалось зарегистрировать пользователя' });
    }
  });

  // Verify Password Reset Token
  app.get('/api/v1/auth/reset-info/:token', async (req: Request, res: Response) => {
    try {
      const { token } = req.params;
      const resetToken = await prisma.passwordResetToken.findUnique({
        where: { token },
        include: {
          user: {
            select: {
              username: true,
              displayName: true,
            },
          },
        },
      });

      if (!resetToken) {
        return res.status(404).json({ valid: false, error: 'Ссылка сброса не найдена' });
      }

      if (resetToken.isUsed) {
        return res.status(410).json({ valid: false, error: 'Данная ссылка сброса уже была использована' });
      }

      if (new Date(resetToken.expiresAt).getTime() < Date.now()) {
        return res.status(410).json({ valid: false, error: 'Срок действия ссылки сброса истек' });
      }

      res.json({
        valid: true,
        user: resetToken.user,
        expiresAt: resetToken.expiresAt,
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка проверки ссылки сброса пароля' });
    }
  });

  // Complete Password Reset via Token
  app.post('/api/v1/auth/reset-password', async (req: Request, res: Response) => {
    try {
      const { token, newPassword } = req.body;

      if (!token || !newPassword) {
        return res.status(400).json({ error: 'Токен и новый пароль обязательны' });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'Пароль должен быть не менее 6 символов' });
      }

      const resetToken = await prisma.passwordResetToken.findUnique({
        where: { token },
      });

      if (!resetToken || resetToken.isUsed || new Date(resetToken.expiresAt).getTime() < Date.now()) {
        return res.status(400).json({ error: 'Ссылка сброса пароля недействительна или просрочена' });
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);

      await prisma.$transaction([
        prisma.user.update({
          where: { id: resetToken.userId },
          data: { passwordHash },
        }),
        prisma.passwordResetToken.update({
          where: { id: resetToken.id },
          data: { isUsed: true },
        }),
      ]);

      res.json({ success: true, message: 'Пароль успешно изменен! Теперь вы можете войти с новым паролем.' });
    } catch (err: any) {
      console.error('Password reset error:', err);
      res.status(500).json({ error: 'Ошибка при сохранении нового пароля' });
    }
  });

  // ==========================================
  // ADMIN CONTROL PANEL (Private for Admins)
  // ==========================================

  // List all users
  app.get('/api/v1/admin/users', authMiddleware, adminMiddleware, async (req: Request, res: Response) => {
    try {
      const users = await prisma.user.findMany({
        select: {
          id: true,
          username: true,
          displayName: true,
          role: true,
          avatarUrl: true,
          isActive: true,
          createdAt: true,
          _count: {
            select: {
              tracks: true,
              playlists: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      const formatted = users.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        avatarUrl: u.avatarUrl,
        isActive: u.isActive,
        createdAt: u.createdAt.toISOString(),
        tracksCount: u._count.tracks,
        playlistsCount: u._count.playlists,
      }));

      res.json({ users: formatted });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка получения списка пользователей' });
    }
  });

  // Toggle user active / blocked status
  app.post('/api/v1/admin/users/:id/toggle-active', authMiddleware, adminMiddleware, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      if (id === req.user!.id) {
        return res.status(400).json({ error: 'Нельзя заблокировать самого себя' });
      }

      const targetUser = await prisma.user.findUnique({ where: { id } });
      if (!targetUser) {
        return res.status(404).json({ error: 'Пользователь не найден' });
      }

      const updated = await prisma.user.update({
        where: { id },
        data: { isActive: !targetUser.isActive },
      });

      res.json({ success: true, isActive: updated.isActive });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка обновления статуса пользователя' });
    }
  });

  // Directly set a new password for a user (Admin override)
  app.post('/api/v1/admin/users/:id/set-password', authMiddleware, adminMiddleware, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { password } = req.body;

      if (!password || password.length < 6) {
        return res.status(400).json({ error: 'Пароль должен быть не менее 6 символов' });
      }

      const targetUser = await prisma.user.findUnique({ where: { id } });
      if (!targetUser) {
        return res.status(404).json({ error: 'Пользователь не найден' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      await prisma.user.update({
        where: { id },
        data: { passwordHash },
      });

      res.json({ success: true, message: `Пароль для пользователя ${targetUser.username} успешно обновлен` });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка установки пароля' });
    }
  });

  // Generate Password Reset Link for User
  app.post('/api/v1/admin/users/:id/reset-link', authMiddleware, adminMiddleware, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const targetUser = await prisma.user.findUnique({ where: { id } });
      if (!targetUser) {
        return res.status(404).json({ error: 'Пользователь не найден' });
      }

      // Generate secure unique token
      const token = `rst_${Math.random().toString(36).substring(2, 12)}_${Date.now().toString(36)}`;
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 48); // 48 hours validity

      await prisma.passwordResetToken.create({
        data: {
          token,
          userId: id,
          expiresAt,
        },
      });

      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
      const host = (req.headers['x-forwarded-host'] as string) || req.get('host');
      const resetUrl = `${proto}://${host}/?reset=${token}`;

      res.json({
        success: true,
        token,
        resetUrl,
        expiresAt: expiresAt.toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка генерации ссылки сброса пароля' });
    }
  });

  // Generate new Invite Link
  app.post('/api/v1/admin/invites', authMiddleware, adminMiddleware, async (req: Request, res: Response) => {
    try {
      const { note, targetRole, expiresInDays } = req.body;
      const token = `inv_${Math.random().toString(36).substring(2, 12)}_${Date.now().toString(36)}`;

      const days = expiresInDays && Number(expiresInDays) > 0 ? Number(expiresInDays) : 7;
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + days);

      const invite = await prisma.inviteToken.create({
        data: {
          token,
          createdById: req.user!.id,
          targetRole: targetRole === 'admin' ? 'admin' : 'user',
          note: note ? String(note).trim() : null,
          expiresAt,
        },
      });

      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
      const host = (req.headers['x-forwarded-host'] as string) || req.get('host');
      const inviteUrl = `${proto}://${host}/?invite=${token}`;

      res.status(201).json({
        success: true,
        invite: {
          ...invite,
          expiresAt: invite.expiresAt.toISOString(),
          createdAt: invite.createdAt.toISOString(),
          inviteUrl,
        },
      });
    } catch (err: any) {
      console.error('Invite create error:', err);
      res.status(500).json({ error: 'Ошибка создания приглашения' });
    }
  });

  // List all Invites
  app.get('/api/v1/admin/invites', authMiddleware, adminMiddleware, async (req: Request, res: Response) => {
    try {
      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
      const host = (req.headers['x-forwarded-host'] as string) || req.get('host');

      const invites = await prisma.inviteToken.findMany({
        include: {
          createdBy: {
            select: {
              username: true,
              displayName: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      const formatted = invites.map((inv) => ({
        id: inv.id,
        token: inv.token,
        targetRole: inv.targetRole,
        note: inv.note,
        isUsed: inv.isUsed,
        usedById: inv.usedById,
        expiresAt: inv.expiresAt.toISOString(),
        createdAt: inv.createdAt.toISOString(),
        inviteUrl: `${proto}://${host}/?invite=${inv.token}`,
        creator: inv.createdBy,
      }));

      res.json({ invites: formatted });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка получения списка приглашений' });
    }
  });

  // Delete / Revoke Invite
  app.delete('/api/v1/admin/invites/:id', authMiddleware, adminMiddleware, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      await prisma.inviteToken.delete({ where: { id } });
      res.json({ success: true, message: 'Приглашение отозвано' });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка удаления приглашения' });
    }
  });

  // ==========================================
  // CATALOG & TRACKS API (With Uploader Info)
  // ==========================================

  app.get('/api/v1/tracks', authMiddleware, async (req: Request, res: Response) => {
    try {
      const query = ((req.query.q as string) || '').toLowerCase().trim();
      const genre = ((req.query.genre as string) || '').trim();
      const artist = ((req.query.artist as string) || '').trim();
      const album = ((req.query.album as string) || '').trim();
      const favorite = req.query.favorite === 'true';
      const onlyMine = req.query.onlyMine === 'true' && req.user;

      const whereClause: any = {};

      if (query) {
        whereClause.OR = [
          { title: { contains: query } },
          { artist: { contains: query } },
          { album: { contains: query } },
        ];
      }

      if (genre) {
        whereClause.genre = { contains: genre };
      }

      if (artist) {
        whereClause.artist = { contains: artist };
      }

      if (album) {
        whereClause.album = { contains: album };
      }

      if (favorite) {
        whereClause.favorite = true;
      }

      if (onlyMine && req.user) {
        whereClause.uploaderId = req.user.id;
      }

      const tracks = await prisma.track.findMany({
        where: whereClause,
        include: {
          uploader: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
              role: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      const formatted = tracks.map((t) => ({
        id: t.id,
        title: t.title,
        artist: t.artist,
        album: t.album,
        year: t.year || undefined,
        genre: t.genre || 'Music',
        duration: t.duration,
        bitrate: t.bitrate || 320,
        format: t.format as any,
        size: t.size,
        filename: t.filename,
        coverUrl: t.coverUrl || undefined,
        source: t.source as any,
        sourceUrl: t.sourceUrl || undefined,
        createdAt: t.createdAt.toISOString(),
        playsCount: t.playsCount,
        favorite: t.favorite,
        uploaderId: t.uploaderId,
        uploader: t.uploader,
      }));

      res.json({ tracks: formatted, total: formatted.length });
    } catch (err: any) {
      console.error('Error getting tracks:', err);
      res.status(500).json({ error: 'Не удалось загрузить фонотеку' });
    }
  });

  app.get('/api/v1/tracks/:id', authMiddleware, async (req: Request, res: Response) => {
    try {
      const track = await prisma.track.findUnique({
        where: { id: req.params.id },
        include: {
          uploader: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
              role: true,
            },
          },
        },
      });

      if (!track) {
        return res.status(404).json({ error: 'Трек не найден' });
      }

      res.json({
        ...track,
        year: track.year || undefined,
        coverUrl: track.coverUrl || undefined,
        sourceUrl: track.sourceUrl || undefined,
        createdAt: track.createdAt.toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка получения трека' });
    }
  });

  // Audio Streaming with HTTP Range Requests (RFC 7233)
  app.get('/api/v1/tracks/stream/:id', async (req: Request, res: Response) => {
    try {
      // Require authorization for streaming private tracks
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ')
        ? authHeader.substring(7)
        : ((req.query.auth_token || req.query.token) as string);

      if (!token) {
        return res.status(401).send('Unauthorized: Token required to stream private audio');
      }

      const { verifyToken } = await import('./server/auth.ts');
      const decoded = verifyToken(token);
      if (!decoded) {
        return res.status(401).send('Unauthorized: Invalid or expired session token');
      }

      const track = await prisma.track.findUnique({ where: { id: req.params.id } });
      if (!track) {
        return res.status(404).send('Track not found');
      }

      const filePath = path.join(UPLOAD_AUDIO_DIR, track.filename);
      if (!fs.existsSync(filePath)) {
        return res.status(404).send('Audio file missing on disk');
      }

      const stat = fs.statSync(filePath);
      const fileSize = stat.size;
      const range = req.headers.range;

      const mimeTypes: Record<string, string> = {
        wav: 'audio/wav',
        mp3: 'audio/mpeg',
        flac: 'audio/flac',
        m4a: 'audio/mp4',
        ogg: 'audio/ogg',
      };
      const contentType = mimeTypes[track.format] || 'audio/mpeg';

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

        if (start >= fileSize || end >= fileSize) {
          res.status(416).set({
            'Content-Range': `bytes */${fileSize}`,
          }).send('Requested Range Not Satisfiable');
          return;
        }

        const chunkSize = end - start + 1;
        const fileStream = fs.createReadStream(filePath, { start, end });

        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Content-Type': contentType,
          'Cache-Control': 'no-cache',
        });

        fileStream.pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Length': fileSize,
          'Content-Type': contentType,
          'Accept-Ranges': 'bytes',
        });
        fs.createReadStream(filePath).pipe(res);
      }
    } catch (err: any) {
      res.status(500).send('Streaming error');
    }
  });

  // Track Upload (Multipart Form Data) with user association
  app.post(
    '/api/v1/tracks/upload',
    optionalAuth,
    upload.fields([
      { name: 'audio', maxCount: 1 },
      { name: 'cover', maxCount: 1 },
    ]),
    async (req: Request, res: Response) => {
      try {
        const files = req.files as { [fieldname: string]: Express.Multer.File[] };
        const audioFile = files?.audio?.[0];
        const coverFile = files?.cover?.[0];

        if (!audioFile) {
          return res.status(400).json({ error: 'Audio file is required' });
        }

        const ext = path.extname(audioFile.originalname).replace('.', '').toLowerCase();
        const validFormats = ['mp3', 'flac', 'm4a', 'ogg', 'wav'];
        const format = validFormats.includes(ext) ? ext : 'mp3';

        const id = `track_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

        // Cover URL
        let coverUrl = (req.body.coverUrl as string) || '';
        if (coverFile) {
          coverUrl = `/uploads/covers/${coverFile.filename}`;
        } else if (!coverUrl) {
          coverUrl = 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80';
        }

        // Identify uploader: authenticated user or admin
        let uploaderId = req.user?.id;
        if (!uploaderId) {
          const defaultAdmin = await prisma.user.findFirst({ where: { role: 'admin' } });
          uploaderId = defaultAdmin?.id;
        }

        const audioFilePath = path.join(UPLOAD_AUDIO_DIR, audioFile.filename);
        let trackDuration = req.body.duration ? Math.round(parseFloat(req.body.duration as string)) : 0;
        let trackBitrate = req.body.bitrate ? parseInt(req.body.bitrate as string, 10) : 320;

        // Automatically extract true duration from audio headers
        const probed = await probeAudioDuration(audioFilePath);
        if (probed && probed.duration > 0) {
          trackDuration = probed.duration;
          if (probed.bitrate > 0) trackBitrate = probed.bitrate;
        }
        if (!trackDuration || trackDuration <= 0) {
          trackDuration = 180;
        }

        const newTrack = await prisma.track.create({
          data: {
            id,
            title: (req.body.title as string)?.trim() || path.basename(audioFile.originalname, path.extname(audioFile.originalname)),
            artist: (req.body.artist as string)?.trim() || 'Unknown Artist',
            album: (req.body.album as string)?.trim() || 'Single Upload',
            year: req.body.year ? parseInt(req.body.year as string, 10) : new Date().getFullYear(),
            genre: (req.body.genre as string)?.trim() || 'Music',
            duration: trackDuration,
            bitrate: trackBitrate,
            format,
            size: audioFile.size,
            filename: audioFile.filename,
            coverUrl,
            source: 'manual_upload',
            uploaderId,
          },
          include: {
            uploader: {
              select: {
                id: true,
                username: true,
                displayName: true,
                avatarUrl: true,
                role: true,
              },
            },
          },
        });

        res.status(201).json({
          success: true,
          track: {
            ...newTrack,
            createdAt: newTrack.createdAt.toISOString(),
          },
        });
      } catch (err: any) {
        console.error('Upload error:', err);
        res.status(500).json({ error: err.message || 'Failed to upload track' });
      }
    }
  );

  // Update Track Metadata
  app.put('/api/v1/tracks/:id', optionalAuth, async (req: Request, res: Response) => {
    try {
      const existing = await prisma.track.findUnique({ where: { id: req.params.id } });
      if (!existing) {
        return res.status(404).json({ error: 'Track not found' });
      }

      const { title, artist, album, genre, year, coverUrl, favorite } = req.body;
      const data: any = {};
      if (title !== undefined) data.title = title.trim();
      if (artist !== undefined) data.artist = artist.trim();
      if (album !== undefined) data.album = album.trim();
      if (genre !== undefined) data.genre = genre.trim();
      if (year !== undefined) data.year = Number(year);
      if (coverUrl !== undefined) data.coverUrl = coverUrl;
      if (favorite !== undefined) data.favorite = Boolean(favorite);

      const updated = await prisma.track.update({
        where: { id: req.params.id },
        data,
        include: {
          uploader: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
              role: true,
            },
          },
        },
      });

      res.json({
        success: true,
        track: {
          ...updated,
          createdAt: updated.createdAt.toISOString(),
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка обновления трека' });
    }
  });

  // Track play count increment
  app.post('/api/v1/tracks/:id/play', async (req: Request, res: Response) => {
    try {
      const track = await prisma.track.update({
        where: { id: req.params.id },
        data: {
          playsCount: { increment: 1 },
        },
      });
      res.json({ success: true, playsCount: track.playsCount });
    } catch {
      res.json({ success: true, playsCount: 0 });
    }
  });

  // Delete track
  app.delete('/api/v1/tracks/:id', optionalAuth, async (req: Request, res: Response) => {
    try {
      const track = await prisma.track.findUnique({ where: { id: req.params.id } });
      if (!track) {
        return res.status(404).json({ error: 'Track not found' });
      }

      // Check permission: admin or uploader
      if (req.user && req.user.role !== 'admin' && track.uploaderId !== req.user.id) {
        return res.status(403).json({ error: 'Вы можете удалять только собственные треки' });
      }

      await prisma.track.delete({ where: { id: req.params.id } });

      // Remove from disk
      const audioPath = path.join(UPLOAD_AUDIO_DIR, track.filename);
      if (fs.existsSync(audioPath)) {
        try {
          fs.unlinkSync(audioPath);
        } catch (err) {
          console.error('Error removing file from disk:', err);
        }
      }

      res.json({ success: true, message: 'Track deleted' });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка удаления трека' });
    }
  });

  // ==========================================
  // PLAYLISTS API
  // ==========================================

  app.get('/api/v1/playlists', authMiddleware, async (req: Request, res: Response) => {
    try {
      const playlists = await prisma.playlist.findMany({
        include: {
          tracks: {
            orderBy: { position: 'asc' },
            select: { trackId: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const formatted = playlists.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description || '',
        coverUrl: getPlaylistCoverUrl(p.coverUrl),
        trackIds: p.tracks.map((t) => t.trackId),
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      }));

      res.json({ playlists: formatted });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка загрузки плейлистов' });
    }
  });

  app.get('/api/v1/playlists/:id', authMiddleware, async (req: Request, res: Response) => {
    try {
      const pl = await prisma.playlist.findUnique({
        where: { id: req.params.id },
        include: {
          tracks: {
            orderBy: { position: 'asc' },
            include: {
              track: {
                include: {
                  uploader: {
                    select: {
                      id: true,
                      username: true,
                      displayName: true,
                      avatarUrl: true,
                      role: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!pl) return res.status(404).json({ error: 'Playlist not found' });

      const tracks = pl.tracks.map((pt) => ({
        ...pt.track,
        createdAt: pt.track.createdAt.toISOString(),
      }));

      res.json({
        playlist: {
          id: pl.id,
          name: pl.name,
          description: pl.description || '',
          coverUrl: getPlaylistCoverUrl(pl.coverUrl),
          trackIds: tracks.map((t) => t.id),
          createdAt: pl.createdAt.toISOString(),
          updatedAt: pl.updatedAt.toISOString(),
        },
        tracks,
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка загрузки плейлиста' });
    }
  });

  app.post('/api/v1/playlists', authMiddleware, async (req: Request, res: Response) => {
    try {
      const { name, description, trackIds } = req.body;
      if (!name) return res.status(400).json({ error: 'Playlist name is required' });

      const newPl = await prisma.playlist.create({
        data: {
          name: name.trim(),
          description: (description || '').trim(),
          coverUrl: '/icons/AuraCloud.svg',
          createdById: req.user?.id,
        },
      });

      if (Array.isArray(trackIds) && trackIds.length > 0) {
        for (let i = 0; i < trackIds.length; i++) {
          await prisma.playlistTrack.create({
            data: {
              playlistId: newPl.id,
              trackId: trackIds[i],
              position: i,
            },
          });
        }
      }

      res.status(201).json({
        success: true,
        playlist: {
          id: newPl.id,
          name: newPl.name,
          description: newPl.description || '',
          coverUrl: getPlaylistCoverUrl(newPl.coverUrl),
          trackIds: Array.isArray(trackIds) ? trackIds : [],
          createdAt: newPl.createdAt.toISOString(),
          updatedAt: newPl.updatedAt.toISOString(),
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка создания плейлиста' });
    }
  });

  app.put('/api/v1/playlists/:id/cover', authMiddleware, (req: Request, res: Response, next) => {
    imageUpload.single('cover')(req, res, (error) => {
      if (error) return res.status(400).json({ error: error.message });
      next();
    });
  }, async (req: Request, res: Response) => {
    try {
      const file = req.file;
      if (!file) return res.status(400).json({ error: 'Choose a JPEG, PNG, or WebP image.' });

      if (!isSupportedImage(file)) return res.status(400).json({ error: 'The selected file is not a valid JPEG, PNG, or WebP image.' });

      const extension = getImageExtension(file.mimetype);
      const filename = `playlist_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${extension}`;
      const coverUrl = `/uploads/covers/${filename}`;
      await fs.promises.writeFile(path.join(UPLOAD_COVER_DIR, filename), file.buffer);
      const playlist = await prisma.playlist.update({ where: { id: req.params.id }, data: { coverUrl } });
      res.json({ success: true, coverUrl: playlist.coverUrl });
    } catch (err: any) {
      res.status(500).json({ error: 'Could not update playlist cover.' });
    }
  });

  app.put('/api/v1/playlists/:id', authMiddleware, async (req: Request, res: Response) => {
    try {
      const { name, description, trackIds } = req.body;

      const data: any = {};
      if (name !== undefined) data.name = name.trim();
      if (description !== undefined) data.description = description.trim();

      const pl = await prisma.playlist.update({
        where: { id: req.params.id },
        data,
      });

      if (Array.isArray(trackIds)) {
        await prisma.playlistTrack.deleteMany({ where: { playlistId: req.params.id } });
        for (let i = 0; i < trackIds.length; i++) {
          await prisma.playlistTrack.create({
            data: {
              playlistId: req.params.id,
              trackId: trackIds[i],
              position: i,
            },
          });
        }
      }

      res.json({
        success: true,
        playlist: {
          id: pl.id,
          name: pl.name,
          description: pl.description || '',
          coverUrl: getPlaylistCoverUrl(pl.coverUrl),
          trackIds: Array.isArray(trackIds) ? trackIds : [],
          createdAt: pl.createdAt.toISOString(),
          updatedAt: pl.updatedAt.toISOString(),
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка обновления плейлиста' });
    }
  });

  app.delete('/api/v1/playlists/:id', authMiddleware, async (req: Request, res: Response) => {
    try {
      await prisma.playlist.delete({ where: { id: req.params.id } });
      res.json({ success: true, message: 'Playlist deleted' });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка удаления плейлиста' });
    }
  });

  // ==========================================
  // SHARING API (Temporary Access Tokens)
  // ==========================================

  app.post('/api/v1/tracks/share', authMiddleware, async (req: Request, res: Response) => {
    try {
      const { targetId, type, title, description, expiresInHours } = req.body;

      if (!targetId || !type) {
        return res.status(400).json({ error: 'targetId and type required' });
      }

      if (type === 'track') {
        const t = await prisma.track.findUnique({ where: { id: targetId } });
        if (!t) return res.status(404).json({ error: 'Target track does not exist' });
      } else {
        const p = await prisma.playlist.findUnique({ where: { id: targetId } });
        if (!p) return res.status(404).json({ error: 'Target playlist does not exist' });
      }

      const token = `share_${Math.random().toString(36).substring(2, 12)}_${Date.now().toString(36)}`;
      let expiresAt: Date | null = null;

      if (expiresInHours && Number(expiresInHours) > 0) {
        expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + Number(expiresInHours));
      }

      const newShare = await prisma.shareLink.create({
        data: {
          token,
          type,
          targetId,
          title: title || 'Shared Music',
          description: description || '',
          expiresAt,
          isPublic: true,
          createdById: req.user?.id,
        },
      });

      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
      const host = (req.headers['x-forwarded-host'] as string) || req.get('host');

      res.status(201).json({
        success: true,
        share: {
          ...newShare,
          expiresAt: newShare.expiresAt ? newShare.expiresAt.toISOString() : null,
          createdAt: newShare.createdAt.toISOString(),
        },
        shareUrl: `${proto}://${host}/?share=${token}`,
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка создания ссылки общего доступа' });
    }
  });

  app.get('/api/v1/shares', authMiddleware, async (req: Request, res: Response) => {
    try {
      const shares = await prisma.shareLink.findMany({
        where: { createdById: req.user!.id },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ shares: shares.map((share) => ({
        ...share,
        expiresAt: share.expiresAt?.toISOString() ?? null,
        createdAt: share.createdAt.toISOString(),
      })) });
    } catch {
      res.status(500).json({ error: 'Could not load shared links' });
    }
  });

  app.delete('/api/v1/shares/:id', authMiddleware, async (req: Request, res: Response) => {
    try {
      const result = await prisma.shareLink.deleteMany({
        where: { id: req.params.id, createdById: req.user!.id },
      });
      if (!result.count) return res.status(404).json({ error: 'Share link not found' });
      res.json({ success: true });
    } catch {
      res.status(500).json({ error: 'Could not revoke share link' });
    }
  });

  // Public Share Data Inspection
  app.get('/api/v1/share/:token', async (req: Request, res: Response) => {
    try {
      const share = await prisma.shareLink.findUnique({ where: { token: req.params.token } });
      if (!share) {
        return res.status(404).json({ error: 'Share link not found or expired' });
      }

      if (!share.isPublic || (share.expiresAt && new Date(share.expiresAt).getTime() <= Date.now())) {
        return res.status(410).json({ error: 'Share link has expired' });
      }

      await prisma.shareLink.update({
        where: { id: share.id },
        data: { accessCount: { increment: 1 } },
      });

      if (share.type === 'track') {
        const track = await prisma.track.findUnique({
          where: { id: share.targetId },
          include: {
            uploader: {
              select: {
                id: true,
                username: true,
                displayName: true,
                avatarUrl: true,
              },
            },
          },
        });
        if (!track) return res.status(404).json({ error: 'Shared track no longer exists' });
        return res.json({
          share: { ...share, createdAt: share.createdAt.toISOString() },
          track: { ...track, createdAt: track.createdAt.toISOString() },
        });
      } else {
        const playlist = await prisma.playlist.findUnique({
          where: { id: share.targetId },
          include: {
            tracks: {
              orderBy: { position: 'asc' },
              include: {
                track: {
                  include: {
                    uploader: {
                      select: {
                        id: true,
                        username: true,
                        displayName: true,
                        avatarUrl: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (!playlist) return res.status(404).json({ error: 'Shared playlist no longer exists' });
        const tracks = playlist.tracks.map((pt) => ({
          ...pt.track,
          createdAt: pt.track.createdAt.toISOString(),
        }));

        return res.json({
          share: { ...share, createdAt: share.createdAt.toISOString() },
          playlist: {
            id: playlist.id,
            name: playlist.name,
            description: playlist.description,
            coverUrl: getPlaylistCoverUrl(playlist.coverUrl),
            trackIds: tracks.map((t) => t.id),
          },
          tracks,
        });
      }
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка загрузки общедоступного ресурса' });
    }
  });

  // Stream shared track without authentication
  app.get('/api/v1/share/stream/:token', async (req: Request, res: Response) => {
    try {
      const share = await prisma.shareLink.findUnique({ where: { token: req.params.token } });
      if (!share) return res.status(404).send('Share link not found');
      if (!share.isPublic || (share.expiresAt && new Date(share.expiresAt).getTime() <= Date.now())) {
        return res.status(410).send('Share link expired');
      }

      let trackId = share.targetId;
      if (share.type === 'playlist') {
        const subTrackId = req.query.trackId as string;
        if (!subTrackId) return res.status(400).send('trackId parameter required for playlist stream');
        const playlistTrack = await prisma.playlistTrack.findUnique({
          where: { playlistId_trackId: { playlistId: share.targetId, trackId: subTrackId } },
          select: { trackId: true },
        });
        if (!playlistTrack) return res.status(404).send('Track is not part of this shared playlist');
        trackId = subTrackId;
      }

      const track = await prisma.track.findUnique({ where: { id: trackId } });
      if (!track) return res.status(404).send('Track not found');

      const filePath = path.join(UPLOAD_AUDIO_DIR, track.filename);
      if (!fs.existsSync(filePath)) return res.status(404).send('File missing on disk');

      const stat = fs.statSync(filePath);
      const fileSize = stat.size;
      const range = req.headers.range;

      const mimeTypes: Record<string, string> = {
        wav: 'audio/wav',
        mp3: 'audio/mpeg',
        flac: 'audio/flac',
        m4a: 'audio/mp4',
        ogg: 'audio/ogg',
      };
      const contentType = mimeTypes[track.format] || 'audio/mpeg';

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

        if (start >= fileSize || end >= fileSize) {
          res.status(416).set({ 'Content-Range': `bytes */${fileSize}` }).send('Requested Range Not Satisfiable');
          return;
        }

        const chunkSize = end - start + 1;
        const fileStream = fs.createReadStream(filePath, { start, end });

        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Content-Type': contentType,
        });
        fileStream.pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Length': fileSize,
          'Content-Type': contentType,
          'Accept-Ranges': 'bytes',
        });
        fs.createReadStream(filePath).pipe(res);
      }
    } catch (err: any) {
      res.status(500).send('Streaming error');
    }
  });

  // ==========================================
  // EXTENSION INGESTION & CONFIG API
  // ==========================================

  app.post('/api/v1/extension/ingest', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();

      if (!token) {
        return res.status(401).json({
          error: 'Unauthorized: Invalid or missing Extension API Key (Bearer mc_live_...)',
        });
      }

      // First check if token is an extension key
      let extensionKey = await prisma.extensionKey.findUnique({ where: { key: token } });
      let uploaderId: string | null = null;

      if (extensionKey) {
        await prisma.extensionKey.update({
          where: { id: extensionKey.id },
          data: { lastUsedAt: new Date() },
        });
        uploaderId = extensionKey.createdById;
      } else {
        // Alternatively check if it is a user JWT session token!
        const decoded = (await import('./server/auth.ts')).verifyToken(token);
        if (decoded) {
          uploaderId = decoded.id;
        } else {
          return res.status(401).json({
            error: 'Unauthorized: Invalid Extension Key or User Session Token',
          });
        }
      }

      if (!uploaderId) {
        const adminUser = await prisma.user.findFirst({ where: { role: 'admin' } });
        uploaderId = adminUser?.id || null;
      }

      const {
        title,
        artist,
        album,
        coverUrl,
        duration,
        source,
        sourceUrl,
        audioBase64,
        format: inputFormat,
        bitrate: inputBitrate,
      } = req.body;

      if (!title) {
        return res.status(400).json({ error: 'Title is required for ingestion' });
      }

      // Check if real audio data was received. No synthetic melody fallbacks allowed!
      if (!audioBase64 || typeof audioBase64 !== 'string' || audioBase64.trim().length < 500) {
        return res.status(400).json({
          error: 'Аудиопоток трека не был передан или не удалось скачать аудиофайл. Загрузка отменена, чтобы не сохранять пустую заглушку.',
        });
      }

      let cleanFormat = ['mp3', 'flac', 'm4a', 'ogg', 'wav', 'aac', 'ts'].includes(String(inputFormat).toLowerCase())
        ? String(inputFormat).toLowerCase()
        : 'mp3';

      const trackId = `ext_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      let filename = `${trackId}.${cleanFormat}`;
      let filePath = path.join(UPLOAD_AUDIO_DIR, filename);

      const buffer = Buffer.from(audioBase64, 'base64');
      fs.writeFileSync(filePath, buffer);
      let fileSize = buffer.length;

      // VK/CDN occasionally prepend a few KB of non-audio junk before the real
      // MP3/AAC stream, which makes the file unplayable. Trim it and re-detect
      // the true container so <audio> can decode it.
      const detected = normalizeIngestedAudio(filePath);
      if (detected && detected !== cleanFormat) {
        console.log(`[Music Cloud] Re-detected container "${detected}" (was "${cleanFormat}") for "${title}".`);
      }
      const trueFormat = detected || cleanFormat;
      if (trueFormat !== cleanFormat) {
        const newName = `${trackId}.${trueFormat}`;
        const newPath = path.join(UPLOAD_AUDIO_DIR, newName);
        try {
          fs.renameSync(filePath, newPath);
          filePath = newPath;
          filename = newName;
          cleanFormat = trueFormat;
          fileSize = fs.statSync(filePath).size;
        } catch (e) {
          // Ignore rename failure; keep original name
        }
      }

      // Detect if file is MPEG-TS (e.g. from HLS stream) and convert it cleanly to MP3
      if (cleanFormat === 'ts' || isMpegTsFile(filePath)) {
        console.log(`[Music Cloud] Detected MPEG-TS stream for "${title}". Remuxing to clean MP3...`);
        const cleanMp3Path = path.join(UPLOAD_AUDIO_DIR, `${trackId}.mp3`);
        const remuxOk = await convertTsToCleanMp3(filePath, cleanMp3Path);
        if (remuxOk) {
          try { fs.unlinkSync(filePath); } catch (e) {}
          filePath = cleanMp3Path;
          filename = `${trackId}.mp3`;
          cleanFormat = 'mp3';
          fileSize = fs.statSync(filePath).size;
        }
      }

      let trackDuration = duration && Number(duration) > 0 ? Math.round(Number(duration)) : 0;
      let trackBitrate = Number(inputBitrate) > 0 ? Number(inputBitrate) : 320;

      // Extract accurate duration from audio headers
      const probed = await probeAudioDuration(filePath);
      if (probed && probed.duration > 0) {
        console.log(`[Music Cloud] Audio header probed duration for "${title}": ${probed.duration}s (client sent: ${duration || 'none'})`);
        trackDuration = probed.duration;
        if (probed.bitrate > 0) trackBitrate = probed.bitrate;
      }

      if (!trackDuration || trackDuration <= 0) {
        trackDuration = 180;
      }

      const validSource = ['extension_yandex', 'extension_vk', 'extension_spotify', 'extension_youtube_music'].includes(source)
        ? source
        : 'extension_yandex';

      const newTrack = await prisma.track.create({
        data: {
          id: trackId,
          title: title.trim(),
          artist: (artist || 'External Web Stream').trim(),
          album: (album || 'Web Stream Capture').trim(),
          duration: trackDuration,
          bitrate: trackBitrate,
          format: cleanFormat,
          size: fileSize,
          filename,
          coverUrl: coverUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80',
          source: validSource,
          sourceUrl: sourceUrl || '',
          uploaderId,
        },
        include: {
          uploader: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
              role: true,
            },
          },
        },
      });

      console.log(`[Music Cloud] Ingested track from ${source}: "${newTrack.title}" by ${newTrack.artist} (Uploader: ${newTrack.uploader?.username})`);

      res.status(201).json({
        success: true,
        message: 'Track ingested successfully into private cloud',
        track: {
          ...newTrack,
          createdAt: newTrack.createdAt.toISOString(),
        },
      });
    } catch (err: any) {
      console.error('Ingestion error:', err);
      res.status(500).json({ error: err.message || 'Failed to ingest track' });
    }
  });

  // Extension Key Management & Configuration
  app.get('/api/v1/extension/config', async (req: Request, res: Response) => {
    try {
      const keys = await prisma.extensionKey.findMany({ orderBy: { createdAt: 'desc' } });
      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
      const host = (req.headers['x-forwarded-host'] as string) || req.get('host');
      const origin = `${proto}://${host}`;

      res.json({
        keys,
        serverUrl: origin,
        activeKey: keys[0]?.key || '',
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка получения конфигурации расширения' });
    }
  });

  app.post('/api/v1/extension/generate-key', optionalAuth, async (req: Request, res: Response) => {
    try {
      const name = (req.body.name as string)?.trim() || 'Chrome Extension';
      const newKey = `mc_live_${Math.random().toString(36).substring(2, 12)}${Date.now().toString(36)}`;

      const keyEntry = await prisma.extensionKey.create({
        data: {
          name,
          key: newKey,
          createdById: req.user?.id,
        },
      });

      res.status(201).json({ success: true, key: keyEntry });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка создания ключа' });
    }
  });

  // Extension Packager Download (.ZIP for Chrome & Firefox)
  app.get('/api/v1/extension/download', async (req: Request, res: Response) => {
    try {
      const keys = await prisma.extensionKey.findMany({ orderBy: { createdAt: 'desc' } });
      const defaultKey = keys[0]?.key || 'mc_live_demo';

      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
      const host = (req.headers['x-forwarded-host'] as string) || req.get('host');
      const origin = `${proto}://${host}`;

      const zipBuffer = await createExtensionZip(origin, defaultKey);

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="auracloud-extension-v3.zip"');
      res.setHeader('Content-Length', zipBuffer.length.toString());
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.end(zipBuffer);
    } catch (err: any) {
      console.error('ZIP generation error:', err);
      res.status(500).json({ error: 'Failed to build extension zip', details: err.message });
    }
  });

  // Return extension files for in-browser inspection
  app.get('/api/v1/extension/files', async (req: Request, res: Response) => {
    try {
      const keys = await prisma.extensionKey.findMany({ orderBy: { createdAt: 'desc' } });
      const defaultKey = keys[0]?.key || 'mc_live_demo';

      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
      const host = (req.headers['x-forwarded-host'] as string) || req.get('host');
      const origin = `${proto}://${host}`;

      const files = generateExtensionFiles(origin, defaultKey);
      res.json({ files, serverUrl: origin, defaultKey });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка получения файлов расширения' });
    }
  });

  // ==========================================
  // STORAGE & SERVER ANALYTICS
  // ==========================================

  app.get('/api/v1/stats', authMiddleware, async (req: Request, res: Response) => {
    try {
      const [totalTracks, totalPlaylists, totalUsers, tracks] = await Promise.all([
        prisma.track.count(),
        prisma.playlist.count(),
        prisma.user.count(),
        prisma.track.findMany({ select: { format: true, source: true, duration: true, size: true } }),
      ]);

      const totalDurationSeconds = tracks.reduce((acc, t) => acc + (t.duration || 0), 0);
      const totalStorageBytes = tracks.reduce((acc, t) => acc + (t.size || 0), 0);

      const formatDistribution: Record<string, number> = {};
      const sourceDistribution: Record<string, number> = {};

      tracks.forEach((t) => {
        formatDistribution[t.format] = (formatDistribution[t.format] || 0) + 1;
        sourceDistribution[t.source] = (sourceDistribution[t.source] || 0) + 1;
      });

      res.json({
        totalTracks,
        totalPlaylists,
        totalUsers,
        totalDurationSeconds,
        totalStorageBytes,
        formatDistribution,
        sourceDistribution,
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Ошибка вычисления статистики' });
    }
  });

  // --- Vite Dev Middleware or Production Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Music Cloud Hub] Server running on http://0.0.0.0:${PORT}`);

    // Background duration audit: Scan existing tracks with default 180s duration and update to true audio duration
    setTimeout(async () => {
      try {
        const legacyTracks = await prisma.track.findMany({
          where: {
            OR: [
              { duration: 180 },
              { duration: { lte: 30 } },
            ],
          },
        });
        for (const t of legacyTracks) {
          let currentFilename = t.filename;
          let currentFormat = t.format;
          let fPath = path.join(UPLOAD_AUDIO_DIR, currentFilename);

          if (fs.existsSync(fPath)) {
            if (currentFormat === 'ts' || isMpegTsFile(fPath)) {
              const cleanMp3Path = path.join(UPLOAD_AUDIO_DIR, `${t.id}.mp3`);
              const ok = await convertTsToCleanMp3(fPath, cleanMp3Path);
              if (ok) {
                try { fs.unlinkSync(fPath); } catch (e) {}
                currentFilename = `${t.id}.mp3`;
                currentFormat = 'mp3';
                fPath = cleanMp3Path;
              }
            }
            const probed = await probeAudioDuration(fPath);
            if (probed && probed.duration > 0 && (probed.duration !== t.duration || currentFilename !== t.filename)) {
              console.log(`[AudioAudit] Correcting duration for "${t.title}": ${t.duration}s -> ${probed.duration}s`);
              await prisma.track.update({
                where: { id: t.id },
                data: {
                  duration: probed.duration,
                  filename: currentFilename,
                  format: currentFormat,
                  bitrate: probed.bitrate || t.bitrate,
                },
              });
            }
          }
        }
      } catch (err: any) {
        console.warn('[AudioAudit] Background track duration audit notice:', err?.message || err);
      }
    }, 4000);

    // Background playability audit: repair tracks whose audio files carry a
    // non-audio junk prefix (VK/CDN) so they become playable, and correct any
    // mismatched container extension.
    setTimeout(async () => {
      try {
        const allTracks = await prisma.track.findMany({});
        for (const t of allTracks) {
          const fPath = path.join(UPLOAD_AUDIO_DIR, t.filename);
          if (!fs.existsSync(fPath)) continue;
          const normalized = normalizeIngestedAudio(fPath);
          if (!normalized) continue;
          let newFilename = t.filename;
          let newFormat = t.format;
          if (normalized !== t.format) {
            const base = t.filename.replace(/\.[^.]+$/, '');
            newFilename = `${base}.${normalized}`;
            newFormat = normalized;
            const newPath = path.join(UPLOAD_AUDIO_DIR, newFilename);
            try {
              fs.renameSync(fPath, newPath);
              console.log(`[AudioAudit] Re-encoded container for "${t.title}": ${t.format} -> ${normalized}`);
            } catch (e) {
              // keep original name
            }
          }
          const rawProbePath = newFilename !== t.filename ? path.join(UPLOAD_AUDIO_DIR, newFilename) : fPath;
          const probed = await probeAudioDuration(rawProbePath);
          if (probed && probed.duration > 0) {
            await prisma.track.update({
              where: { id: t.id },
              data: {
                duration: probed.duration,
                format: newFormat,
                filename: newFilename,
                bitrate: probed.bitrate || t.bitrate,
              },
            });
          }
        }
      } catch (err: any) {
        console.warn('[AudioAudit] Background playability audit notice:', err?.message || err);
      }
    }, 8000);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup failure:', err);
});
