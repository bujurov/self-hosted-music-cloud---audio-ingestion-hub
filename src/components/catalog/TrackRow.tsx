import React from 'react';
import { Play, Pause, Heart } from 'lucide-react';
import { Track, Playlist } from '../../types';
import { TrackActionsMenu } from './TrackActionsMenu';
interface TrackRowProps {
  key?: React.Key;
  track: Track; index: number; isCurrent: boolean; isPlaying: boolean; isOfflineMode: boolean;
  offlineCoverUrl?: string; isSavedOffline: boolean; downloadProgress?: number; playlists: Playlist[];
  onPlayTrack: (track: Track) => void; onTogglePlayPause: () => void;
  onToggleFavorite: (trackId: string) => void; onShareTrack: (track: Track) => void;
  onRemoveOffline?: (track: Track) => void; onDownloadOffline?: (track: Track) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onEditTrack: (track: Track) => void; onDeleteTrack: (trackId: string) => void;
}
const formatDuration = (seconds: number) => {
  if (!seconds || Number.isNaN(seconds)) return '00:00';
  const minutes = Math.floor(seconds / 60); const remainder = Math.floor(seconds % 60);
  return `${minutes < 10 ? '0' : ''}${minutes}:${remainder < 10 ? '0' : ''}${remainder}`;
};
export function TrackRow({ track, index, isCurrent, isPlaying, isOfflineMode, offlineCoverUrl, isSavedOffline, downloadProgress, playlists, onPlayTrack, onTogglePlayPause, onToggleFavorite, onShareTrack, onRemoveOffline, onDownloadOffline, onAddToPlaylist, onEditTrack, onDeleteTrack }: TrackRowProps) {
  const isCurrentPlaying = isCurrent && isPlaying;        return (
                  <tr
                    key={track.id}
                    id={`track-row-${track.id}`}
                    className={`group hover:bg-[#18181b] border-b border-[#1e1e2e]/50 cursor-pointer transition-colors ${
                      isCurrent ? 'bg-[#18181b]/70' : ''
                    }`}
                  >
                    {/* Index or Play Button */}
                    <td className="py-3 px-4 text-center font-mono text-xs text-[#52525b]">
                      <div className="relative mx-auto h-7 w-7">
                        <span className={`absolute inset-0 flex items-center justify-center group-hover:opacity-0 ${isCurrentPlaying ? 'opacity-0' : ''}`}>
                          {index + 1 < 10 ? `0${index + 1}` : index + 1}
                        </span>

                        {isCurrentPlaying && (
                          <span className="absolute inset-0 flex h-6 items-end justify-center gap-0.5 group-hover:opacity-0" aria-hidden="true">
                            <span className="h-1.5 w-0.5 rounded-full bg-[#f27d26] animate-bounce [animation-delay:-0.3s]" />
                            <span className="h-3.5 w-0.5 rounded-full bg-[#f27d26] animate-bounce [animation-delay:-0.15s]" />
                            <span className="h-2.5 w-0.5 rounded-full bg-[#f27d26] animate-bounce" />
                          </span>
                        )}

                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            if (isCurrent) onTogglePlayPause();
                            else onPlayTrack(track);
                          }}
                          className="absolute inset-0 flex items-center justify-center rounded-full text-white opacity-0 transition-transform hover:scale-110 hover:text-[#f27d26] group-hover:opacity-100"
                          title={isCurrentPlaying ? 'Pause' : 'Play'}
                          aria-label={isCurrentPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                        >
                          {isCurrentPlaying ? <Pause className="h-4 w-4 fill-current text-[#f27d26]" /> : <Play className="h-4 w-4 fill-current" />}
                        </button>
                      </div>
                    </td>

                    {/* Title & Cover Art */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            (isOfflineMode ? offlineCoverUrl : track.coverUrl) ||
                            'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80'
                          }
                          alt={track.title}
                          className="w-10 h-10 rounded object-cover flex-shrink-0 bg-[#18181b] border border-[#27272a]"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              onClick={() => onPlayTrack(track)}
                              className={`font-semibold tracking-[-0.01em] truncate cursor-pointer hover:underline ${
                                isCurrent ? 'text-[#f27d26] font-semibold' : 'text-[#fafafa]'
                              }`}
                            >
                              {track.title}
                            </span>
                            {track.favorite && (
                              <Heart className="w-3.5 h-3.5 text-[#f27d26] fill-[#f27d26] flex-shrink-0" />
                            )}
                          </div>
                          <div className="mobile-track-details">
                            <span className="truncate">{track.artist}</span>
                            <span>{formatDuration(track.duration)}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Artist */}
                    <td className="py-3 px-4 text-[#a1a1aa] truncate max-w-[160px]">
                      {track.artist}
                    </td>

                    {/* Album */}
                    <td className="py-3 px-4 hidden md:table-cell text-xs text-[#a1a1aa] italic truncate max-w-[180px]">
                      {track.album || '—'}
                    </td>

                    {/* Quality / Bitrate */}
                    <td className="py-3 px-4 text-right font-mono text-[11px] hidden sm:table-cell">
                      {track.bitrate ? (
                        <span className="text-[#a1a1aa]">{track.bitrate} kbps</span>
                      ) : (
                        <span className="text-[#f27d26] uppercase font-bold">Hi-Res</span>
                      )}
                    </td>

                    {/* Duration */}
                    <td className="py-3 px-4 text-right font-mono text-[11px] text-[#a1a1aa]">
                      {formatDuration(track.duration)}
                    </td>

                    <TrackActionsMenu track={track} isOfflineMode={isOfflineMode} isSavedOffline={isSavedOffline} downloadProgress={downloadProgress} playlists={playlists} onToggleFavorite={onToggleFavorite} onShareTrack={onShareTrack} onRemoveOffline={onRemoveOffline} onDownloadOffline={onDownloadOffline} onAddToPlaylist={onAddToPlaylist} onEditTrack={onEditTrack} onDeleteTrack={onDeleteTrack} />
                  </tr>
        );
}
