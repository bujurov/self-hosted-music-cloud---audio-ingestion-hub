export interface UserSummary {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  role: 'admin' | 'user';
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  year?: number;
  genre?: string;
  duration: number; // in seconds
  bitrate?: number; // kbps, e.g. 320
  format: 'mp3' | 'flac' | 'm4a' | 'ogg' | 'wav';
  size: number; // bytes
  filename: string;
  coverUrl?: string;
  source: 'manual_upload' | 'extension_yandex' | 'extension_vk' | 'extension_spotify' | 'extension_youtube_music' | 'seed';
  sourceUrl?: string;
  createdAt: string;
  playsCount: number;
  favorite?: boolean;
  uploaderId?: string | null;
  uploader?: UserSummary | null;
}

export interface User {
  id: string;
  username: string;
  displayName: string;
  role: 'admin' | 'user';
  avatarUrl?: string;
  isActive: boolean;
  createdAt: string;
  tracksCount?: number;
}

export interface InviteToken {
  id: string;
  token: string;
  createdById: string;
  targetRole: string;
  note?: string;
  isUsed: boolean;
  usedById?: string;
  expiresAt: string;
  createdAt: string;
  inviteUrl?: string;
  creator?: {
    username: string;
    displayName: string;
  };
}

export interface PasswordResetToken {
  id: string;
  token: string;
  userId: string;
  isUsed: boolean;
  expiresAt: string;
  createdAt: string;
  resetUrl?: string;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  trackIds: string[];
  coverUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShareLink {
  id: string;
  token: string;
  type: 'track' | 'playlist';
  targetId: string;
  title: string;
  description?: string;
  expiresAt: string | null; // ISO string or null for unlimited
  isPublic: boolean;
  accessCount: number;
  createdAt: string;
}

export interface ExtensionApiKey {
  id: string;
  name: string;
  key: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface ServerStats {
  totalTracks: number;
  totalPlaylists: number;
  totalDurationSeconds: number;
  totalStorageBytes: number;
  formatDistribution: Record<string, number>;
  sourceDistribution: Record<string, number>;
}

export interface AudioPlayerState {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
  playbackRate: number;
  queue: Track[];
  queueIndex: number;
}
