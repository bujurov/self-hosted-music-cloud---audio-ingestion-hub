import React, { useEffect, useState, useRef } from 'react';
import {
  Play,
  Pause,
  Radio,
  Download,
  Clock,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { Track, Playlist, ShareLink } from '../../types';

interface PublicShareViewProps {
  shareToken: string;
  onEnterHub: () => void;
}

export const PublicShareView: React.FC<PublicShareViewProps> = ({ shareToken, onEnterHub }) => {
  const [data, setData] = useState<{
    share: ShareLink;
    track?: Track;
    playlist?: Playlist;
    tracks?: Track[];
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);

  useEffect(() => {
    fetchShareData();
  }, [shareToken]);

  const fetchShareData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/share/${shareToken}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Share link invalid or expired');
      }
      const json = await res.json();
      setData(json);
    } catch (e: any) {
      setError(e.message || 'Unable to load shared audio');
    } finally {
      setLoading(false);
    }
  };

  const activeTrack = data?.track || (data?.tracks ? data.tracks[currentTrackIndex] : null);

  const streamUrl = data?.share
    ? data.share.type === 'track'
      ? `/api/v1/share/stream/${data.share.token}`
      : `/api/v1/share/stream/${data.share.token}?trackId=${activeTrack?.id}`
    : '';

  useEffect(() => {
    if (audioRef.current && streamUrl) {
      audioRef.current.src = streamUrl;
      if (isPlaying) {
        audioRef.current.play().catch(() => {});
      }
    }
  }, [streamUrl]);

  const togglePlayPause = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-6 text-[#a1a1aa]">
        <div className="flex flex-col items-center gap-3">
          <Radio className="w-8 h-8 text-[#f27d26] animate-pulse" />
          <p className="text-sm font-medium">Loading shared media...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-6 text-center">
        <div className="max-w-md bg-[#18181b] border border-[#27272a] p-8 rounded-xl space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-red-500/10 text-red-400 flex items-center justify-center mx-auto">
            <Clock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#fafafa]">Link Expired or Invalid</h2>
          <p className="text-xs text-[#a1a1aa]">{error || 'This shared link has expired or no longer exists.'}</p>
          <button
            onClick={onEnterHub}
            className="px-5 py-2.5 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-xs inline-flex items-center gap-2 transition-colors"
          >
            <span>Open Main Music Cloud</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-[#fafafa] flex flex-col items-center justify-center p-4">
      <audio
        ref={audioRef}
        onTimeUpdate={() => {
          if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
        }}
        onLoadedMetadata={() => {
          if (audioRef.current) setDuration(audioRef.current.duration || activeTrack?.duration || 0);
        }}
        onEnded={() => setIsPlaying(false)}
      />

      <div className="w-full max-w-lg bg-[#18181b] border border-[#27272a] rounded-xl p-6 sm:p-8 shadow-2xl space-y-6 relative overflow-hidden">
        {/* Header Branding */}
        <div className="flex items-center justify-between border-b border-[#27272a] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#f27d26] text-white flex items-center justify-center shadow-sm">
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-[#fafafa] block">AuraCloud Music</span>
              <span className="text-[10px] text-[#f27d26] font-medium">Public Shared Stream</span>
            </div>
          </div>

          <button
            onClick={onEnterHub}
            className="text-xs text-[#a1a1aa] hover:text-white flex items-center gap-1 font-semibold transition-colors"
          >
            <span>Enter Hub</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Track Artwork & Details */}
        <div className="flex flex-col items-center text-center space-y-4">
          <div className="w-56 h-56 rounded-lg overflow-hidden shadow-2xl bg-[#09090b] border border-[#27272a] relative group">
            <img
              src={
                activeTrack?.coverUrl ||
                'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80'
              }
              alt={activeTrack?.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              referrerPolicy="no-referrer"
            />
          </div>

          <div className="space-y-1 w-full max-w-xs">
            <h1 className="text-xl font-bold text-[#fafafa] tracking-tight truncate">
              {activeTrack?.title || 'Unknown Title'}
            </h1>
            <p className="text-sm text-[#a1a1aa] truncate">{activeTrack?.artist || 'Unknown Artist'}</p>
            <p className="text-xs text-[#52525b] truncate">{activeTrack?.album || 'Private Cloud Track'}</p>
          </div>
        </div>

        {/* Scrubber & Controls */}
        <div className="space-y-3">
          <div className="space-y-1">
            <input
              type="range"
              min="0"
              max={duration || 100}
              step="0.1"
              value={currentTime}
              onChange={handleSeek}
              className="w-full h-1 appearance-none cursor-pointer bg-[#27272a] rounded-full"
            />
            <div className="flex items-center justify-between text-[11px] font-mono text-[#52525b]">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Central Play button */}
          <div className="flex items-center justify-center gap-4 pt-1">
            <button
              onClick={togglePlayPause}
              className="w-13 h-13 rounded-full bg-[#f27d26] hover:bg-[#d96c1d] text-white flex items-center justify-center transition-transform hover:scale-105 shadow-lg"
            >
              {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
            </button>
          </div>
        </div>

        {/* Footer actions (Download & Info) */}
        <div className="pt-2 border-t border-[#27272a] flex items-center justify-between text-xs text-[#a1a1aa]">
          <div className="flex items-center gap-1.5 text-[#52525b] font-mono text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#f27d26]" />
            <span>Range-Streaming (HTTP 206)</span>
          </div>

          {activeTrack && (
            <a
              href={streamUrl}
              download={`${activeTrack.artist} - ${activeTrack.title}.${activeTrack.format}`}
              className="flex items-center gap-1 text-[#a1a1aa] hover:text-white transition-colors text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
