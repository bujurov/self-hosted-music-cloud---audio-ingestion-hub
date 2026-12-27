import { useEffect, useState } from 'react';
import { listOfflinePlaylists, listOfflineTracks, replaceOfflinePlaylists, OfflineTrack } from '../offlineLibrary';
import { Playlist, ServerStats, Track, User } from '../types';

interface LibraryDataOptions {
  authToken: string | null;
  currentUser: User | null;
  onSessionExpired: () => void;
}

export function useLibraryData({ authToken, currentUser, onSessionExpired }: LibraryDataOptions) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isServerOnline, setIsServerOnline] = useState<boolean | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [stats, setStats] = useState<ServerStats | null>(null);
  const [offlineTracks, setOfflineTracks] = useState<OfflineTrack[]>([]);

  const fetchTracks = async (token = authToken) => {
    const accessToken = token || localStorage.getItem('auracloud_token');
    if (!accessToken) return;
    try {
      const response = await fetch('/api/v1/tracks', { headers: { Authorization: `Bearer ${accessToken}` } });
      if (response.status === 401) { onSessionExpired(); return; }
      if (!response.ok) { setIsServerOnline(false); return; }
      const data = await response.json();
      if (data.tracks) {
        setIsServerOnline(true);
        setTracks(data.tracks);
      }
    } catch (error) {
      console.error(error);
      setIsServerOnline(false);
    }
  };

  const fetchPlaylists = async (token = authToken) => {
    const accessToken = token || localStorage.getItem('auracloud_token');
    if (!accessToken) return;
    try {
      const response = await fetch('/api/v1/playlists', { headers: { Authorization: `Bearer ${accessToken}` } });
      if (response.status === 401) { onSessionExpired(); return; }
      if (!response.ok) throw new Error('Could not load playlists.');
      const data = await response.json();
      if (data.playlists) {
        setPlaylists(data.playlists);
        if (currentUser) void replaceOfflinePlaylists(currentUser.id, data.playlists).catch((error) => {
          console.error('Could not cache playlists for offline use:', error);
        });
      }
    } catch (error) {
      console.error(error);
      if (currentUser) {
        try { setPlaylists(await listOfflinePlaylists(currentUser.id)); }
        catch (storageError) { console.error('Could not load offline playlists:', storageError); }
      }
    }
  };

  const fetchStats = async (token = authToken) => {
    const accessToken = token || localStorage.getItem('auracloud_token');
    if (!accessToken) return;
    try {
      const response = await fetch('/api/v1/stats', { headers: { Authorization: `Bearer ${accessToken}` } });
      if (response.status === 401) { onSessionExpired(); return; }
      setStats(await response.json());
    } catch (error) { console.error(error); }
  };

  useEffect(() => {
    if (!currentUser || !authToken) {
      setIsServerOnline(null);
      setTracks([]);
      setPlaylists([]);
      setStats(null);
      return;
    }
    listOfflineTracks(currentUser.id).then(setOfflineTracks).catch((error) => {
      console.error('Could not load offline library:', error);
    });
    void fetchTracks(authToken);
    void fetchStats(authToken);
    const retryTimer = window.setInterval(() => void fetchTracks(authToken), 30000);
    const retryOnOnline = () => void fetchTracks(authToken);
    const switchToOfflineCatalog = () => setIsServerOnline(false);
    window.addEventListener('online', retryOnOnline);
    window.addEventListener('offline', switchToOfflineCatalog);
    return () => {
      window.clearInterval(retryTimer);
      window.removeEventListener('online', retryOnOnline);
      window.removeEventListener('offline', switchToOfflineCatalog);
    };
  }, [currentUser, authToken]);

  useEffect(() => {
    if (!currentUser || !authToken || isServerOnline === null) return;
    if (isServerOnline) void fetchPlaylists(authToken);
    else listOfflinePlaylists(currentUser.id).then(setPlaylists).catch((error) => {
      console.error('Could not load offline playlists:', error);
    });
  }, [authToken, currentUser, isServerOnline]);

  return { tracks, setTracks, isServerOnline, setIsServerOnline, playlists, setPlaylists,
    stats, setStats, offlineTracks, setOfflineTracks, fetchTracks, fetchPlaylists, fetchStats };
}
