import React, { useState } from 'react';
import { TrackRow } from './TrackRow';
import { TrackFilters } from './TrackFilters';
import { Clock } from 'lucide-react';
import { Track, Playlist, User } from '../../types';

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
  currentUser?: Pick<User, 'id'>;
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

      <TrackFilters searchQuery={searchQuery} selectedFormat={selectedFormat} selectedSource={selectedSource}
        onlyMine={onlyMine} currentUser={currentUser} onSearchChange={setSearchQuery}
        onFormatChange={setSelectedFormat} onSourceChange={setSelectedSource} onOnlyMineChange={setOnlyMine} />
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
              {filteredTracks.map((track, index) => (
                <TrackRow key={track.id} track={track} index={index} isCurrent={currentTrack?.id === track.id}
                  isPlaying={isPlaying} isOfflineMode={isOfflineMode} offlineCoverUrl={offlineCoverUrls[track.id]}
                  isSavedOffline={offlineTrackIds.has(track.id)} downloadProgress={downloadProgress[track.id]}
                  playlists={playlists} onPlayTrack={onPlayTrack} onTogglePlayPause={onTogglePlayPause}
                  onToggleFavorite={onToggleFavorite} onShareTrack={onShareTrack} onRemoveOffline={onRemoveOffline}
                  onDownloadOffline={onDownloadOffline} onAddToPlaylist={onAddToPlaylist} onEditTrack={onEditTrack}
                  onDeleteTrack={onDeleteTrack} />
              ))}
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
