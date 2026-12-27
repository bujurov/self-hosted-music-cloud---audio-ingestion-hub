import React, { useState } from 'react';
import {
  Play,
  Pause,
  MoreVertical,
  Share2,
  ListPlus,
  Trash2,
  Edit3,
  Download,
  Heart,
  Search,
  SlidersHorizontal,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { Track, Playlist } from '../../types';

interface TrackListTableProps {
  tracks: Track[];
  currentTrack: Track | null;
  isPlaying: boolean;
  onPlayTrack: (track: Track) => void;
  onTogglePlayPause: () => void;
  onShareTrack: (track: Track) => void;
  onEditTrack: (track: Track) => void;
  onDeleteTrack: (trackId: string) => void;
  playlists: Playlist[];
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onToggleFavorite: (trackId: string) => void;
  currentUser?: any;
  offlineTrackIds?: Set<string>;
  downloadProgress?: Record<string, number>;
  onDownloadOffline?: (track: Track) => void;
  onRemoveOffline?: (track: Track) => void;
  isOfflineMode?: boolean;
  offlineCoverUrls?: Record<string, string>;
  title?: string;
}

export const TrackListTable: React.FC<TrackListTableProps> = ({
  tracks,
  currentTrack,
  isPlaying,
  onPlayTrack,
  onTogglePlayPause,
  onShareTrack,
  onEditTrack,
  onDeleteTrack,
  playlists,
  onAddToPlaylist,
  onToggleFavorite,
  currentUser,
  offlineTrackIds = new Set(),
  downloadProgress = {},
  onDownloadOffline,
  onRemoveOffline,
  isOfflineMode = false,
  offlineCoverUrls = {},
  title = 'Private Collection',
}: TrackListTableProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFormat, setSelectedFormat] = useState<string>('all');
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [onlyMine, setOnlyMine] = useState<boolean>(false);
  const [activeMenuTrackId, setActiveMenuTrackId] = useState<string | null>(null);
  const [activePlaylistMenuTrackId, setActivePlaylistMenuTrackId] = useState<string | null>(null);

  const formatDuration = (secs: number) => {
    if (!secs || isNaN(secs)) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const filteredTracks = tracks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.artist.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.album.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesFormat = selectedFormat === 'all' || t.format === selectedFormat;
    const matchesSource = selectedSource === 'all' || t.source === selectedSource;
    const matchesOnlyMine = !onlyMine || (currentUser && t.uploaderId === currentUser.id);

    return matchesSearch && matchesFormat && matchesSource && matchesOnlyMine;
  });

  // Calculate format counts for header badges
  const flacCount = tracks.filter((t) => t.format === 'flac' || t.format === 'wav').length;
  const mp3Count = tracks.filter((t) => t.format === 'mp3' || t.format === 'm4a').length;

  const getSourceBadge = (source: Track['source']) => {
    switch (source) {
      case 'extension_yandex':
        return (
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#eab308] border border-[#eab308]/30 px-1.5 py-0.5 rounded bg-[#eab308]/10">
            Yandex
          </span>
        );
      case 'extension_vk':
        return (
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8] border border-[#38bdf8]/30 px-1.5 py-0.5 rounded bg-[#38bdf8]/10">
            VKontakte
          </span>
        );
      case 'extension_spotify':
        return (
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#22c55e] border border-[#22c55e]/30 px-1.5 py-0.5 rounded bg-[#22c55e]/10">
            Spotify
          </span>
        );
      case 'manual_upload':
        return (
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#a1a1aa] border border-[#27272a] px-1.5 py-0.5 rounded bg-[#18181b]">
            Upload
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#f27d26] border border-[#f27d26]/30 px-1.5 py-0.5 rounded bg-[#f27d26]/10">
            Cloud
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Title & Format metrics header matching design */}
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#fafafa]">{title}</h1>
          <p className="text-xs text-[#a1a1aa] mt-0.5">
            {isOfflineMode
              ? `Сохранённые на этом устройстве треки · ${tracks.length} доступно офлайн`
              : 'Lossless audio catalog with instant HTTP Range seeking'}
          </p>
        </div>
        <div className="flex gap-2">
          <span className="px-2 py-1 rounded bg-[#27272a] text-[10px] font-bold uppercase text-[#a1a1aa] font-mono">
            Lossless: {flacCount}
          </span>
          <span className="px-2 py-1 rounded bg-[#27272a] text-[10px] font-bold uppercase text-[#a1a1aa] font-mono">
            Compressed: {mp3Count}
          </span>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-[#18181b] p-3 rounded-xl border border-[#27272a]">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#52525b] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="track-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, artist, or album..."
            className="w-full bg-[#09090b] border border-[#27272a] rounded-full pl-9 pr-4 py-2 text-sm text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#f27d26] transition-colors"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span className="text-[#52525b] font-medium flex items-center gap-1 text-[11px] uppercase tracking-wider">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Codec:
          </span>
          {['all', 'mp3', 'wav', 'flac', 'm4a'].map((fmt) => (
            <button
              key={fmt}
              onClick={() => setSelectedFormat(fmt)}
              className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-colors ${
                selectedFormat === fmt
                  ? 'bg-[#f27d26] text-white'
                  : 'bg-[#27272a] text-[#a1a1aa] hover:text-white'
              }`}
            >
              {fmt}
            </button>
          ))}

          <span className="text-[#52525b] font-medium ml-2 text-[11px] uppercase tracking-wider">
            Origin:
          </span>
          {['all', 'extension_yandex', 'extension_vk', 'extension_spotify', 'manual_upload'].map((src) => (
            <button
              key={src}
              onClick={() => setSelectedSource(src)}
              className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-colors ${
                selectedSource === src
                  ? 'bg-[#f27d26] text-white'
                  : 'bg-[#27272a] text-[#a1a1aa] hover:text-white'
              }`}
            >
              {src === 'all'
                ? 'All'
                : src.replace('extension_', '').replace('manual_', '')}
            </button>
          ))}

          {currentUser && (
            <button
              onClick={() => setOnlyMine(!onlyMine)}
              className={`ml-auto px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 ${
                onlyMine
                  ? 'bg-[#f27d26] text-white shadow-sm'
                  : 'bg-[#27272a] text-[#a1a1aa] hover:text-white'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${onlyMine ? 'bg-white' : 'bg-[#52525b]'}`} />
              <span>Только мои треки</span>
            </button>
          )}
        </div>
      </div>

      {/* Tracks Table */}
      <div className="bg-[#09090b] border border-[#1e1e2e] rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#52525b] border-b border-[#1e1e2e] bg-[#09090b]">
                <th className="pb-3 pt-3 px-4 font-medium w-12 text-center">#</th>
                <th className="pb-3 pt-3 px-4 font-medium">Title</th>
                <th className="pb-3 pt-3 px-4 font-medium">Artist</th>
                <th className="pb-3 pt-3 px-4 font-medium hidden md:table-cell">Album</th>
                <th className="pb-3 pt-3 px-4 font-medium hidden lg:table-cell">Source</th>
                <th className="pb-3 pt-3 px-4 font-medium hidden sm:table-cell">Загрузил</th>
                <th className="pb-3 pt-3 px-4 font-medium text-right hidden sm:table-cell">Bitrate</th>
                <th className="pb-3 pt-3 px-4 font-medium text-right w-24">
                  <Clock className="w-3.5 h-3.5 inline mr-1" />
                  Duration
                </th>
                <th className="pb-3 pt-3 px-4 font-medium text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm text-[#a1a1aa]">
              {filteredTracks.map((track, index) => {
                const isCurrent = currentTrack?.id === track.id;
                const isCurrentPlaying = isCurrent && isPlaying;

                return (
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
                            (isOfflineMode ? offlineCoverUrls[track.id] : track.coverUrl) ||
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
                      {getSourceBadge(track.source)}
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

                    {/* Actions Menu */}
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
                              setActiveMenuTrackId(
                                activeMenuTrackId === track.id ? null : track.id
                              );
                            }}
                            className="p-1.5 rounded hover:bg-[#27272a] text-[#52525b] hover:text-white transition-colors"
                            title="More options"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {/* Context dropdown menu */}
                          {activeMenuTrackId === track.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 top-8 w-48 bg-[#18181b] border border-[#27272a] rounded-lg shadow-2xl py-1 z-50 text-xs text-[#a1a1aa]"
                            >
                              {isOfflineMode ? (
                                <button
                                  onClick={() => {
                                    onRemoveOffline?.(track);
                                    setActiveMenuTrackId(null);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-[#27272a] hover:text-red-400 flex items-center gap-2"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Удалить офлайн-копию</span>
                                </button>
                              ) : <>
                              <button
                                onClick={() => {
                                  if (offlineTrackIds.has(track.id)) onRemoveOffline?.(track);
                                  else onDownloadOffline?.(track);
                                  setActiveMenuTrackId(null);
                                }}
                                disabled={downloadProgress[track.id] !== undefined}
                                className="w-full px-3 py-2 text-left hover:bg-[#27272a] hover:text-white flex items-center gap-2 disabled:opacity-60"
                              >
                                <Download className="w-3.5 h-3.5 text-[#f27d26]" />
                                <span>{downloadProgress[track.id] !== undefined
                                  ? `Скачивание ${downloadProgress[track.id]}%`
                                  : offlineTrackIds.has(track.id) ? 'Удалить офлайн-копию' : 'Скачать офлайн'}</span>
                              </button>

                              <button
                                onClick={() => {
                                  setActivePlaylistMenuTrackId(
                                    activePlaylistMenuTrackId === track.id ? null : track.id
                                  );
                                }}
                                className="w-full px-3 py-2 text-left hover:bg-[#27272a] hover:text-white flex items-center gap-2"
                              >
                                <ListPlus className="w-3.5 h-3.5 text-[#f27d26]" />
                                <span>Add to Playlist</span>
                              </button>

                              {/* Nested playlist select */}
                              {activePlaylistMenuTrackId === track.id && (
                                <div className="bg-[#09090b] border-y border-[#27272a] py-1 max-h-32 overflow-y-auto">
                                  {playlists.map((pl) => (
                                    <button
                                      key={pl.id}
                                      onClick={() => {
                                        onAddToPlaylist(pl.id, track.id);
                                        setActiveMenuTrackId(null);
                                        setActivePlaylistMenuTrackId(null);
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
                                  setActiveMenuTrackId(null);
                                }}
                                className="w-full px-3 py-2 text-left hover:bg-[#27272a] hover:text-white flex items-center gap-2"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit ID3 Tags</span>
                              </button>

                              <a
                                href={`/api/v1/tracks/stream/${track.id}`}
                                download={`${track.artist} - ${track.title}.${track.format}`}
                                onClick={() => setActiveMenuTrackId(null)}
                                className="w-full px-3 py-2 text-left hover:bg-[#27272a] hover:text-white flex items-center gap-2"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download File</span>
                              </a>

                              <div className="my-1 border-t border-[#27272a]" />

                              <button
                                onClick={() => {
                                  if (confirm(`Delete "${track.title}" from your cloud library?`)) {
                                    onDeleteTrack(track.id);
                                    setActiveMenuTrackId(null);
                                  }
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
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredTracks.length === 0 && (
            <div className="text-center py-16 text-[#52525b] space-y-2">
              <p className="text-sm">
                {isOfflineMode ? 'Нет сохранённых офлайн-треков' : 'No tracks found matching your filter'}
              </p>
              <p className="text-xs text-[#71717a]">
                {isOfflineMode
                  ? 'Офлайн-копии можно сохранять из музыкального каталога при подключении к серверу.'
                  : 'Try adjusting the search query or upload audio files via the left sidebar.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
