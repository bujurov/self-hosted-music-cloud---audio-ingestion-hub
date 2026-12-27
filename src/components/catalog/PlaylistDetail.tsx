import { ArrowLeft, Clock, ImagePlus, Play, Share2, Trash2 } from 'lucide-react';
import { Playlist, Track } from '../../types';
import { useState } from 'react';
import { Confirm } from '../common/Confirm';
interface PlaylistDetailProps {
  playlist: Playlist; tracks: Track[]; currentTrack: Track | null; isPlaying: boolean; isOfflineMode: boolean;
  offlineCoverUrls: Record<string, string>; onSelectPlaylist: (id: string | null) => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void; onSharePlaylist: (playlist: Playlist) => void;
  onDeletePlaylist: (id: string) => void; onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  onUpdatePlaylistCover: (playlistId: string, file: File) => void;
}
export function PlaylistDetail({ playlist: activePlaylist, tracks: playlistTracks, currentTrack, isPlaying, isOfflineMode, offlineCoverUrls, onSelectPlaylist, onPlayTrack, onSharePlaylist, onDeletePlaylist, onRemoveTrackFromPlaylist, onUpdatePlaylistCover }: PlaylistDetailProps) {
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [coverError, setCoverError] = useState('');
  const totalDuration = playlistTracks.reduce((total, track) => total + (track.duration || 0), 0);
  const formatDuration = (seconds: number) => [Math.floor(seconds / 60), Math.floor(seconds % 60)].map((part) => String(part).padStart(2, '0')).join(':');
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
                  ? activePlaylist.coverUrl?.startsWith('/uploads/covers/') || activePlaylist.coverUrl?.startsWith('blob:') ? activePlaylist.coverUrl : '/icons/AuraCloud.svg'
                  : activePlaylist.coverUrl?.startsWith('/uploads/covers/') || activePlaylist.coverUrl?.startsWith('blob:') ? activePlaylist.coverUrl : '/icons/AuraCloud.svg')
              }
              alt={activePlaylist.name}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          {!isOfflineMode && <div className="flex flex-col items-center gap-2">
            <label className="px-3 py-2 rounded-md bg-[#27272a] hover:bg-[#3f3f46] text-[#fafafa] font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              Set cover
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                className="sr-only"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (!file) return;
                  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                    setCoverError('Choose a JPEG, PNG, or WebP image.');
                    return;
                  }
                  setCoverError('');
                  onUpdatePlaylistCover(activePlaylist.id, file);
                }}
              />
            </label>
            {coverError && <span role="status" className="text-[10px] text-red-400">{coverError}</span>}
          </div>}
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
                  setIsDeleteConfirmOpen(true);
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
                {isOfflineMode ? 'This playlist has no tracks saved on this device.' : 'No tracks in this playlist yet.'}
              </p>
              {!isOfflineMode && <p className="text-[11px] mt-1">Add tracks using the menu button on any track row.</p>}
            </div>
          )}
        </div>
        <Confirm open={isDeleteConfirmOpen} title="Delete playlist?" message={`Delete “${activePlaylist.name}”?`} confirmLabel="Delete playlist" onCancel={() => setIsDeleteConfirmOpen(false)} onConfirm={() => { onDeletePlaylist(activePlaylist.id); onSelectPlaylist(null); setIsDeleteConfirmOpen(false); }} />
      </div>
    );
}
