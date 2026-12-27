import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/navigation/Sidebar';
import { LibraryContent } from './components/navigation/LibraryContent';
import { AudioPlayer } from './components/player/AudioPlayer';
import { UploadModal } from './components/ingestion/UploadModal';
import { ShareModal } from './components/sharing/ShareModal';
import { PublicShareView } from './components/sharing/PublicShareView';
import { MetadataEditModal } from './components/catalog/MetadataEditModal';
import { QueueDrawer } from './components/player/QueueDrawer';
import { InviteRegisterView } from './components/auth/InviteRegisterView';
import { PasswordResetView } from './components/auth/PasswordResetView';
import { LoginModal } from './components/auth/LoginModal';
import { PrivateLoginView } from './components/auth/PrivateLoginView';
import { Track, Playlist, User } from './types';
import { usePlaybackController } from './hooks/usePlaybackController';
import { useLibraryData } from './hooks/useLibraryData';
import { useLibraryMutations } from './hooks/useLibraryMutations';
import { clearOfflinePlaylists, clearOfflineTracks } from './offlineLibrary';
import { LogIn, LogOut } from 'lucide-react';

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
    localStorage.removeItem('auracloud_token');
    localStorage.removeItem('auracloud_user');
    setAuthToken(null);
    setCurrentUser(null);
    library.setOfflineTracks([]);
    library.setTracks([]);
    library.setPlaylists([]);
    library.setStats(null);
    playback.resetPlayback();
    if (activeTab === 'admin') {
      setActiveTab('tracks');
    }
    showToast('Вы вышли из системы');
  };

  // Main application state
  const [activeTab, setActiveTab] = useState<string>('tracks');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const library = useLibraryData({ authToken, currentUser, onSessionExpired: handleLogout });
  const { tracks, setTracks, isServerOnline, setIsServerOnline, playlists, setPlaylists, stats, setStats, offlineTracks, setOfflineTracks, fetchStats } = library;
  const playback = usePlaybackController({ tracks, offlineTracks, isServerOnline });
  const {
    currentTrack, setCurrentTrack, isPlaying, setIsPlaying, queue, setQueue,
    isShuffle, setIsShuffle, repeatMode, localAudioUrl, offlineCoverUrls,
    handlePlayTrack, handleTogglePlayPause, handleNext, handlePrev,
    handleTrackEnd, handleCycleRepeat,
  } = playback;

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
  const mutations = useLibraryMutations({ authToken, currentUser, library, playback, showToast });
  const { downloadProgress, handleDownloadOffline, handleRemoveOffline, handleTrackUploaded,
    handleTrackIngested, handleDeleteTrack, handleToggleFavorite, handleCreatePlaylist,
    handleDeletePlaylist, handleAddToPlaylist, handleRemoveTrackFromPlaylist } = mutations;

  useEffect(() => {
    if (isServerOnline && !currentTrack && tracks.length > 0) {
      setCurrentTrack(tracks[0]);
      setQueue(tracks);
    }
  }, [currentTrack, isServerOnline, setCurrentTrack, setQueue, tracks]);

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
            {!isServerOnline && (
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-300">
                offline
              </span>
            )}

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

        <LibraryContent activeTab={activeTab} tracks={visibleTracks} favoriteTracks={favoriteTracks}
          currentTrack={currentTrack} isPlaying={isPlaying} playlists={playlists} currentUser={currentUser}
          stats={stats} authToken={authToken} selectedPlaylistId={selectedPlaylistId}
          offlineTrackIds={new Set(offlineTracks.map((item) => item.track.id))} downloadProgress={downloadProgress}
          isOfflineMode={isServerOnline === false} offlineCoverUrls={offlineCoverUrls}
          onPlayTrack={handlePlayTrack} onTogglePlayPause={handleTogglePlayPause}
          onShareTrack={(track) => setShareModalTarget({ type: 'track', item: track })}
          onEditTrack={setEditingTrack} onDeleteTrack={handleDeleteTrack} onAddToPlaylist={handleAddToPlaylist}
          onToggleFavorite={handleToggleFavorite} onDownloadOffline={handleDownloadOffline}
          onRemoveOffline={handleRemoveOffline} onSelectPlaylist={setSelectedPlaylistId}
          onCreatePlaylist={handleCreatePlaylist} onDeletePlaylist={handleDeletePlaylist}
          onRemoveTrackFromPlaylist={handleRemoveTrackFromPlaylist}
          onSharePlaylist={(playlist) => setShareModalTarget({ type: 'playlist', item: playlist })}
          onTrackIngested={handleTrackIngested} showToast={showToast} />      </main>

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
