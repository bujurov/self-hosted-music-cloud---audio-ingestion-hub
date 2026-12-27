import React, { useEffect, useState } from 'react';
import { Play, Disc, Clock, ArrowLeft } from 'lucide-react';
import { Track } from '../../types';

interface AlbumsViewProps {
  tracks: Track[];
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  currentTrack: Track | null;
  isPlaying: boolean;
  offlineCoverUrls?: Record<string, string>;
  isOfflineMode?: boolean;
}

interface AlbumGroup {
  name: string;
  artist: string;
  coverUrl: string;
  year?: number;
  tracks: Track[];
  totalDuration: number;
}

export const AlbumsView: React.FC<AlbumsViewProps> = ({
  tracks,
  onPlayTrack,
  currentTrack,
  isPlaying,
  offlineCoverUrls = {},
  isOfflineMode = false,
}) => {
  const [selectedAlbum, setSelectedAlbum] = useState<AlbumGroup | null>(null);

  useEffect(() => setSelectedAlbum(null), [isOfflineMode]);

  // Group tracks by album
  const albumMap: Record<string, AlbumGroup> = {};

  tracks.forEach((track) => {
    const albumKey = track.album || 'Unknown Album';
    if (!albumMap[albumKey]) {
      albumMap[albumKey] = {
        name: albumKey,
        artist: track.artist,
        coverUrl: isOfflineMode
          ? offlineCoverUrls[track.id] || '/icons/AuraCloud.svg'
          : track.coverUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80',
        year: track.year,
        tracks: [],
        totalDuration: 0,
      };
    }
    albumMap[albumKey].tracks.push(track);
    albumMap[albumKey].totalDuration += track.duration || 0;
  });

  const albums = Object.values(albumMap);

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (selectedAlbum) {
    return (
      <div className="space-y-6">
        <button
          onClick={() => setSelectedAlbum(null)}
          className="flex items-center gap-2 text-xs font-semibold text-[#a1a1aa] hover:text-[#f27d26] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to all albums
        </button>

        {/* Album Hero Header */}
        <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6 bg-[#18181b] p-6 rounded-xl border border-[#27272a]">
          <div className="w-44 h-44 rounded-lg overflow-hidden bg-[#09090b] border border-[#27272a] shadow-2xl flex-shrink-0">
            <img
              src={selectedAlbum.coverUrl}
              alt={selectedAlbum.name}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="space-y-2 text-center sm:text-left">
            <span className="text-[10px] uppercase tracking-widest font-bold text-[#f27d26]">
              Album
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#fafafa] tracking-tight">
              {selectedAlbum.name}
            </h2>
            <p className="text-sm text-[#a1a1aa] font-medium">{selectedAlbum.artist}</p>
            <div className="flex items-center justify-center sm:justify-start gap-3 text-xs text-[#52525b] font-mono">
              {selectedAlbum.year && <span>{selectedAlbum.year}</span>}
              <span>•</span>
              <span>{selectedAlbum.tracks.length} tracks</span>
              <span>•</span>
              <span>{formatDuration(selectedAlbum.totalDuration)}</span>
            </div>
            <div className="pt-2">
              <button
                onClick={() => onPlayTrack(selectedAlbum.tracks[0], selectedAlbum.tracks)}
                className="px-5 py-2 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-xs flex items-center gap-2 transition-colors shadow-sm"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Album
              </button>
            </div>
          </div>
        </div>

        {/* Album Tracks List */}
        <div className="bg-[#09090b] border border-[#1e1e2e] rounded-xl overflow-hidden shadow-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#52525b] border-b border-[#1e1e2e]">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4 hidden sm:table-cell">Quality</th>
                <th className="py-3 px-4 text-right w-24">
                  <Clock className="w-3.5 h-3.5 inline mr-1" />
                  Time
                </th>
              </tr>
            </thead>
            <tbody className="text-sm text-[#a1a1aa]">
              {selectedAlbum.tracks.map((track, i) => {
                const isCurrent = currentTrack?.id === track.id;
                const isCurrentPlaying = isCurrent && isPlaying;
                return (
                  <tr
                    key={track.id}
                    onClick={() => onPlayTrack(track, selectedAlbum.tracks)}
                    className={`group hover:bg-[#18181b] border-b border-[#1e1e2e]/50 cursor-pointer transition-colors ${
                      isCurrent ? 'bg-[#18181b]/70' : ''
                    }`}
                  >
                    <td className="py-3 px-4 text-center font-mono text-xs text-[#52525b]">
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
                    <td className="py-3 px-4">
                      <span
                        className={`font-medium ${
                          isCurrent ? 'text-[#f27d26] font-semibold' : 'text-[#fafafa]'
                        }`}
                      >
                        {track.title}
                      </span>
                    </td>
                    <td className="py-3 px-4 hidden sm:table-cell">
                      <span className="text-[10px] font-mono uppercase font-bold text-[#f27d26] border border-[#f27d26]/30 px-1 rounded">
                        {track.format}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-[#a1a1aa]">
                      {formatDuration(track.duration)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#fafafa]">Albums</h1>
          <p className="text-xs text-[#a1a1aa] mt-0.5">
            Organized discography with preserved artwork and metadata
          </p>
        </div>
        <span className="px-2 py-1 rounded bg-[#27272a] text-[10px] font-bold uppercase text-[#a1a1aa] font-mono">
          {albums.length} Albums
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {albums.map((album) => (
          <div
            key={album.name}
            onClick={() => setSelectedAlbum(album)}
            className="group bg-[#18181b] border border-[#27272a] rounded-xl p-3 hover:border-[#f27d26]/50 transition-all cursor-pointer shadow-md"
          >
            <div className="relative aspect-square rounded-lg overflow-hidden bg-[#09090b] mb-3 border border-[#27272a]">
              <img
                src={album.coverUrl}
                alt={album.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                referrerPolicy="no-referrer"
              />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayTrack(album.tracks[0], album.tracks);
                }}
                className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-white hover:bg-zinc-200 text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-xl hover:scale-110 active:scale-95"
                title="Play album"
              >
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </button>
            </div>
            <h3 className="font-bold text-sm text-[#fafafa] truncate group-hover:text-[#f27d26] transition-colors">
              {album.name}
            </h3>
            <p className="text-xs text-[#a1a1aa] truncate mt-0.5">{album.artist}</p>
            <div className="flex items-center justify-between text-[10px] text-[#52525b] mt-2 font-mono">
              <span>{album.year || 'Album'}</span>
              <span>{album.tracks.length} tracks</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
