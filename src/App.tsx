import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { AudioPlayer } from './components/AudioPlayer';
import { TrackListTable } from './components/TrackListTable';
import { AlbumsView } from './components/AlbumsView';
import { ArtistsView } from './components/ArtistsView';
import { PlaylistsView } from './components/PlaylistsView';
import { ExtensionHub } from './components/ExtensionHub';
import { UploadModal } from './components/UploadModal';
import { ShareModal } from './components/ShareModal';
import { PublicShareView } from './components/PublicShareView';
import { MetadataEditModal } from './components/MetadataEditModal';
import { QueueDrawer } from './components/QueueDrawer';
import { SharedLinksView } from './components/SharedLinksView';
import { StorageSettings } from './components/StorageSettings';
import { AdminDashboardView } from './components/AdminDashboardView';
import { InviteRegisterView } from './components/InviteRegisterView';
import { PasswordResetView } from './components/PasswordResetView';
import { LoginModal } from './components/LoginModal';
import { PrivateLoginView } from './components/PrivateLoginView';
import { Track, Playlist, ServerStats, User } from './types';
import {
  clearOfflinePlaylists,
  clearOfflineTracks,
  deleteOfflineTrack,
  listOfflinePlaylists,
  listOfflineTracks,
  OfflineTrack,
  replaceOfflinePlaylists,
  saveOfflineTrack,
} from './offlineLibrary';
import {
  Sparkles,
  CheckCircle2,
  Music,
  UploadCloud,
  Search,
  Radio,
  Chrome,
  LogIn,
  LogOut,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';

export default function App() {
  // Check if opened via URL params (?share=TOKEN or ?invite=TOKEN or ?reset=TOKEN)
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);

  // Authentication state
  const [authToken, setAuthToken] = useState<string | null>(() => localStorage.getItem('auracloud_token'));
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => !!localStorage.getItem('auracloud_token'));
  const [isLoginOpen, setIsLoginOpen] = useState<boolean>(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const share = params.get('share');
    if (share) setShareToken(share);

    const invite = params.get('invite');
    if (invite) setInviteToken(invite);

    const reset = params.get('reset');
    if (reset) setResetToken(reset);
  }, []);

  useEffect(() => {
    if (authToken) {
      fetchCurrentUser(authToken);
    } else {
      setIsAuthChecking(false);
    }
  }, [authToken]);

  const fetchCurrentUser = async (token: string) => {
    try {
      const res = await fetch('/api/v1/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
        localStorage.setItem('auracloud_user', JSON.stringify(data.user));
      } else {
        localStorage.removeItem('auracloud_token');
        setAuthToken(null);
        setCurrentUser(null);
      }
    } catch {
      const cachedUser = localStorage.getItem('auracloud_user');
      if (cachedUser) {
        try {
          setCurrentUser(JSON.parse(cachedUser) as User);
        } catch {
          localStorage.removeItem('auracloud_user');
          localStorage.removeItem('auracloud_token');
          setAuthToken(null);
          setCurrentUser(null);
        }
      } else {
        localStorage.removeItem('auracloud_token');
        setAuthToken(null);
        setCurrentUser(null);
      }
    } finally {
      setIsAuthChecking(false);
    }
  };

  const handleLoginSuccess = (token: string, user: any) => {
    localStorage.setItem('auracloud_token', token);
    localStorage.setItem('auracloud_user', JSON.stringify(user));
    setAuthToken(token);
    setCurrentUser(user);
    setIsLoginOpen(false);
    showToast(`Добро пожаловать, ${user.displayName || user.username}!`);
  };

  const handleLogout = () => {
    if (currentUser) {
      void clearOfflineTracks(currentUser.id).catch(console.error);
      void clearOfflinePlaylists(currentUser.id).catch(console.error);
    }
    setOfflineTracks([]);
    setLocalAudioUrl(null);
    localStorage.removeItem('auracloud_token');
    localStorage.removeItem('auracloud_user');
    setAuthToken(null);
    setCurrentUser(null);
    setTracks([]);
    setPlaylists([]);
    setStats(null);
    setCurrentTrack(null);
    setIsPlaying(false);
    setQueue([]);
    if (activeTab === 'admin') {
      setActiveTab('tracks');
    }
    showToast('Вы вышли из системы');
  };

  // Main application state
  const [activeTab, setActiveTab] = useState<string>('tracks');
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isServerOnline, setIsServerOnline] = useState<boolean | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [stats, setStats] = useState<ServerStats | null>(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);

  // Playback state
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [offlineTracks, setOfflineTracks] = useState<OfflineTrack[]>([]);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
  const [offlineCoverUrls, setOfflineCoverUrls] = useState<Record<string, string>>({});
  const [queue, setQueue] = useState<Track[]>([]);
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');

  useEffect(() => {
    const next: Record<string, string> = {};
    offlineTracks.forEach((saved) => {
      if (saved.cover) next[saved.track.id] = URL.createObjectURL(saved.cover);
    });
    setOfflineCoverUrls(next);
    return () => Object.values(next).forEach((url) => URL.revokeObjectURL(url));
  }, [offlineTracks]);

  useEffect(() => {
    if (isServerOnline === false) {
      setQueue(offlineTracks.map((item) => item.track));
      if (currentTrack) {
        const saved = offlineTracks.find((item) => item.track.id === currentTrack.id);
        if (saved) setLocalAudioUrl(URL.createObjectURL(saved.audio));
        else {
          setLocalAudioUrl(null);
          setCurrentTrack(null);
          setIsPlaying(false);
        }
      } else {
        setLocalAudioUrl(null);
      }
    } else {
      setLocalAudioUrl(null);
    }
  }, [currentTrack?.id, isServerOnline, offlineTracks]);

  useEffect(() => {
    if (isServerOnline === false && !['tracks', 'albums', 'playlists', 'favorites'].includes(activeTab)) {
      setActiveTab('tracks');
    }
  }, [activeTab, isServerOnline]);

  // Modals and Drawers
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [shareModalTarget, setShareModalTarget] = useState<
    { type: 'track'; item: Track } | { type: 'playlist'; item: Playlist } | null
  >(null);
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [isQueueOpen, setIsQueueOpen] = useState<boolean>(false);

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Load private catalog data ONLY when authenticated
  useEffect(() => {
    if (currentUser && authToken) {
      listOfflineTracks(currentUser.id).then(setOfflineTracks).catch((error) => {
        console.error('Could not load offline library:', error);
      });
      fetchTracks(authToken);
      fetchStats(authToken);
      const retryTimer = window.setInterval(() => fetchTracks(authToken), 30000);
      const retryOnOnline = () => fetchTracks(authToken);
      const switchToOfflineCatalog = () => {
        setIsServerOnline(false);
      };
      window.addEventListener('online', retryOnOnline);
      window.addEventListener('offline', switchToOfflineCatalog);
      return () => {
        window.clearInterval(retryTimer);
        window.removeEventListener('online', retryOnOnline);
        window.removeEventListener('offline', switchToOfflineCatalog);
      };
    } else {
      setIsServerOnline(null);
      setTracks([]);
      setPlaylists([]);
      setStats(null);
      setCurrentTrack(null);
      setIsPlaying(false);
      setQueue([]);
    }
  }, [currentUser, authToken]);

  const handleDownloadOffline = async (track: Track) => {
    if (!currentUser || !authToken || downloadProgress[track.id] !== undefined) return;
    setDownloadProgress((current) => ({ ...current, [track.id]: 0 }));
    try {
      const estimate = await navigator.storage?.estimate?.();
      if (estimate?.quota && estimate.quota - (estimate.usage || 0) < track.size) {
        throw new Error('Недостаточно свободного места в хранилище браузера. Освободите место и попробуйте снова.');
      }
      const response = await fetch(`/api/v1/tracks/stream/${track.id}?auth_token=${encodeURIComponent(authToken)}`);
      if (!response.ok || !response.body) throw new Error('Не удалось скачать трек. Проверьте подключение и войдите снова.');
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      const total = Number(response.headers.get('Content-Length')) || track.size || 0;
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
        setDownloadProgress((current) => ({ ...current, [track.id]: total ? Math.min(99, Math.round(received / total * 100)) : 1 }));
      }
      const audio = new Blob(chunks, { type: response.headers.get('Content-Type') || 'application/octet-stream' });
      let cover: Blob | undefined;
      if (track.coverUrl) {
        try {
          const coverResponse = await fetch(track.coverUrl);
          if (coverResponse.ok) cover = await coverResponse.blob();
        } catch {
          // A remote cover may disallow cross-origin reads; the track remains downloadable.
        }
      }
      const saved: OfflineTrack = { userId: currentUser.id, track, audio, cover, savedAt: Date.now(), size: audio.size + (cover?.size || 0) };
      await saveOfflineTrack(saved);
      setOfflineTracks((current) => [...current.filter((item) => item.track.id !== track.id), saved]);
      showToast(`«${track.title}» сохранён для офлайн-прослушивания`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Не удалось сохранить трек офлайн.');
    } finally {
      setDownloadProgress((current) => {
        const next = { ...current };
        delete next[track.id];
        return next;
      });
    }
  };

  const handleRemoveOffline = async (track: Track) => {
    if (!currentUser) return;
    await deleteOfflineTrack(currentUser.id, track.id);
    setOfflineTracks((current) => current.filter((item) => item.track.id !== track.id));
    if (currentTrack?.id === track.id) setLocalAudioUrl(null);
  };

  const fetchTracks = async (token?: string) => {
    const t = token || authToken || localStorage.getItem('auracloud_token');
    if (!t) return;
    try {
      const res = await fetch('/api/v1/tracks', {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      if (!res.ok) {
        setIsServerOnline(false);
        return;
      }
      const data = await res.json();
      if (data.tracks) {
        setIsServerOnline(true);
        setTracks(data.tracks);
        if (!currentTrack && data.tracks.length > 0) {
          setCurrentTrack(data.tracks[0]);
          setQueue(data.tracks);
        }
      }
    } catch (e) {
      console.error(e);
      setIsServerOnline(false);
    }
  };

  const fetchPlaylists = async (token?: string) => {
    const t = token || authToken || localStorage.getItem('auracloud_token');
    if (!t) return;
    try {
      const res = await fetch('/api/v1/playlists', {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      if (!res.ok) throw new Error('Could not load playlists.');
      const data = await res.json();
      if (data.playlists) {
        setPlaylists(data.playlists);
        if (currentUser) void replaceOfflinePlaylists(currentUser.id, data.playlists).catch((error) => {
          console.error('Could not cache playlists for offline use:', error);
        });
      }
    } catch (e) {
      console.error(e);
      if (currentUser) {
        try {
          setPlaylists(await listOfflinePlaylists(currentUser.id));
        } catch (storageError) {
          console.error('Could not load offline playlists:', storageError);
        }
      }
    }
  };

  useEffect(() => {
    if (!currentUser || !authToken || isServerOnline === null) return;
    if (isServerOnline) {
      void fetchPlaylists(authToken);
      return;
    }
    listOfflinePlaylists(currentUser.id).then(setPlaylists).catch((error) => {
      console.error('Could not load offline playlists:', error);
    });
  }, [authToken, currentUser, isServerOnline]);

  const fetchStats = async (token?: string) => {
    const t = token || authToken || localStorage.getItem('auracloud_token');
    if (!t) return;
    try {
      const res = await fetch('/api/v1/stats', {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      const data = await res.json();
      setStats(data);
    } catch (e) {
      console.error(e);
    }
  };

  // Playback handlers
  const handlePlayTrack = (track: Track, newQueue?: Track[]) => {
    setCurrentTrack(track);
    setIsPlaying(true);
    if (newQueue && newQueue.length > 0) {
      setQueue(newQueue);
    } else if (!queue.some((t) => t.id === track.id)) {
      setQueue([track, ...queue]);
    }
  };

  const handleTogglePlayPause = () => {
    const playableTracks = isServerOnline === false ? offlineTracks.map((item) => item.track) : tracks;
    if (!currentTrack && playableTracks.length > 0) {
      handlePlayTrack(playableTracks[0], playableTracks);
      return;
    }
    setIsPlaying(!isPlaying);
  };

  const handleNext = () => {
    if (!currentTrack || queue.length === 0) return;

    if (isShuffle) {
      const remaining = queue.filter((t) => t.id !== currentTrack.id);
      if (remaining.length > 0) {
        const randomTrack = remaining[Math.floor(Math.random() * remaining.length)];
        setCurrentTrack(randomTrack);
        setIsPlaying(true);
      }
      return;
    }

    const currentIndex = queue.findIndex((t) => t.id === currentTrack.id);
    if (currentIndex !== -1 && currentIndex < queue.length - 1) {
      setCurrentTrack(queue[currentIndex + 1]);
      setIsPlaying(true);
    } else if (repeatMode === 'all' && queue.length > 0) {
      setCurrentTrack(queue[0]);
      setIsPlaying(true);
    }
  };

  const handlePrev = () => {
    if (!currentTrack || queue.length === 0) return;
    const currentIndex = queue.findIndex((t) => t.id === currentTrack.id);
    if (currentIndex > 0) {
      setCurrentTrack(queue[currentIndex - 1]);
      setIsPlaying(true);
    } else if (repeatMode === 'all' && queue.length > 0) {
      setCurrentTrack(queue[queue.length - 1]);
      setIsPlaying(true);
    }
  };

  const handleTrackEnd = () => {
    handleNext();
  };

  const handleCycleRepeat = () => {
    if (repeatMode === 'off') setRepeatMode('all');
    else if (repeatMode === 'all') setRepeatMode('one');
    else setRepeatMode('off');
  };

  // Database operations
  const handleTrackUploaded = (newTrack: Track) => {
    setTracks([newTrack, ...tracks]);
    setQueue([newTrack, ...queue]);
    setCurrentTrack(newTrack);
    setIsPlaying(true);
    fetchStats();
    showToast(`Uploaded "${newTrack.title}" successfully!`);
  };

  const handleTrackIngested = (newTrack: Track) => {
    setTracks([newTrack, ...tracks]);
    setQueue([newTrack, ...queue]);
    fetchStats();
    showToast(`Ingested "${newTrack.title}" into cloud library!`);
  };

  const handleDeleteTrack = async (trackId: string) => {
    const token = authToken || localStorage.getItem('auracloud_token');
    try {
      await fetch(`/api/v1/tracks/${trackId}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      setTracks(tracks.filter((t) => t.id !== trackId));
      setQueue(queue.filter((t) => t.id !== trackId));
      if (currentTrack?.id === trackId) {
        setCurrentTrack(null);
        setIsPlaying(false);
      }
      fetchStats();
      showToast('Track deleted from storage.');
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleFavorite = async (trackId: string) => {
    const track = tracks.find((t) => t.id === trackId);
    if (!track) return;
    const updatedFav = !track.favorite;

    setTracks(
      tracks.map((t) => (t.id === trackId ? { ...t, favorite: updatedFav } : t))
    );
    const savedTrack = offlineTracks.find((item) => item.track.id === trackId);
    if (savedTrack) {
      const updatedSaved = { ...savedTrack, track: { ...savedTrack.track, favorite: updatedFav } };
      setOfflineTracks((current) => current.map((item) => item.track.id === trackId ? updatedSaved : item));
      void saveOfflineTrack(updatedSaved).catch(console.error);
    }

    const token = authToken || localStorage.getItem('auracloud_token');
    try {
      await fetch(`/api/v1/tracks/${trackId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ favorite: updatedFav }),
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreatePlaylist = async (name: string, description: string) => {
    const token = authToken || localStorage.getItem('auracloud_token');
    try {
      const res = await fetch('/api/v1/playlists', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ name, description }),
      });
      const data = await res.json();
      if (data.playlist) {
        const next = [...playlists, data.playlist];
        setPlaylists(next);
        if (currentUser) void replaceOfflinePlaylists(currentUser.id, next).catch(console.error);
        showToast(`Created playlist "${name}"`);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeletePlaylist = async (playlistId: string) => {
    const token = authToken || localStorage.getItem('auracloud_token');
    try {
      await fetch(`/api/v1/playlists/${playlistId}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const next = playlists.filter((p) => p.id !== playlistId);
      setPlaylists(next);
      if (currentUser) void replaceOfflinePlaylists(currentUser.id, next).catch(console.error);
      showToast('Playlist deleted.');
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddToPlaylist = async (playlistId: string, trackId: string) => {
    const pl = playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    if (pl.trackIds.includes(trackId)) {
      showToast('Track already exists in playlist.');
      return;
    }

    const updatedTrackIds = [...pl.trackIds, trackId];
    const token = authToken || localStorage.getItem('auracloud_token');
    try {
      await fetch(`/api/v1/playlists/${playlistId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ trackIds: updatedTrackIds }),
      });
      const next = playlists.map((p) => (p.id === playlistId ? { ...p, trackIds: updatedTrackIds } : p));
      setPlaylists(next);
      if (currentUser) void replaceOfflinePlaylists(currentUser.id, next).catch(console.error);
      showToast(`Added to "${pl.name}"`);
    } catch (e) {
      console.error(e);
    }
  };

  const handleRemoveTrackFromPlaylist = async (playlistId: string, trackId: string) => {
    const pl = playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    const updatedTrackIds = pl.trackIds.filter((id) => id !== trackId);

    const token = authToken || localStorage.getItem('auracloud_token');
    try {
      await fetch(`/api/v1/playlists/${playlistId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ trackIds: updatedTrackIds }),
      });
      const next = playlists.map((p) => (p.id === playlistId ? { ...p, trackIds: updatedTrackIds } : p));
      setPlaylists(next);
      if (currentUser) void replaceOfflinePlaylists(currentUser.id, next).catch(console.error);
    } catch (e) {
      console.error(e);
    }
  };

  // 1. If viewing a public share link (track or playlist) - EXEMPT FROM AUTH
  if (shareToken) {
    return (
      <PublicShareView
        shareToken={shareToken}
        onEnterHub={() => {
          window.history.replaceState({}, '', '/');
          setShareToken(null);
        }}
      />
    );
  }

  // 2. If registering via invite link
  if (inviteToken) {
    return (
      <InviteRegisterView
        token={inviteToken}
        onRegisterSuccess={(token, user) => {
          window.history.replaceState({}, '', '/');
          setInviteToken(null);
          handleLoginSuccess(token, user);
        }}
        onCancel={() => {
          window.history.replaceState({}, '', '/');
          setInviteToken(null);
        }}
      />
    );
  }

  // 3. If resetting password via reset link
  if (resetToken) {
    return (
      <PasswordResetView
        token={resetToken}
        onSuccess={() => {
          window.history.replaceState({}, '', '/');
          setResetToken(null);
          showToast('Пароль обновлен. Войдите с новым паролем.');
        }}
        onCancel={() => {
          window.history.replaceState({}, '', '/');
          setResetToken(null);
        }}
      />
    );
  }

  // 4. Session verification state
  if (isAuthChecking) {
    return (
      <div className="min-h-screen w-full bg-[#09090b] flex items-center justify-center text-white select-none">
        <div className="flex flex-col items-center gap-3">
          <div className="w-7 h-7 border-2 border-[#f27d26] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-[#71717a] font-medium">Проверка авторизации...</span>
        </div>
      </div>
    );
  }

  // 5. UNREGISTERED / UNAUTHENTICATED USERS:
  // ALL pages are private! Only shared track/playlist links can be viewed publicly.
  if (!currentUser) {
    return <PrivateLoginView onLoginSuccess={handleLoginSuccess} />;
  }

  const visibleTracks = isServerOnline === false
    ? offlineTracks.map((saved) => saved.track)
    : tracks;
  const favoriteTracks = visibleTracks.filter((track) => track.favorite);

  return (
    <div className="flex h-screen bg-[#09090b] text-[#fafafa] font-sans overflow-hidden select-none">
      {/* Toast Notification matching design notification card */}
      {toastMessage && (
        <div className="fixed top-20 right-8 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-[#18181b] border border-[#27272a] shadow-2xl ring-1 ring-[#f27d26]/30 text-xs font-semibold text-white animate-fade-in backdrop-blur-md">
          <div className="w-2 h-2 rounded-full bg-[#f27d26] animate-pulse shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Left Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        playlists={playlists}
        onSelectPlaylist={(plId) => {
          setSelectedPlaylistId(plId);
          setActiveTab('playlists');
        }}
        onOpenUpload={() => setIsUploadOpen(true)}
        stats={stats}
        currentUser={currentUser}
        isOfflineMode={isServerOnline === false}
      />

      {/* Main Content Area with sticky header matching Design HTML */}
      <main className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative bg-[#09090b]">
        {/* Sticky Header */}
        <header className="h-16 border-b border-[#1e1e2e] px-8 flex items-center justify-between bg-[#09090b]/80 backdrop-blur-md sticky top-0 z-10 shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-xs uppercase tracking-widest text-[#52525b] font-bold">
              {activeTab === 'tracks' && 'Library / Collection'}
              {activeTab === 'albums' && 'Library / Albums'}
              {activeTab === 'artists' && 'Library / Artists'}
              {activeTab === 'playlists' && 'Library / Playlists'}
              {activeTab === 'favorites' && 'Library / Favorites'}
              {activeTab === 'extension' && 'Ingestion / Browser Extension'}
              {activeTab === 'shares' && 'Ingestion / Shared Links'}
              {activeTab === 'settings' && 'System / Cloud Storage'}
              {activeTab === 'admin' && 'Administration / User Management'}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {isServerOnline === false && (
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-300">
                offline
              </span>
            )}
            {isServerOnline !== false && <button
              onClick={() => setActiveTab('extension')}
              className="flex items-center gap-2 text-xs text-[#a1a1aa] hover:text-white px-3 py-1.5 rounded-md hover:bg-[#18181b] transition-colors"
            >
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Extension Active</span>
            </button>}

            {/* Auth User Status Pill */}
            {currentUser ? (
              <div className="flex items-center gap-3 bg-[#18181b] border border-[#27272a] rounded-xl px-3 py-1.5">
                <img
                  src={
                    currentUser.avatarUrl ||
                    `https://api.dicebear.com/7.x/bottts/svg?seed=${currentUser.username}`
                  }
                  alt={currentUser.username}
                  className="w-6 h-6 rounded-full bg-[#27272a] object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white">
                    {currentUser.displayName || currentUser.username}
                  </span>
                  {currentUser.role === 'admin' ? (
                    <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded bg-[#f27d26]/10 text-[#f27d26] border border-[#f27d26]/30">
                      Admin
                    </span>
                  ) : (
                    <span className="text-[10px] uppercase font-semibold px-1.5 py-0.2 rounded bg-[#27272a] text-[#a1a1aa]">
                      User
                    </span>
                  )}
                </div>
                <button
                  onClick={handleLogout}
                  title="Выйти из учетной записи"
                  className="p-1 text-[#71717a] hover:text-red-400 rounded hover:bg-[#27272a] transition-colors ml-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsLoginOpen(true)}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#18181b] hover:bg-[#27272a] border border-[#27272a] text-xs font-semibold text-white transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 text-[#f27d26]" />
                <span>Войти</span>
              </button>
            )}

            <button
              onClick={() => setIsUploadOpen(true)}
              disabled={isServerOnline === false}
              className="bg-[#f27d26] hover:bg-[#d96c1d] disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 rounded-md text-sm font-semibold text-white transition-colors shadow-sm cursor-pointer"
            >
              Upload Track
            </button>
          </div>
        </header>

        {/* Scrollable View Area */}
        <div className="flex-1 overflow-y-auto px-8 py-6 pb-36">
          {activeTab === 'tracks' && (
            <TrackListTable
              tracks={visibleTracks}
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              onPlayTrack={(track) => handlePlayTrack(track, visibleTracks)}
              onTogglePlayPause={handleTogglePlayPause}
              onShareTrack={(track) => setShareModalTarget({ type: 'track', item: track })}
              onEditTrack={(track) => setEditingTrack(track)}
              onDeleteTrack={handleDeleteTrack}
              playlists={playlists}
              onAddToPlaylist={handleAddToPlaylist}
              onToggleFavorite={handleToggleFavorite}
              currentUser={currentUser}
              offlineTrackIds={new Set(offlineTracks.map((item) => item.track.id))}
              downloadProgress={downloadProgress}
              onDownloadOffline={handleDownloadOffline}
              onRemoveOffline={handleRemoveOffline}
              isOfflineMode={isServerOnline === false}
              offlineCoverUrls={offlineCoverUrls}
            />
          )}

          {activeTab === 'albums' && (
            <AlbumsView
              tracks={visibleTracks}
              onPlayTrack={handlePlayTrack}
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              offlineCoverUrls={offlineCoverUrls}
              isOfflineMode={isServerOnline === false}
            />
          )}

          {activeTab === 'artists' && (
            <ArtistsView
              tracks={tracks}
              onPlayTrack={handlePlayTrack}
              currentTrack={currentTrack}
              isPlaying={isPlaying}
            />
          )}

          {activeTab === 'playlists' && (
            <PlaylistsView
              playlists={playlists}
              tracks={visibleTracks}
              selectedPlaylistId={selectedPlaylistId}
              onSelectPlaylist={setSelectedPlaylistId}
              onCreatePlaylist={handleCreatePlaylist}
              onDeletePlaylist={handleDeletePlaylist}
              onRemoveTrackFromPlaylist={handleRemoveTrackFromPlaylist}
              onPlayTrack={handlePlayTrack}
              onSharePlaylist={(pl) => setShareModalTarget({ type: 'playlist', item: pl })}
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              isOfflineMode={isServerOnline === false}
              offlineCoverUrls={offlineCoverUrls}
            />
          )}

          {activeTab === 'favorites' && (
            <TrackListTable
              title="Favorites"
              tracks={favoriteTracks}
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              onPlayTrack={(track) => handlePlayTrack(track, favoriteTracks)}
              onTogglePlayPause={handleTogglePlayPause}
              onShareTrack={(track) => setShareModalTarget({ type: 'track', item: track })}
              onEditTrack={(track) => setEditingTrack(track)}
              onDeleteTrack={handleDeleteTrack}
              playlists={playlists}
              onAddToPlaylist={handleAddToPlaylist}
              onToggleFavorite={handleToggleFavorite}
              currentUser={currentUser}
              offlineTrackIds={new Set(offlineTracks.map((item) => item.track.id))}
              downloadProgress={downloadProgress}
              onDownloadOffline={handleDownloadOffline}
              onRemoveOffline={handleRemoveOffline}
              isOfflineMode={isServerOnline === false}
              offlineCoverUrls={offlineCoverUrls}
            />
          )}

          {activeTab === 'extension' && (
            <ExtensionHub onTrackIngested={handleTrackIngested} />
          )}

          {activeTab === 'shares' && <SharedLinksView />}

          {activeTab === 'settings' && <StorageSettings stats={stats} />}

          {activeTab === 'admin' && (
            <AdminDashboardView
              authToken={authToken || ''}
              currentUser={currentUser}
              showToast={showToast}
            />
          )}
        </div>
      </main>

      {/* Persistent Bottom Audio Player with Range Streaming */}
      <AudioPlayer
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        onPlayPause={handleTogglePlayPause}
        onNext={handleNext}
        onPrev={handlePrev}
        onTrackEnd={handleTrackEnd}
        queue={queue}
        onOpenQueue={() => setIsQueueOpen(!isQueueOpen)}
        onShare={(track) => setShareModalTarget({ type: 'track', item: track })}
        isShuffle={isShuffle}
        onToggleShuffle={() => setIsShuffle(!isShuffle)}
        repeatMode={repeatMode}
        onCycleRepeat={handleCycleRepeat}
        authToken={authToken}
        localAudioUrl={localAudioUrl}
      />

      {/* Queue Drawer */}
      <QueueDrawer
        isOpen={isQueueOpen}
        onClose={() => setIsQueueOpen(false)}
        queue={queue}
        currentTrack={currentTrack}
        onPlayTrack={(track) => {
          setCurrentTrack(track);
          setIsPlaying(true);
        }}
        onRemoveFromQueue={(idx) => {
          const newQ = [...queue];
          newQ.splice(idx, 1);
          setQueue(newQ);
        }}
        onClearQueue={() => setQueue([])}
      />

      {/* Manual Upload Modal */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onTrackUploaded={handleTrackUploaded}
      />

      {/* Share Modal */}
      <ShareModal
        isOpen={!!shareModalTarget}
        onClose={() => setShareModalTarget(null)}
        target={shareModalTarget}
      />

      {/* Metadata Edit Modal */}
      <MetadataEditModal
        isOpen={!!editingTrack}
        track={editingTrack}
        onClose={() => setEditingTrack(null)}
        onSave={(updated) => {
          setTracks(tracks.map((t) => (t.id === updated.id ? updated : t)));
          if (currentTrack?.id === updated.id) {
            setCurrentTrack(updated);
          }
          showToast(`Updated tags for "${updated.title}"`);
        }}
      />

      {/* User Login Modal */}
      <LoginModal
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />
    </div>
  );
}
