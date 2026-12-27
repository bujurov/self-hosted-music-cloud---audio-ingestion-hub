import React, { useState } from 'react';
import { Play, Pause, MoreVertical, Share2, ListPlus, Trash2, Edit3, Download, Heart } from 'lucide-react';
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
function SourceBadge({ source }: { source: Track['source'] }) {
  const labels: Record<Track['source'], string> = { extension_yandex: 'Yandex', extension_vk: 'VKontakte', extension_spotify: 'Spotify', manual_upload: 'Upload', seed: 'Cloud' };
  const color = source === 'extension_yandex' ? 'text-[#eab308] border-[#eab308]/30 bg-[#eab308]/10' : source === 'extension_vk' ? 'text-[#38bdf8] border-[#38bdf8]/30 bg-[#38bdf8]/10' : source === 'extension_spotify' ? 'text-[#22c55e] border-[#22c55e]/30 bg-[#22c55e]/10' : source === 'manual_upload' ? 'text-[#a1a1aa] border-[#27272a] bg-[#18181b]' : 'text-[#f27d26] border-[#f27d26]/30 bg-[#f27d26]/10';
  return <span className={`text-[10px] font-bold uppercase tracking-wider border px-1.5 py-0.5 rounded ${color}`}>{labels[source]}</span>;
}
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
                    <td className="py-3 px-4 text-center relative font-mono text-xs text-[#52525b]">
                      <span className={`${isCurrent ? 'hidden' : 'group-hover:hidden'}`}>
                        {index + 1 < 10 ? `0${index + 1}` : index + 1}
                      </span>

                      {/* Playing soundwave animation if active */}
                      {isCurrentPlaying && (
                        <span className="flex items-end justify-center gap-0.5 h-3.5 group-hover:hidden">
                          <span className="w-0.5 bg-[#f27d26] animate-pulse h-2" />
                          <span className="w-0.5 bg-[#f27d26] animate-pulse h-3.5" />
                          <span className="w-0.5 bg-[#f27d26] animate-pulse h-1.5" />
                        </span>
                      )}

                      {/* Play / Pause button on hover */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isCurrent) {
                            onTogglePlayPause();
                          } else {
                            onPlayTrack(track);
                          }
                        }}
                        className={`p-1.5 rounded-full text-white hover:text-[#f27d26] hover:scale-110 transition-transform ${
                          isCurrent ? 'block' : 'hidden group-hover:inline-block'
                        }`}
                        title={isCurrentPlaying ? 'Pause' : 'Play'}
                      >
                        {isCurrentPlaying ? (
                          <Pause className="w-4 h-4 fill-current text-[#f27d26] hidden group-hover:inline-block" />
                        ) : (
                          <Play className="w-4 h-4 fill-current" />
                        )}
                      </button>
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
                              className={`font-medium truncate cursor-pointer hover:underline ${
                                isCurrent ? 'text-[#f27d26] font-semibold' : 'text-[#fafafa]'
                              }`}
                            >
                              {track.title}
                            </span>
                            {track.source.startsWith('extension') && (
                              <span className="text-[10px] text-[#f27d26] border border-[#f27d26]/30 px-1 rounded flex-shrink-0">
                                Ingest
                              </span>
                            )}
                            {track.favorite && (
                              <Heart className="w-3.5 h-3.5 text-[#f27d26] fill-[#f27d26] flex-shrink-0" />
                            )}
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

                    {/* Ingestion Source */}
                    <td className="py-3 px-4 hidden lg:table-cell">
                      {<SourceBadge source={track.source} />}
                    </td>

                    {/* Uploader info */}
                    <td className="py-3 px-4 hidden sm:table-cell">
                      {track.uploader ? (
                        <div className="flex items-center gap-2 max-w-[130px]" title={`@${track.uploader.username} (${track.uploader.role})`}>
                          <img
                            src={
                              track.uploader.avatarUrl ||
                              `https://api.dicebear.com/7.x/bottts/svg?seed=${track.uploader.username}`
                            }
                            alt={track.uploader.username}
                            className="w-5 h-5 rounded-full bg-[#18181b] border border-[#27272a] object-cover flex-shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <span className="text-xs text-[#a1a1aa] truncate font-medium">
                            {track.uploader.displayName || track.uploader.username}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#52525b]">—</span>
                      )}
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
