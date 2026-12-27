import React, { useState, useEffect, useCallback } from 'react';
import { PublicShareView } from './components/sharing/PublicShareView';
import { InviteRegisterView } from './components/auth/InviteRegisterView';
import { PasswordResetView } from './components/auth/PasswordResetView';
import { PrivateLoginView } from './components/auth/PrivateLoginView';
import { AuthenticatedWorkspace } from './components/navigation/AuthenticatedWorkspace';
import { Track, Playlist, User } from './types';
import { usePlaybackController } from './hooks/usePlaybackController';
import { useLibraryData } from './hooks/useLibraryData';
import { useLibraryMutations } from './hooks/useLibraryMutations';
import { useAuthSession } from './hooks/useAuthSession';
import { clearOfflinePlaylists, clearOfflineTracks } from './offlineLibrary';

export default function App() {
  // Check if opened via URL params (?share=TOKEN or ?invite=TOKEN or ?reset=TOKEN)
  const [shareToken, setShareToken] = useState<string | null>(() => new URLSearchParams(window.location.search).get('share'));
  const [inviteToken, setInviteToken] = useState<string | null>(() => new URLSearchParams(window.location.search).get('invite'));
  const [resetToken, setResetToken] = useState<string | null>(() => new URLSearchParams(window.location.search).get('reset'));

  const { authToken, setAuthToken, currentUser, setCurrentUser, isAuthChecking } = useAuthSession();
  const [isLoginOpen, setIsLoginOpen] = useState(false);

  const handleLoginSuccess = (token: string, user: User) => {
    localStorage.setItem('auracloud_token', token);
    localStorage.setItem('auracloud_user', JSON.stringify(user));
    setAuthToken(token);
    setCurrentUser(user);
    setIsLoginOpen(false);
    showToast(`Welcome, ${user.displayName || user.username}!`);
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
    showToast('You have signed out.');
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

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);
  const mutations = useLibraryMutations({ authToken, currentUser, library, playback, showToast });
  const { downloadProgress, handleDownloadOffline, handleRemoveOffline, handleTrackUploaded,
    handleDeleteTrack, handleToggleFavorite, handleCreatePlaylist,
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
          showToast('Password updated. Sign in with your new password.');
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
          <span className="text-xs text-[#71717a] font-medium">Checking your session...</span>
        </div>
      </div>
    );
  }

  // 5. UNREGISTERED / UNAUTHENTICATED USERS:
  // ALL pages are private! Only shared track/playlist links can be viewed publicly.
  if (!currentUser) {
    return <PrivateLoginView onLoginSuccess={handleLoginSuccess} />;
  }

  return <AuthenticatedWorkspace library={library} playback={playback} mutations={mutations}
    auth={{ token: authToken, user: currentUser, setUser: setCurrentUser, isLoginOpen, setLoginOpen: setIsLoginOpen,
      onLoginSuccess: handleLoginSuccess, onLogout: handleLogout }}
    ui={{ activeTab, setActiveTab, selectedPlaylistId, setSelectedPlaylistId, isUploadOpen,
      setUploadOpen: setIsUploadOpen, isQueueOpen, setQueueOpen: setIsQueueOpen,
      shareModalTarget, setShareModalTarget, editingTrack, setEditingTrack }}
    toast={{ message: toastMessage, show: showToast }} />;
}
