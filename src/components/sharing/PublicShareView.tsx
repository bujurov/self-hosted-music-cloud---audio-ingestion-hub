import { AuraAnimation } from '../common/AuraAnimation';
import React, { useEffect, useState, useRef } from 'react';
import {
  Play,
  Pause,
  Download,
  Clock,
  ArrowRight,
  ShieldCheck,
  ListMusic,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Track, Playlist, ShareLink } from '../../types';

interface PublicShareViewProps {
  shareToken: string;
  onEnterHub: () => void;
}

interface AnimatedRangeProps {
  value: number;
  max: number;
  label: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

function AnimatedRange({ value, max, label, onChange }: AnimatedRangeProps) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="group relative flex h-5 w-full items-center cursor-pointer" aria-label={label}>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#27272a]">
        <div className="h-full rounded-full bg-[#f27d26] transition-[width] duration-150" style={{ width: `${percent}%` }} />
      </div>
      <span
        className="absolute h-3 w-3 rounded-full bg-white opacity-0 shadow-[0_0_12px_rgba(242,125,38,0.8)] transition-all duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
        style={{ left: `${percent}%`, transform: 'translate(-50%, 0)' }}
      />
      <input
        type="range"
        min="0"
        max={max}
        step={max === 1 ? '0.01' : '0.1'}
        value={value}
        onChange={onChange}
        aria-label={label}
        className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
      />
    </div>
  );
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
  const lastVolumeRef = useRef(0.8);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [auraPhrases, setAuraPhrases] = useState<Array<{ id: number; text: string }>>([]);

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
      : `/api/v1/share/stream/${data.share.token}?trackId=${encodeURIComponent(activeTrack?.id || '')}`
    : '';

  useEffect(() => {
    if (audioRef.current && streamUrl) {
      audioRef.current.src = streamUrl;
      if (isPlaying) {
        audioRef.current.play().catch(() => {});
      }
    }
  }, [streamUrl]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    if (!isPlaying) return;
    const phrases = ['+aura', '+1 aura', 'Aura boost', 'Vibe +aura'];
    const interval = window.setInterval(() => {
      const id = Date.now();
      const text = phrases[Math.floor(Math.random() * phrases.length)];
      setAuraPhrases((current) => [...current, { id, text }]);
      window.setTimeout(() => setAuraPhrases((current) => current.filter((phrase) => phrase.id !== id)), 2400);
    }, 16000);
    return () => window.clearInterval(interval);
  }, [isPlaying]);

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

  const handleVolumeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextVolume = Number(event.target.value);
    setVolume(nextVolume);
    if (nextVolume > 0) lastVolumeRef.current = nextVolume;
  };

  const toggleMute = () => {
    if (volume > 0) {
      lastVolumeRef.current = volume;
      setVolume(0);
      return;
    }
    setVolume(lastVolumeRef.current || 0.8);
  };

  const handleTrackEnded = () => {
    const trackCount = data?.tracks?.length || 0;
    if (data?.share.type === 'playlist' && currentTrackIndex + 1 < trackCount) {
      setCurrentTrackIndex((index) => index + 1);
      setCurrentTime(0);
      setDuration(0);
      return;
    }
    setIsPlaying(false);
  };

  const playPlaylistTrack = (index: number) => {
    setCurrentTrackIndex(index);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(true);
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
          <AuraAnimation className="size-12" />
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
        onEnded={handleTrackEnded}
      />

      <div className="w-full max-w-lg bg-gradient-to-b from-[#1c1c21] via-[#18181b] to-[#121214] border border-white/[0.08] rounded-2xl p-6 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.55)] space-y-7 relative overflow-hidden">
        <div className="absolute -top-28 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-[#f27d26]/[0.08] blur-3xl pointer-events-none" />
        {auraPhrases.map((phrase) => (
          <span key={phrase.id} className="aura-flyout absolute left-1/2 top-24 z-10 pointer-events-none text-sm font-black tracking-wide text-[#ff9b4e] drop-shadow-[0_0_12px_rgba(242,125,38,0.8)]">
            {phrase.text}
          </span>
        ))}
        {/* Header Branding */}
        <div className="relative flex items-center justify-between border-b border-white/[0.07] pb-5">
          <div className="flex items-center gap-2.5">
            <AuraAnimation className="size-12" />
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
          <div className="w-60 h-60 rounded-xl overflow-hidden shadow-[0_18px_44px_rgba(0,0,0,0.5)] bg-[#09090b] border border-white/[0.09] relative group">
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
        <div className="relative rounded-xl border border-white/[0.06] bg-black/20 px-5 py-4 space-y-3">
          <div className="flex items-center justify-center pt-1">
            <button
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-14 h-14 rounded-full bg-gradient-to-br from-[#ff9849] to-[#e86b17] hover:brightness-110 text-white flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-[0_8px_28px_rgba(242,125,38,0.28)] ring-4 ring-[#f27d26]/[0.08]"
            >
              {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
            </button>
          </div>

          <div className="flex items-center justify-center gap-3 px-2 sm:px-8">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={volume === 0 ? 'Unmute' : 'Mute'}
              title={volume === 0 ? 'Unmute' : 'Mute'}
              className="shrink-0 text-[#71717a] hover:text-[#f27d26] transition-colors"
            >
              {volume === 0
                ? <VolumeX className="w-4 h-4 text-[#f27d26]" />
                : <Volume2 className="w-4 h-4" />}
            </button>
            <div className="w-full max-w-48">
              <AnimatedRange value={volume} max={1} label="Volume" onChange={handleVolumeChange} />
            </div>
            <span className="w-8 text-right text-[10px] font-mono tabular-nums text-[#71717a]">{Math.round(volume * 100)}%</span>
          </div>

          <div className="space-y-0.5 pt-1">
            <AnimatedRange value={currentTime} max={duration || 100} label="Track position" onChange={handleSeek} />
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#71717a]">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>
        </div>

        {data.playlist && data.tracks && data.tracks.length > 0 && (
          <section className="border-t border-[#27272a] pt-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#a1a1aa]">
              <ListMusic className="w-4 h-4 text-[#f27d26]" />
              <span className="truncate">{data.playlist.name}</span>
              <span className="ml-auto text-[10px] text-[#52525b]">{data.tracks.length} tracks</span>
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
              {data.tracks.map((track, index) => (
                <button key={track.id} onClick={() => playPlaylistTrack(index)} className={`w-full flex items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors ${index === currentTrackIndex ? 'bg-[#f27d26]/10 text-[#f27d26]' : 'text-[#a1a1aa] hover:bg-[#27272a] hover:text-white'}`}>
                  <span className="w-5 text-right text-[10px] text-[#52525b]">{index === currentTrackIndex && isPlaying ? <span aria-label="Playing">▶</span> : index + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-xs font-medium">{track.title}</span>
                  <span className="max-w-28 truncate text-[10px] text-[#71717a]">{track.artist}</span>
                </button>
              ))}
            </div>
          </section>
        )}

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
