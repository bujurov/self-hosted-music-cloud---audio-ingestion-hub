import React, { useEffect, useRef, useState } from 'react';
import { DotLottieReact, setWasmUrl } from '@lottiefiles/dotlottie-react';
import wasmUrl from '@lottiefiles/dotlottie-web/dotlottie-player.wasm?url';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Shuffle,
  Repeat,
  Repeat1,
  ListMusic,
  Share2,
  Radio,
} from 'lucide-react';
import { Track } from '../../types';

setWasmUrl(wasmUrl);

function AuraCloud({ isPlaying }: { isPlaying: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none size-14 shrink-0"
    >
      <DotLottieReact
        src={isPlaying ? '/AuraCloud.json' : '/AuraCloud-idle.json'}
        autoplay
        loop
      />
    </div>
  );
}

interface AudioPlayerProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  onPlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onTrackEnd: () => void;
  queue: Track[];
  onOpenQueue: () => void;
  onShare: (track: Track) => void;
  isShuffle: boolean;
  onToggleShuffle: () => void;
  repeatMode: 'off' | 'all' | 'one';
  onCycleRepeat: () => void;
  authToken?: string | null;
  localAudioUrl?: string | null;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  currentTrack,
  isPlaying,
  onPlayPause,
  onNext,
  onPrev,
  onTrackEnd,
  queue,
  onOpenQueue,
  onShare,
  isShuffle,
  onToggleShuffle,
  repeatMode,
  onCycleRepeat,
  authToken,
  localAudioUrl,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(0.85);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState<boolean>(false);
  const [showVisualizer, setShowVisualizer] = useState<boolean>(true);
  const [bufferedPercent, setBufferedPercent] = useState<number>(0);

  // AudioContext & Analyser references
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const animFrameIdRef = useRef<number | null>(null);

  // Initialize audio stream source
  useEffect(() => {
    if (!audioRef.current || !currentTrack) return;

    const audio = audioRef.current;
    const token = authToken || localStorage.getItem('auracloud_token') || '';
    audio.src = localAudioUrl || `/api/v1/tracks/stream/${currentTrack.id}${token ? `?auth_token=${encodeURIComponent(token)}` : ''}`;
    audio.playbackRate = playbackRate;
    audio.volume = isMuted ? 0 : volume;

    if (isPlaying) {
      audio.play().catch((e) => console.log('Audio autoplay prevented:', e));
    }

    // Increment play counter on server
    fetch(`/api/v1/tracks/${currentTrack.id}/play`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).catch(() => {});
  }, [currentTrack?.id, authToken, localAudioUrl]);

  useEffect(() => () => {
    if (localAudioUrl?.startsWith('blob:')) URL.revokeObjectURL(localAudioUrl);
  }, [localAudioUrl]);

  // Handle Play/Pause synchronization
  useEffect(() => {
    if (!audioRef.current || !currentTrack) return;
    if (isPlaying) {
      audioRef.current.play().catch((e) => console.log('Play err:', e));
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying]);

  // Web Audio Analyser setup for spectrum visualizer
  useEffect(() => {
    if (!audioRef.current) return;

    const setupAudioContext = () => {
      try {
        if (!audioCtxRef.current) {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioContextClass) {
            audioCtxRef.current = new AudioContextClass();
            analyserRef.current = audioCtxRef.current.createAnalyser();
            analyserRef.current.fftSize = 64;

            if (!sourceNodeRef.current) {
              sourceNodeRef.current = audioCtxRef.current.createMediaElementSource(audioRef.current!);
              sourceNodeRef.current.connect(analyserRef.current);
              analyserRef.current.connect(audioCtxRef.current.destination);
            }
          }
        }
        if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current.resume();
        }
      } catch (err) {
        // Media element source already connected or cross-origin restrictions
      }
    };

    if (isPlaying) {
      setupAudioContext();
    }
  }, [isPlaying]);

  // Visualizer render loop with Sophisticated Dark warm amber gradient
  useEffect(() => {
    let active = true;

    const draw = () => {
      if (!active) return;
      const canvas = canvasRef.current;
      const analyser = analyserRef.current;

      if (canvas && analyser && isPlaying && showVisualizer) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const bufferLength = analyser.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLength);
          analyser.getByteFrequencyData(dataArray);

          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const barWidth = (canvas.width / bufferLength) * 1.5;
          let x = 0;

          for (let i = 0; i < bufferLength; i++) {
            const barHeight = (dataArray[i] / 255) * canvas.height;
            const gradient = ctx.createLinearGradient(0, canvas.height, 0, 0);
            gradient.addColorStop(0, '#f27d26');
            gradient.addColorStop(1, '#ffaa40');

            ctx.fillStyle = gradient;
            ctx.fillRect(x, canvas.height - barHeight, barWidth - 1, barHeight);
            x += barWidth;
          }
        }
      } else if (canvas && (!isPlaying || !showVisualizer)) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      animFrameIdRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      active = false;
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
    };
  }, [isPlaying, showVisualizer]);

  // Track progress & buffer updates
  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    setCurrentTime(audioRef.current.currentTime);

    const audio = audioRef.current;
    if (audio.buffered.length > 0 && audio.duration) {
      const bufferedEnd = audio.buffered.end(audio.buffered.length - 1);
      setBufferedPercent((bufferedEnd / audio.duration) * 100);
    }
  };

  const handleLoadedMetadata = () => {
    if (!audioRef.current) return;
    setDuration(audioRef.current.duration || currentTrack?.duration || 0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    setIsMuted(val === 0);
    if (audioRef.current) {
      audioRef.current.volume = val;
    }
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    if (isMuted) {
      audioRef.current.volume = volume || 0.8;
      setIsMuted(false);
    } else {
      audioRef.current.volume = 0;
      setIsMuted(true);
    }
  };

  const setSpeed = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
    setShowSpeedMenu(false);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (!currentTrack) {
    return (
      <footer
        id="player-idle-bar"
        className="fixed bottom-0 left-0 right-0 h-24 bg-[#09090b] border-t border-[#1e1e2e] px-8 flex items-center justify-between text-[#a1a1aa] text-sm z-40"
      >
        <div className="flex items-center gap-4 min-w-0">
          <div className="size-14 shrink-0 bg-[#18181b] rounded-lg border border-[#27272a] flex items-center justify-center text-[#52525b]">
            <Radio className="w-5 h-5 animate-pulse text-[#f27d26]" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#fafafa]">No track active</p>
            <p className="text-xs text-[#52525b] line-clamp-2">Select any track or use the Browser Extension</p>
          </div>
          <AuraCloud isPlaying={false} />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] px-2.5 py-1 rounded bg-[#27272a] text-[#a1a1aa] font-mono uppercase font-bold">
            RFC 7233 Ready
          </span>
        </div>
      </footer>
    );
  }

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <footer
      id="persistent-audio-player"
      className="fixed bottom-0 left-0 right-0 h-24 bg-[#09090b] border-t border-[#1e1e2e] px-6 md:px-8 flex items-center justify-between z-40 select-none"
    >
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={() => {
          if (repeatMode === 'one' && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play();
          } else {
            onTrackEnd();
          }
        }}
      />

      {/* Track Info (Left - 1/3 width) */}
      <div className="flex items-center gap-4 w-1/3 min-w-0">
        <div className="relative w-14 h-14 rounded-md overflow-hidden flex-shrink-0 bg-[#18181b] border border-[#27272a] shadow-lg">
          <img
            src={
              currentTrack.coverUrl ||
              'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80'
            }
            alt={currentTrack.title}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          {isPlaying && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <span className="flex gap-0.5 items-end h-4">
                <span className="w-1 bg-[#f27d26] rounded-full animate-bounce [animation-delay:-0.3s] h-3" />
                <span className="w-1 bg-[#f27d26] rounded-full animate-bounce [animation-delay:-0.15s] h-4" />
                <span className="w-1 bg-[#f27d26] rounded-full animate-bounce h-2" />
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h4
              className="text-sm font-bold text-[#fafafa] truncate hover:text-[#f27d26] transition-colors cursor-pointer"
              title={currentTrack.title}
            >
              {currentTrack.title}
            </h4>
            <span className="text-[10px] text-[#f27d26] border border-[#f27d26]/30 px-1 rounded uppercase font-bold flex-shrink-0">
              {currentTrack.format}
            </span>
          </div>
          <p className="text-xs text-[#a1a1aa] truncate mt-0.5" title={currentTrack.artist}>
            {currentTrack.artist} {currentTrack.album ? `— ${currentTrack.album}` : ''}
          </p>
        </div>
        <AuraCloud isPlaying={isPlaying} />
      </div>

      {/* Center Controls & Scrubber Timeline (Flex-1 max-w-lg) */}
      <div className="flex flex-col items-center gap-2 flex-1 max-w-lg">
        {/* Playback action buttons */}
        <div className="flex items-center gap-6">
          <button
            id="player-shuffle-btn"
            onClick={onToggleShuffle}
            className={`transition-colors ${
              isShuffle ? 'text-[#f27d26]' : 'text-[#52525b] hover:text-white'
            }`}
            title={isShuffle ? 'Shuffle enabled' : 'Shuffle disabled'}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            id="player-prev-btn"
            onClick={onPrev}
            className="text-white hover:text-[#f27d26] transition-colors"
            title="Previous Track"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>

          {/* Central iconic play/pause button with white circular halo */}
          <button
            id="player-play-btn"
            onClick={onPlayPause}
            className="w-10 h-10 bg-white hover:bg-zinc-200 rounded-full flex items-center justify-center text-black shadow-[0_0_15px_rgba(255,255,255,0.2)] transition-transform hover:scale-105 active:scale-95"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          <button
            id="player-next-btn"
            onClick={onNext}
            className="text-white hover:text-[#f27d26] transition-colors"
            title="Next Track"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>

          <button
            id="player-repeat-btn"
            onClick={onCycleRepeat}
            className={`transition-colors ${
              repeatMode !== 'off' ? 'text-[#f27d26]' : 'text-[#52525b] hover:text-white'
            }`}
            title={`Repeat: ${repeatMode}`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="w-4 h-4" />
            ) : (
              <Repeat className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Timeline with accurate Sophisticated Dark styling */}
        <div className="w-full flex items-center gap-3">
          <span className="text-[10px] font-mono text-[#52525b] w-10 text-right">
            {formatTime(currentTime)}
          </span>

          <div className="flex-1 relative flex items-center group cursor-pointer">
            {/* Background track */}
            <div className="w-full h-1.5 bg-[#27272a] rounded-full overflow-hidden">
              {/* Buffered indicator */}
              <div
                className="h-full bg-[#3f3f46]/40 transition-all duration-300"
                style={{ width: `${bufferedPercent}%` }}
              />
            </div>

            {/* Orange progress bar */}
            <div
              className="absolute left-0 top-0 bottom-0 bg-[#f27d26] rounded-full pointer-events-none"
              style={{ width: `${progressPercent}%` }}
            />

            {/* Invisible native range slider for dragging */}
            <input
              id="player-scrubber"
              type="range"
              min="0"
              max={duration || 100}
              step="0.1"
              value={currentTime}
              onChange={handleSeek}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            />
          </div>

          <span className="text-[10px] font-mono text-[#52525b] w-10 text-left">
            {formatTime(duration)}
          </span>
        </div>
      </div>

      {/* Right Tools (1/3 width: Volume, Visualizer, Queue, Speed, Share) */}
      <div className="flex items-center justify-end gap-3 w-1/3">
        {/* Spectrum Visualizer Canvas */}
        {showVisualizer && (
          <canvas
            ref={canvasRef}
            width={64}
            height={22}
            className="rounded bg-[#18181b] border border-[#27272a] hidden xl:block"
            title="Real-time Web Audio Spectrum"
          />
        )}

        {/* Speed Selector */}
        <div className="relative">
          <button
            id="player-speed-btn"
            onClick={() => setShowSpeedMenu(!showSpeedMenu)}
            className="text-xs font-semibold px-2 py-1 rounded bg-[#18181b] hover:bg-[#27272a] border border-[#27272a] text-[#a1a1aa] hover:text-white"
            title="Playback speed"
          >
            {playbackRate}x
          </button>

          {showSpeedMenu && (
            <div className="absolute bottom-9 right-0 bg-[#18181b] border border-[#27272a] rounded-lg shadow-xl p-1 z-50 flex flex-col min-w-[70px]">
              {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                <button
                  key={rate}
                  onClick={() => setSpeed(rate)}
                  className={`text-xs px-2 py-1 text-left rounded ${
                    playbackRate === rate
                      ? 'bg-[#f27d26]/20 text-[#f27d26] font-bold'
                      : 'text-[#a1a1aa] hover:bg-[#27272a]'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Volume Control matching design footer */}
        <div className="flex items-center gap-2">
          <button
            id="player-mute-btn"
            onClick={toggleMute}
            className="text-[#52525b] hover:text-white transition-colors"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4 text-red-400" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <div className="w-20 md:w-24 relative flex items-center">
            <div className="w-full h-1.5 bg-[#27272a] rounded-full overflow-hidden">
              <div
                className="bg-white h-full transition-all"
                style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}
              />
            </div>
            <input
              id="player-volume-slider"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              title={`Volume: ${Math.round((isMuted ? 0 : volume) * 100)}%`}
            />
          </div>
        </div>

        {/* Share button */}
        <button
          id="player-share-btn"
          onClick={() => onShare(currentTrack)}
          className="p-1.5 text-[#a1a1aa] hover:text-[#f27d26] hover:bg-[#18181b] rounded transition-colors"
          title="Create Share Link"
        >
          <Share2 className="w-4 h-4" />
        </button>

        {/* Queue Drawer Button */}
        <button
          id="player-queue-btn"
          onClick={onOpenQueue}
          className="relative p-1.5 text-[#a1a1aa] hover:text-white hover:bg-[#18181b] rounded transition-colors"
          title="Playback Queue"
        >
          <ListMusic className="w-4 h-4" />
          {queue.length > 0 && (
            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#f27d26]" />
          )}
        </button>
      </div>
    </footer>
  );
};
