import React, { useState } from 'react';
import { Mic2, Play, Music2, ArrowLeft } from 'lucide-react';
import { Track } from '../../types';

interface ArtistsViewProps {
  tracks: Track[];
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  currentTrack: Track | null;
  isPlaying: boolean;
}

interface ArtistGroup {
  name: string;
  tracks: Track[];
  albums: string[];
  coverUrl: string;
}

export const ArtistsView: React.FC<ArtistsViewProps> = ({
  tracks,
  onPlayTrack,
  currentTrack,
  isPlaying,
}) => {
  const [selectedArtist, setSelectedArtist] = useState<ArtistGroup | null>(null);

  const artistMap: Record<string, ArtistGroup> = {};

  tracks.forEach((track) => {
    const artistKey = track.artist || 'Unknown Artist';
    if (!artistMap[artistKey]) {
      artistMap[artistKey] = {
        name: artistKey,
        tracks: [],
        albums: [],
        coverUrl:
          track.coverUrl ||
          'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80',
      };
    }
    artistMap[artistKey].tracks.push(track);
    if (track.album && !artistMap[artistKey].albums.includes(track.album)) {
      artistMap[artistKey].albums.push(track.album);
    }
  });

  const artists = Object.values(artistMap);

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (selectedArtist) {
    return (
      <div className="space-y-6">
        <button
          onClick={() => setSelectedArtist(null)}
          className="flex items-center gap-2 text-xs font-semibold text-[#a1a1aa] hover:text-[#f27d26] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to all artists
        </button>

        <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6 bg-[#18181b] p-6 rounded-xl border border-[#27272a]">
          <div className="w-36 h-36 rounded-full overflow-hidden bg-[#09090b] border border-[#27272a] shadow-2xl flex-shrink-0">
            <img
              src={selectedArtist.coverUrl}
              alt={selectedArtist.name}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="space-y-2 text-center sm:text-left">
            <span className="text-[10px] uppercase tracking-widest font-bold text-[#f27d26]">
              Artist Discography
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#fafafa] tracking-tight">
              {selectedArtist.name}
            </h2>
            <div className="flex items-center justify-center sm:justify-start gap-3 text-xs text-[#52525b] font-mono">
              <span>{selectedArtist.tracks.length} tracks</span>
              <span>•</span>
              <span>{selectedArtist.albums.length} releases</span>
            </div>
            <div className="pt-2">
              <button
                onClick={() => onPlayTrack(selectedArtist.tracks[0], selectedArtist.tracks)}
                className="px-5 py-2 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-xs flex items-center gap-2 transition-colors shadow-sm"
              >
                <Play className="w-4 h-4 fill-current" />
                Play All
              </button>
            </div>
          </div>
        </div>

        <div className="bg-[#09090b] border border-[#1e1e2e] rounded-xl overflow-hidden shadow-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#52525b] border-b border-[#1e1e2e]">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4 hidden md:table-cell">Album</th>
                <th className="py-3 px-4 text-right w-24">Time</th>
              </tr>
            </thead>
            <tbody className="text-sm text-[#a1a1aa]">
              {selectedArtist.tracks.map((track, i) => {
                const isCurrent = currentTrack?.id === track.id;
                const isCurrentPlaying = isCurrent && isPlaying;
                return (
                  <tr
                    key={track.id}
                    onClick={() => onPlayTrack(track, selectedArtist.tracks)}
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
                    <td className="py-3 px-4 hidden md:table-cell text-xs text-[#a1a1aa] italic">
                      {track.album || '—'}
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
          <h1 className="text-3xl font-bold tracking-tight text-[#fafafa]">Artists</h1>
          <p className="text-xs text-[#a1a1aa] mt-0.5">
            Artists cataloged in your private music cloud
          </p>
        </div>
        <span className="px-2 py-1 rounded bg-[#27272a] text-[10px] font-bold uppercase text-[#a1a1aa] font-mono">
          {artists.length} Artists
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {artists.map((artist) => (
          <div
            key={artist.name}
            onClick={() => setSelectedArtist(artist)}
            className="group bg-[#18181b] border border-[#27272a] rounded-xl p-4 flex flex-col items-center text-center hover:border-[#f27d26]/50 transition-all cursor-pointer shadow-md"
          >
            <div className="relative w-28 h-28 rounded-full overflow-hidden bg-[#09090b] mb-3 border border-[#27272a]">
              <img
                src={artist.coverUrl}
                alt={artist.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                referrerPolicy="no-referrer"
              />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayTrack(artist.tracks[0], artist.tracks);
                }}
                className="absolute inset-0 m-auto w-10 h-10 rounded-full bg-white hover:bg-zinc-200 text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-xl"
                title="Play artist tracks"
              >
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </button>
            </div>
            <h3 className="font-bold text-sm text-[#fafafa] truncate w-full group-hover:text-[#f27d26] transition-colors">
              {artist.name}
            </h3>
            <p className="text-[11px] text-[#52525b] mt-0.5 font-mono">
              {artist.tracks.length} {artist.tracks.length === 1 ? 'track' : 'tracks'}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
