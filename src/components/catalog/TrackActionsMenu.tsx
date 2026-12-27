import React, { useState } from 'react';
import { MoreVertical, Share2, ListPlus, Trash2, Edit3, Download, Heart } from 'lucide-react';
import { Track, Playlist } from '../../types';
import { Confirm } from '../common/Confirm';
interface TrackActionsMenuProps {
  track: Track; isOfflineMode: boolean; isSavedOffline: boolean; downloadProgress?: number;
  playlists: Playlist[]; onToggleFavorite: (trackId: string) => void; onShareTrack: (track: Track) => void;
  onRemoveOffline?: (track: Track) => void; onDownloadOffline?: (track: Track) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onEditTrack: (track: Track) => void; onDeleteTrack: (trackId: string) => void;
}
export function TrackActionsMenu({ track, isOfflineMode, isSavedOffline, downloadProgress, playlists, onToggleFavorite, onShareTrack, onRemoveOffline, onDownloadOffline, onAddToPlaylist, onEditTrack, onDeleteTrack }: TrackActionsMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPlaylistMenuOpen, setIsPlaylistMenuOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  return (
    <>
        <td className="py-3 px-4 text-center relative">
                      <div className="flex items-center justify-center gap-1">
                        {!isOfflineMode && <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(track.id);
                          }}
                          className={`p-1.5 rounded hover:bg-[#27272a] transition-colors ${
                            track.favorite ? 'text-[#f27d26]' : 'text-[#52525b] hover:text-[#a1a1aa]'
                          }`}
                          title={track.favorite ? 'Favorited' : 'Favorite'}
                        >
                          <Heart className={`w-3.5 h-3.5 ${track.favorite ? 'fill-current' : ''}`} />
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onShareTrack(track);
                          }}
                          className="p-1.5 rounded hover:bg-[#27272a] text-[#52525b] hover:text-[#f27d26] transition-colors"
                          title="Share track"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        </>}

                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsMenuOpen(!isMenuOpen);
                            }}
                            className="p-1.5 rounded hover:bg-[#27272a] text-[#52525b] hover:text-white transition-colors"
                            title="More options"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {/* Context dropdown menu */}
                          {isMenuOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 top-8 w-48 bg-[#18181b] border border-[#27272a] rounded-lg shadow-2xl py-1 z-50 text-xs text-[#a1a1aa]"
                            >
                              {isOfflineMode ? (
                                <button
                                  onClick={() => {
                                    onRemoveOffline?.(track);
                                    setIsMenuOpen(false);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-[#27272a] hover:text-red-400 flex items-center gap-2"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Remove offline copy</span>
                                </button>
                              ) : <>
                              <button
                                onClick={() => {
                                  if (isSavedOffline) onRemoveOffline?.(track);
                                  else onDownloadOffline?.(track);
                                  setIsMenuOpen(false);
                                }}
                                disabled={downloadProgress !== undefined}
                                className="w-full px-3 py-2 text-left hover:bg-[#27272a] hover:text-white flex items-center gap-2 disabled:opacity-60"
                              >
                                <Download className="w-3.5 h-3.5 text-[#f27d26]" />
                                <span>{downloadProgress !== undefined
                                  ? `Downloading ${downloadProgress}%`
                                  : isSavedOffline ? 'Remove offline copy' : 'Save offline'}</span>
                              </button>

                              <button
                                onClick={() => {
                                  setIsPlaylistMenuOpen(!isPlaylistMenuOpen);
                                }}
                                className="w-full px-3 py-2 text-left hover:bg-[#27272a] hover:text-white flex items-center gap-2"
                              >
                                <ListPlus className="w-3.5 h-3.5 text-[#f27d26]" />
                                <span>Add to Playlist</span>
                              </button>

                              {/* Nested playlist select */}
                              {isPlaylistMenuOpen && (
                                <div className="bg-[#09090b] border-y border-[#27272a] py-1 max-h-32 overflow-y-auto">
                                  {playlists.map((pl) => (
                                    <button
                                      key={pl.id}
                                      onClick={() => {
                                        onAddToPlaylist(pl.id, track.id);
                                        setIsMenuOpen(false);
                                        setIsPlaylistMenuOpen(false);
                                      }}
                                      className="w-full px-4 py-1.5 text-left text-[11px] text-[#a1a1aa] hover:text-[#f27d26] truncate"
                                    >
                                      + {pl.name}
                                    </button>
                                  ))}
                                  {playlists.length === 0 && (
                                    <span className="block px-4 py-1 text-[11px] text-[#52525b] italic">
                                      No playlists created
                                    </span>
                                  )}
                                </div>
                              )}

                              <button
                                onClick={() => {
                                  onEditTrack(track);
                                  setIsMenuOpen(false);
                                }}
                                className="w-full px-3 py-2 text-left hover:bg-[#27272a] hover:text-white flex items-center gap-2"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit ID3 Tags</span>
                              </button>

                              <a
                                href={`/api/v1/tracks/stream/${track.id}`}
                                download={`${track.artist} - ${track.title}.${track.format}`}
                                onClick={() => setIsMenuOpen(false)}
                                className="w-full px-3 py-2 text-left hover:bg-[#27272a] hover:text-white flex items-center gap-2"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download File</span>
                              </a>

                              <div className="my-1 border-t border-[#27272a]" />

                              <button
                                onClick={() => {
                                  setIsDeleteConfirmOpen(true);
                                }}
                                className="w-full px-3 py-2 text-left text-red-400 hover:bg-red-500/10 flex items-center gap-2"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete Track</span>
                              </button>
                              </>}
                            </div>
                          )}
                        </div>
                      </div>
      <Confirm open={isDeleteConfirmOpen} title="Delete track?" message={`Delete “${track.title}” from your cloud library?`} confirmLabel="Delete track" onCancel={() => setIsDeleteConfirmOpen(false)} onConfirm={() => { onDeleteTrack(track.id); setIsDeleteConfirmOpen(false); setIsMenuOpen(false); }} />
                    </td>
    </>
  );
}
