import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { Track } from '../types';

interface AudioPlayerStateOptions {
  currentTrack: Track | null;
  isPlaying: boolean;
  authToken?: string | null;
  localAudioUrl?: string | null;
}

export function useAudioPlayerState({ currentTrack, isPlaying, authToken, localAudioUrl }: AudioPlayerStateOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showVisualizer, setShowVisualizer] = useState(true);
  const [bufferedPercent, setBufferedPercent] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    const token = authToken || localStorage.getItem('auracloud_token') || '';
    audio.src = localAudioUrl || `/api/v1/tracks/stream/${currentTrack.id}${token ? `?auth_token=${encodeURIComponent(token)}` : ''}`;
    audio.playbackRate = playbackRate;
    audio.volume = isMuted ? 0 : volume;
    if (isPlaying) audio.play().catch((error) => console.log('Audio autoplay prevented:', error));
    fetch(`/api/v1/tracks/${currentTrack.id}/play`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {} }).catch(() => {});
  }, [currentTrack?.id, authToken, localAudioUrl]);

  useEffect(() => () => {
    if (localAudioUrl?.startsWith('blob:')) URL.revokeObjectURL(localAudioUrl);
  }, [localAudioUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (isPlaying) audio.play().catch((error) => console.log('Play err:', error));
    else audio.pause();
  }, [isPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !isPlaying) return;
    try {
      if (!audioCtxRef.current) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          audioCtxRef.current = new AudioContextClass();
          analyserRef.current = audioCtxRef.current.createAnalyser();
          analyserRef.current.fftSize = 64;
          sourceNodeRef.current = audioCtxRef.current.createMediaElementSource(audio);
          sourceNodeRef.current.connect(analyserRef.current);
          analyserRef.current.connect(audioCtxRef.current.destination);
        }
      }
      if (audioCtxRef.current?.state === 'suspended') void audioCtxRef.current.resume();
    } catch { /* The media source may already be connected or blocked by browser policy. */ }
  }, [isPlaying]);

  useEffect(() => {
    let active = true;
    const draw = () => {
      if (!active) return;
      const canvas = canvasRef.current;
      const analyser = analyserRef.current;
      if (canvas && analyser && isPlaying && showVisualizer) {
        const context = canvas.getContext('2d');
        if (context) {
          const data = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(data);
          context.clearRect(0, 0, canvas.width, canvas.height);
          const barWidth = (canvas.width / data.length) * 1.5;
          data.forEach((value, index) => {
            const barHeight = (value / 255) * canvas.height;
            const gradient = context.createLinearGradient(0, canvas.height, 0, 0);
            gradient.addColorStop(0, '#f27d26'); gradient.addColorStop(1, '#ffaa40');
            context.fillStyle = gradient;
            context.fillRect(index * barWidth, canvas.height - barHeight, barWidth - 1, barHeight);
          });
        }
      } else if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      animFrameIdRef.current = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      active = false;
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
    };
  }, [isPlaying, showVisualizer]);

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setCurrentTime(audio.currentTime);
    if (audio.buffered.length > 0 && audio.duration) setBufferedPercent((audio.buffered.end(audio.buffered.length - 1) / audio.duration) * 100);
  };
  const handleLoadedMetadata = () => { if (audioRef.current) setDuration(audioRef.current.duration || currentTrack?.duration || 0); };
  const handleSeek = (event: ChangeEvent<HTMLInputElement>) => {
    const time = Number.parseFloat(event.target.value);
    setCurrentTime(time);
    if (audioRef.current) audioRef.current.currentTime = time;
  };
  const handleVolumeChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = Number.parseFloat(event.target.value);
    setVolume(value); setIsMuted(value === 0);
    if (audioRef.current) audioRef.current.volume = value;
  };
  const toggleMute = () => {
    if (!audioRef.current) return;
    if (isMuted) { audioRef.current.volume = volume || 0.8; setIsMuted(false); }
    else { audioRef.current.volume = 0; setIsMuted(true); }
  };
  const setSpeed = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) audioRef.current.playbackRate = rate;
    setShowSpeedMenu(false);
  };
  const formatTime = (seconds: number) => {
    if (Number.isNaN(seconds) || seconds < 0) return '00:00';
    const minutes = Math.floor(seconds / 60); const remainder = Math.floor(seconds % 60);
    return `${minutes < 10 ? '0' : ''}${minutes}:${remainder < 10 ? '0' : ''}${remainder}`;
  };

  return { audioRef, canvasRef, currentTime, duration, volume, isMuted, playbackRate, showSpeedMenu,
    setShowSpeedMenu, showVisualizer, setShowVisualizer, bufferedPercent, handleTimeUpdate,
    handleLoadedMetadata, handleSeek, handleVolumeChange, toggleMute, setSpeed, formatTime };
}
