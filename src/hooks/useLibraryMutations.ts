import { useState } from 'react';
import { deleteOfflineTrack, OfflineTrack, replaceOfflinePlaylists, saveOfflineTrack } from '../offlineLibrary';
import { Playlist, Track, User } from '../types';
import { useLibraryData } from './useLibraryData';
import { usePlaybackController } from './usePlaybackController';

interface LibraryMutationsOptions {
  authToken: string | null;
  currentUser: User | null;
  library: ReturnType<typeof useLibraryData>;
  playback: ReturnType<typeof usePlaybackController>;
  showToast: (message: string) => void;
}

export function useLibraryMutations({ authToken, currentUser, library, playback, showToast }: LibraryMutationsOptions) {
  const { tracks, setTracks, playlists, setPlaylists, offlineTracks, setOfflineTracks, fetchStats } = library;
  const { currentTrack, setCurrentTrack, setIsPlaying, queue, setQueue } = playback;
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});

  const handleDownloadOffline = async (track: Track) => {
    if (!currentUser || !authToken || downloadProgress[track.id] !== undefined) return;
    setDownloadProgress((current) => ({ ...current, [track.id]: 0 }));
    try {
      const estimate = await navigator.storage?.estimate?.();
      if (estimate?.quota && estimate.quota - (estimate.usage || 0) < track.size) {
        throw new Error('Not enough browser storage. Free up space and try again.');
      }
      const response = await fetch(`/api/v1/tracks/stream/${track.id}?auth_token=${encodeURIComponent(authToken)}`);
      if (!response.ok || !response.body) throw new Error('Could not download the track. Check your connection and sign in again.');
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
        } catch { /* Remote covers can disallow cross-origin reads. */ }
      }
      const saved: OfflineTrack = { userId: currentUser.id, track, audio, cover, savedAt: Date.now(), size: audio.size + (cover?.size || 0) };
      await saveOfflineTrack(saved);
      setOfflineTracks((current) => [...current.filter((item) => item.track.id !== track.id), saved]);
      showToast(`“${track.title}” saved for offline listening.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not save the track for offline listening.');
    } finally {
      setDownloadProgress((current) => { const next = { ...current }; delete next[track.id]; return next; });
    }
  };

  const handleRemoveOffline = async (track: Track) => {
    if (!currentUser) return;
    await deleteOfflineTrack(currentUser.id, track.id);
    setOfflineTracks((current) => current.filter((item) => item.track.id !== track.id));
  };

  const handleTrackUploaded = (newTrack: Track) => {
    setTracks([newTrack, ...tracks]);
    setQueue([newTrack, ...queue]);
    setCurrentTrack(newTrack);
    setIsPlaying(true);
    void fetchStats();
    showToast(`Uploaded "${newTrack.title}" successfully!`);
  };

  const handleTrackIngested = (newTrack: Track) => {
    setTracks([newTrack, ...tracks]);
    setQueue([newTrack, ...queue]);
    void fetchStats();
    showToast(`Ingested "${newTrack.title}" into cloud library!`);
  };

  const handleDeleteTrack = async (trackId: string) => {
    const token = authToken || localStorage.getItem('auracloud_token');
    try {
      await fetch(`/api/v1/tracks/${trackId}`, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : {} });
      setTracks(tracks.filter((track) => track.id !== trackId));
      setQueue(queue.filter((track) => track.id !== trackId));
      if (currentTrack?.id === trackId) { setCurrentTrack(null); setIsPlaying(false); }
      void fetchStats();
      showToast('Track deleted from storage.');
    } catch (error) { console.error(error); }
  };

  const handleToggleFavorite = async (trackId: string) => {
    const track = tracks.find((item) => item.id === trackId);
    if (!track) return;
    const favorite = !track.favorite;
    setTracks((current) => current.map((item) => item.id === trackId ? { ...item, favorite } : item));
    const savedTrack = offlineTracks.find((item) => item.track.id === trackId);
    const updatedSaved = savedTrack ? { ...savedTrack, track: { ...savedTrack.track, favorite } } : null;
    if (updatedSaved) {
      setOfflineTracks((current) => current.map((item) => item.track.id === trackId ? updatedSaved : item));
      void saveOfflineTrack(updatedSaved).catch(console.error);
    }
    const token = authToken || localStorage.getItem('auracloud_token');
    try {
      const response = await fetch(`/api/v1/tracks/${trackId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ favorite }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'Could not update favorites.');
      }
    } catch (error) {
      setTracks((current) => current.map((item) => item.id === trackId ? { ...item, favorite: track.favorite } : item));
      if (savedTrack) {
        setOfflineTracks((current) => current.map((item) => item.track.id === trackId ? savedTrack : item));
        void saveOfflineTrack(savedTrack).catch(console.error);
      }
      showToast(error instanceof Error ? error.message : 'Could not update favorites.');
    }
  };

  const savePlaylistsOffline = (next: Playlist[]) => {
    if (currentUser) void replaceOfflinePlaylists(currentUser.id, next).catch(console.error);
  };

  const handleCreatePlaylist = async (name: string, description: string) => {
    const token = authToken || localStorage.getItem('auracloud_token');
    try {
      const response = await fetch('/api/v1/playlists', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ name, description }) });
      const data = await response.json();
      if (data.playlist) { const next = [...playlists, data.playlist]; setPlaylists(next); savePlaylistsOffline(next); showToast(`Created playlist "${name}"`); }
    } catch (error) { console.error(error); }
  };

  const handleDeletePlaylist = async (playlistId: string) => {
    const token = authToken || localStorage.getItem('auracloud_token');
    try {
      await fetch(`/api/v1/playlists/${playlistId}`, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const next = playlists.filter((playlist) => playlist.id !== playlistId);
      setPlaylists(next); savePlaylistsOffline(next); showToast('Playlist deleted.');
    } catch (error) { console.error(error); }
  };

  const updatePlaylistTracks = async (playlistId: string, trackIds: string[], successMessage?: string) => {
    const token = authToken || localStorage.getItem('auracloud_token');
    try {
      await fetch(`/api/v1/playlists/${playlistId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ trackIds }) });
      const next = playlists.map((playlist) => playlist.id === playlistId ? { ...playlist, trackIds } : playlist);
      setPlaylists(next); savePlaylistsOffline(next);
      if (successMessage) showToast(successMessage);
    } catch (error) { console.error(error); }
  };

  const handleAddToPlaylist = async (playlistId: string, trackId: string) => {
    const playlist = playlists.find((item) => item.id === playlistId);
    if (!playlist) return;
    if (playlist.trackIds.includes(trackId)) { showToast('Track already exists in playlist.'); return; }
    await updatePlaylistTracks(playlistId, [...playlist.trackIds, trackId], `Added to "${playlist.name}"`);
  };

  const handleRemoveTrackFromPlaylist = async (playlistId: string, trackId: string) => {
    const playlist = playlists.find((item) => item.id === playlistId);
    if (!playlist) return;
    await updatePlaylistTracks(playlistId, playlist.trackIds.filter((id) => id !== trackId));
  };

  const handleUpdatePlaylistCover = async (playlistId: string, file: File) => {
    const token = authToken || localStorage.getItem('auracloud_token');
    const formData = new FormData();
    formData.append('cover', file);
    try {
      const response = await fetch(`/api/v1/playlists/${playlistId}/cover`, {
        method: 'PUT',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update playlist cover.');
      const next = playlists.map((playlist) => playlist.id === playlistId
        ? { ...playlist, coverUrl: data.coverUrl }
        : playlist);
      setPlaylists(next);
      savePlaylistsOffline(next);
      showToast('Playlist cover updated.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not update playlist cover.');
    }
  };

  return { downloadProgress, handleDownloadOffline, handleRemoveOffline, handleTrackUploaded,
    handleTrackIngested, handleDeleteTrack, handleToggleFavorite, handleCreatePlaylist,
    handleDeletePlaylist, handleAddToPlaylist, handleRemoveTrackFromPlaylist, handleUpdatePlaylistCover };
}
