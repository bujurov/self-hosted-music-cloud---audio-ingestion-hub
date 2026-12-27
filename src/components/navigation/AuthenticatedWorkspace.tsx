import { Sidebar } from './Sidebar';
import { LibraryContent } from './LibraryContent';
import { WorkspaceHeader } from './WorkspaceHeader';
import { AudioPlayer } from '../player/AudioPlayer';
import { QueueDrawer } from '../player/QueueDrawer';
import { UploadModal } from '../ingestion/UploadModal';
import { ShareModal } from '../sharing/ShareModal';
import { MetadataEditModal } from '../catalog/MetadataEditModal';
import { LoginModal } from '../auth/LoginModal';
import { Playlist, Track, User } from '../../types';
import { useState } from 'react';
import { useLibraryData } from '../../hooks/useLibraryData';
import { usePlaybackController } from '../../hooks/usePlaybackController';
import { useLibraryMutations } from '../../hooks/useLibraryMutations';

type ShareTarget = { type: 'track'; item: Track } | { type: 'playlist'; item: Playlist } | null;

interface AuthenticatedWorkspaceProps {
  library: ReturnType<typeof useLibraryData>;
  playback: ReturnType<typeof usePlaybackController>;
  mutations: ReturnType<typeof useLibraryMutations>;
  auth: { token: string | null; user: User; setUser: (user: User) => void; isLoginOpen: boolean; setLoginOpen: (open: boolean) => void; onLoginSuccess: (token: string, user: User) => void; onLogout: () => void };
  ui: {
    activeTab: string; setActiveTab: (tab: string) => void;
    selectedPlaylistId: string | null; setSelectedPlaylistId: (id: string | null) => void;
    isUploadOpen: boolean; setUploadOpen: (open: boolean) => void;
    isQueueOpen: boolean; setQueueOpen: (open: boolean) => void;
    shareModalTarget: ShareTarget; setShareModalTarget: (target: ShareTarget) => void;
    editingTrack: Track | null; setEditingTrack: (track: Track | null) => void;
  };
  toast: { message: string | null; show: (message: string) => void };
}

export function AuthenticatedWorkspace({ library, playback, mutations, auth, ui, toast }: AuthenticatedWorkspaceProps) {
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const { tracks, playlists, stats, isServerOnline, offlineTracks, setTracks } = library;
  const { currentTrack, setCurrentTrack, isPlaying, setIsPlaying, queue, setQueue, isShuffle, setIsShuffle,
    repeatMode, localAudioUrl, offlineCoverUrls, handlePlayTrack, handleTogglePlayPause, handleNext,
    handlePrev, handleTrackEnd, handleCycleRepeat } = playback;
  const { downloadProgress, handleDownloadOffline, handleRemoveOffline, handleTrackUploaded,
    handleDeleteTrack, handleToggleFavorite, handleCreatePlaylist,
    handleDeletePlaylist, handleAddToPlaylist, handleRemoveTrackFromPlaylist, handleUpdatePlaylistCover } = mutations;
  const { activeTab, setActiveTab, selectedPlaylistId, setSelectedPlaylistId, isUploadOpen,
    setUploadOpen, isQueueOpen, setQueueOpen, shareModalTarget, setShareModalTarget,
    editingTrack, setEditingTrack } = ui;
  const visibleTracks = isServerOnline === false ? offlineTracks.map((saved) => saved.track) : tracks;
  const favoriteTracks = visibleTracks.filter((track) => track.favorite);

  const handleUpdateAvatar = async (file: File) => {
    const formData = new FormData();
    formData.append('avatar', file);
    const response = await fetch('/api/v1/auth/me/avatar', {
      method: 'PUT',
      headers: auth.token ? { Authorization: `Bearer ${auth.token}` } : {},
      body: formData,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not update profile picture.');
    auth.setUser(data.user as User);
    localStorage.setItem('auracloud_user', JSON.stringify(data.user));
    toast.show('Profile picture updated.');
  };

  return (
    <div className="flex h-screen bg-[#09090b] text-[#fafafa] font-sans overflow-hidden select-none">
      {toast.message && <div className="fixed top-20 right-8 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-[#18181b] border border-[#27272a] shadow-2xl ring-1 ring-[#f27d26]/30 text-xs font-semibold text-white animate-fade-in backdrop-blur-md"><div className="w-2 h-2 rounded-full bg-[#f27d26] animate-pulse shrink-0" /><span>{toast.message}</span></div>}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} playlists={playlists}
        onSelectPlaylist={(playlistId) => { setSelectedPlaylistId(playlistId); setActiveTab('playlists'); }}
        onOpenUpload={() => { setUploadOpen(true); setIsMobileNavOpen(false); }} stats={stats} currentUser={auth.user}
        isOfflineMode={isServerOnline === false} isMobileNavOpen={isMobileNavOpen}
        onCloseMobileNav={() => setIsMobileNavOpen(false)} />
      <main className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative bg-[#09090b]">
        <WorkspaceHeader activeTab={activeTab} isServerOnline={isServerOnline} currentUser={auth.user}
          onLogout={auth.onLogout} onLogin={() => auth.setLoginOpen(true)}
          onUpdateAvatar={handleUpdateAvatar}
          isMobileNavOpen={isMobileNavOpen} onToggleMobileNav={() => setIsMobileNavOpen((open) => !open)} />
        <LibraryContent activeTab={activeTab} tracks={visibleTracks} favoriteTracks={favoriteTracks}
          currentTrack={currentTrack} isPlaying={isPlaying} playlists={playlists} currentUser={auth.user}
          stats={stats} authToken={auth.token} selectedPlaylistId={selectedPlaylistId}
          offlineTrackIds={new Set(offlineTracks.map((item) => item.track.id))} downloadProgress={downloadProgress}
          isOfflineMode={isServerOnline === false} offlineCoverUrls={offlineCoverUrls}
          onPlayTrack={handlePlayTrack} onTogglePlayPause={handleTogglePlayPause}
          onShareTrack={(track) => setShareModalTarget({ type: 'track', item: track })}
          onEditTrack={setEditingTrack} onDeleteTrack={handleDeleteTrack} onAddToPlaylist={handleAddToPlaylist}
          onToggleFavorite={handleToggleFavorite} onDownloadOffline={handleDownloadOffline}
          onRemoveOffline={handleRemoveOffline} onSelectPlaylist={setSelectedPlaylistId}
          onCreatePlaylist={handleCreatePlaylist} onDeletePlaylist={handleDeletePlaylist}
          onRemoveTrackFromPlaylist={handleRemoveTrackFromPlaylist}
          onUpdatePlaylistCover={handleUpdatePlaylistCover}
          onSharePlaylist={(playlist) => setShareModalTarget({ type: 'playlist', item: playlist })}
          showToast={toast.show} />
      </main>
      <AudioPlayer currentTrack={currentTrack} isPlaying={isPlaying} onPlayPause={handleTogglePlayPause}
        onNext={handleNext} onPrev={handlePrev} onTrackEnd={handleTrackEnd} queue={queue}
        onOpenQueue={() => setQueueOpen(!isQueueOpen)} onShare={(track) => setShareModalTarget({ type: 'track', item: track })}
        isShuffle={isShuffle} onToggleShuffle={() => setIsShuffle(!isShuffle)} repeatMode={repeatMode}
        onCycleRepeat={handleCycleRepeat} authToken={auth.token} localAudioUrl={localAudioUrl} />
      <QueueDrawer isOpen={isQueueOpen} onClose={() => setQueueOpen(false)} queue={queue} currentTrack={currentTrack}
        onPlayTrack={(track) => { setCurrentTrack(track); setIsPlaying(true); }}
        onRemoveFromQueue={(index) => setQueue(queue.filter((_, queueIndex) => queueIndex !== index))}
        onClearQueue={() => setQueue([])} />
      <UploadModal isOpen={isUploadOpen} onClose={() => setUploadOpen(false)} onTrackUploaded={handleTrackUploaded} />
      <ShareModal isOpen={!!shareModalTarget} onClose={() => setShareModalTarget(null)} target={shareModalTarget} />
      <MetadataEditModal isOpen={!!editingTrack} track={editingTrack} onClose={() => setEditingTrack(null)}
        onSave={(updatedTrack) => {
          setTracks(tracks.map((track) => track.id === updatedTrack.id ? updatedTrack : track));
          if (currentTrack?.id === updatedTrack.id) setCurrentTrack(updatedTrack);
          toast.show(`Updated tags for "${updatedTrack.title}"`);
        }} />
      <LoginModal isOpen={auth.isLoginOpen} onClose={() => auth.setLoginOpen(false)} onLoginSuccess={auth.onLoginSuccess} />
    </div>
  );
}
