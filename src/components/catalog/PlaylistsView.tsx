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
    return (
      <div className="space-y-6">
        <button
          onClick={() => onSelectPlaylist(null)}
          className="flex items-center gap-2 text-xs font-semibold text-[#a1a1aa] hover:text-[#f27d26] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to all playlists
        </button>

        {/* Playlist Hero */}
        <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6 bg-[#18181b] p-6 rounded-xl border border-[#27272a]">
          <div className="w-44 h-44 rounded-lg overflow-hidden bg-[#09090b] border border-[#27272a] shadow-2xl flex-shrink-0">
            <img
              src={
                (isOfflineMode
                  ? offlineCoverUrls[playlistTracks[0]?.id || ''] || '/icons/pwa-192.svg'
                  : activePlaylist.coverUrl || playlistTracks[0]?.coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80')
              }
              alt={activePlaylist.name}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="space-y-2 text-center sm:text-left flex-1">
            <span className="text-[10px] uppercase tracking-widest font-bold text-[#f27d26]">
              Playlist
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#fafafa] tracking-tight">
              {activePlaylist.name}
            </h2>
            {activePlaylist.description && (
              <p className="text-sm text-[#a1a1aa]">{activePlaylist.description}</p>
            )}
            <div className="flex items-center justify-center sm:justify-start gap-3 text-xs text-[#52525b] font-mono">
              <span>{playlistTracks.length} tracks</span>
              <span>•</span>
              <span>{formatDuration(totalDuration)}</span>
            </div>
            <div className="flex items-center justify-center sm:justify-start gap-3 pt-2">
              {playlistTracks.length > 0 && (
                <button
                  onClick={() => onPlayTrack(playlistTracks[0], playlistTracks)}
                  className="px-5 py-2 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-xs flex items-center gap-2 transition-colors shadow-sm"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play All
                </button>
              )}
              {!isOfflineMode && <button
                onClick={() => onSharePlaylist(activePlaylist)}
                className="px-3.5 py-2 rounded-md bg-[#27272a] hover:bg-[#3f3f46] text-[#fafafa] font-semibold text-xs flex items-center gap-2 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>}
              {!isOfflineMode && <button
                onClick={() => {
                  if (confirm(`Delete playlist "${activePlaylist.name}"?`)) {
                    onDeletePlaylist(activePlaylist.id);
                    onSelectPlaylist(null);
                  }
                }}
                className="px-3.5 py-2 rounded-md bg-[#18181b] hover:bg-red-500/10 text-red-400 border border-[#27272a] font-semibold text-xs flex items-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>}
            </div>
          </div>
        </div>

        {/* Tracks List */}
        <div className="bg-[#09090b] border border-[#1e1e2e] rounded-xl overflow-hidden shadow-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#52525b] border-b border-[#1e1e2e]">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4 hidden md:table-cell">Artist</th>
                <th className="py-3 px-4 text-right w-24">Time</th>
                {!isOfflineMode && <th className="py-3 px-4 text-center w-16">Remove</th>}
              </tr>
            </thead>
            <tbody className="text-sm text-[#a1a1aa]">
              {playlistTracks.map((track, i) => {
                const isCurrent = currentTrack?.id === track.id;
                const isCurrentPlaying = isCurrent && isPlaying;
                return (
                  <tr
                    key={track.id}
                    className={`group hover:bg-[#18181b] border-b border-[#1e1e2e]/50 transition-colors ${
                      isCurrent ? 'bg-[#18181b]/70' : ''
                    }`}
                  >
                    <td
                      onClick={() => onPlayTrack(track, playlistTracks)}
                      className="py-3 px-4 text-center font-mono text-xs text-[#52525b] cursor-pointer"
                    >
                      {isCurrentPlaying ? (
                        <span className="flex items-end justify-center gap-0.5 h-3.5">
                          <span className="w-0.5 bg-[#f27d26] animate-pulse h-2" />
                          <span className="w-0.5 bg-[#f27d26] animate-pulse h-3.5" />
                          <span className="w-0.5 bg-[#f27d26] animate-pulse h-1.5" />
                        </span>
                      ) : (
                        <span>{i + 1 < 10 ? `0${i + 1}` : i + 1}</span>
                      )}
                    </td>
                    <td
                      onClick={() => onPlayTrack(track, playlistTracks)}
                      className="py-3 px-4 cursor-pointer"
                    >
                      <span
                        className={`font-medium ${
                          isCurrent ? 'text-[#f27d26] font-semibold' : 'text-[#fafafa]'
                        }`}
                      >
                        {track.title}
                      </span>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell text-xs text-[#a1a1aa]">
                      {track.artist}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-[#a1a1aa]">
                      {formatDuration(track.duration)}
                    </td>
                    {!isOfflineMode && <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => onRemoveTrackFromPlaylist(activePlaylist.id, track.id)}
                        className="p-1.5 rounded text-[#52525b] hover:text-red-400 hover:bg-[#27272a] transition-colors"
                        title="Remove from playlist"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>}
                  </tr>
                );
              })}
            </tbody>
          </table>

          {playlistTracks.length === 0 && (
            <div className="text-center py-12 text-[#52525b]">
              <p className="text-xs">
                {isOfflineMode ? 'В этом плейлисте нет треков, сохранённых на устройстве.' : 'No tracks in this playlist yet.'}
              </p>
              {!isOfflineMode && <p className="text-[11px] mt-1">Add tracks using the menu button on any track row.</p>}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#fafafa]">Playlists</h1>
          <p className="text-xs text-[#a1a1aa] mt-0.5">
            {isOfflineMode
              ? 'Плейлисты сохранены на этом устройстве; доступны только сохранённые офлайн-треки.'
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
                    ? offlineCoverUrls[tracks.find((track) => pl.trackIds.includes(track.id))?.id || ''] || '/icons/pwa-192.svg'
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
