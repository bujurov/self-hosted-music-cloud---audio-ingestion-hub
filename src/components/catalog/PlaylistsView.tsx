import React, { useState } from 'react';
import {
  ListPlus,
  Play,
  Share2,
  Trash2,
  Plus,
  ArrowLeft,
  Clock,
} from 'lucide-react';
import { Playlist, Track } from '../../types';
import { PlaylistDetail } from './PlaylistDetail';

interface PlaylistsViewProps {
  playlists: Playlist[];
  tracks: Track[];
  selectedPlaylistId: string | null;
  onSelectPlaylist: (id: string | null) => void;
  onCreatePlaylist: (name: string, description: string) => void;
  onDeletePlaylist: (id: string) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onSharePlaylist: (playlist: Playlist) => void;
  onUpdatePlaylistCover: (playlistId: string, file: File) => void;
  currentTrack: Track | null;
  isPlaying: boolean;
  isOfflineMode?: boolean;
  offlineCoverUrls?: Record<string, string>;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  playlists,
  tracks,
  selectedPlaylistId,
  onSelectPlaylist,
  onCreatePlaylist,
  onDeletePlaylist,
  onRemoveTrackFromPlaylist,
  onPlayTrack,
  onSharePlaylist,
  onUpdatePlaylistCover,
  currentTrack,
  isPlaying,
  isOfflineMode = false,
  offlineCoverUrls = {},
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [newPlName, setNewPlName] = useState('');
  const [newPlDesc, setNewPlDesc] = useState('');

  const activePlaylist = playlists.find((p) => p.id === selectedPlaylistId) || null;

  const playlistTracks = activePlaylist
    ? (activePlaylist.trackIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter(Boolean) as Track[])
    : [];
  const getVisibleTrackCount = (playlist: Playlist) => isOfflineMode
    ? playlist.trackIds.filter((id) => tracks.some((track) => track.id === id)).length
    : playlist.trackIds.length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlName.trim()) return;
    onCreatePlaylist(newPlName.trim(), newPlDesc.trim());
    setNewPlName('');
    setNewPlDesc('');
    setIsCreating(false);
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const totalDuration = playlistTracks.reduce((acc, t) => acc + (t.duration || 0), 0);

  if (activePlaylist) {
    return <PlaylistDetail playlist={activePlaylist} tracks={playlistTracks} currentTrack={currentTrack}
      isPlaying={isPlaying} isOfflineMode={isOfflineMode} offlineCoverUrls={offlineCoverUrls}
      onSelectPlaylist={onSelectPlaylist} onPlayTrack={onPlayTrack} onSharePlaylist={onSharePlaylist}
      onDeletePlaylist={onDeletePlaylist} onRemoveTrackFromPlaylist={onRemoveTrackFromPlaylist}
      onUpdatePlaylistCover={onUpdatePlaylistCover} />;
  }
  return (
    <div className="space-y-6">
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#fafafa]">Playlists</h1>
          <p className="text-xs text-[#a1a1aa] mt-0.5">
            {isOfflineMode
              ? 'Playlists saved on this device include only tracks saved for offline listening.'
              : 'Custom audio collections with shareable secret links'}
          </p>
        </div>
        {!isOfflineMode && <button
          onClick={() => setIsCreating(true)}
          className="px-4 py-2 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          Create Playlist
        </button>}
      </div>

      {isCreating && (
        <form
          onSubmit={handleCreate}
          className="bg-[#18181b] p-5 rounded-xl border border-[#27272a] space-y-4 max-w-md animate-fade-in"
        >
          <h3 className="text-sm font-bold text-[#fafafa]">New Playlist</h3>
          <div>
            <label className="block text-[11px] text-[#52525b] uppercase font-bold tracking-wider mb-1">
              Title
            </label>
            <input
              type="text"
              value={newPlName}
              onChange={(e) => setNewPlName(e.target.value)}
              placeholder="e.g. Focus & Coding, Lossless Jazz"
              className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#f27d26]"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#52525b] uppercase font-bold tracking-wider mb-1">
              Description (Optional)
            </label>
            <input
              type="text"
              value={newPlDesc}
              onChange={(e) => setNewPlDesc(e.target.value)}
              placeholder="e.g. High-fidelity background sessions"
              className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#f27d26]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-3 py-1.5 rounded-md text-xs text-[#a1a1aa] hover:bg-[#27272a]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-xs"
            >
              Save
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {playlists.map((pl) => (
          <div
            key={pl.id}
            onClick={() => onSelectPlaylist(pl.id)}
            className="group bg-[#18181b] border border-[#27272a] rounded-xl p-3 hover:border-[#f27d26]/50 transition-all cursor-pointer shadow-md"
          >
            <div className="relative aspect-square rounded-lg overflow-hidden bg-[#09090b] mb-3 border border-[#27272a]">
              <img
                src={
                  (isOfflineMode
                    ? pl.coverUrl || offlineCoverUrls[tracks.find((track) => pl.trackIds.includes(track.id))?.id || ''] || '/icons/AuraCloud.svg'
                    : pl.coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80')
                }
                alt={pl.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                referrerPolicy="no-referrer"
              />
            </div>
            <h3 className="font-bold text-sm text-[#fafafa] truncate group-hover:text-[#f27d26] transition-colors">
              {pl.name}
            </h3>
            <p className="text-xs text-[#a1a1aa] truncate mt-0.5">
              {pl.description || `${getVisibleTrackCount(pl)} tracks`}
            </p>
            <div className="flex items-center justify-between text-[10px] text-[#52525b] mt-2 font-mono">
              <span>{getVisibleTrackCount(pl)} tracks</span>
              <span className="text-[#f27d26]">Playlist</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
