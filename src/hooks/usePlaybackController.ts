import { useEffect, useState } from 'react';
import { OfflineTrack } from '../offlineLibrary';
import { Track } from '../types';

type RepeatMode = 'off' | 'all' | 'one';

interface PlaybackControllerOptions {
  tracks: Track[];
  offlineTracks: OfflineTrack[];
  isServerOnline: boolean | null;
}

export function usePlaybackController({ tracks, offlineTracks, isServerOnline }: PlaybackControllerOptions) {
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [queue, setQueue] = useState<Track[]>([]);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
  const [offlineCoverUrls, setOfflineCoverUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    const next: Record<string, string> = {};
    offlineTracks.forEach((saved) => {
      if (saved.cover) next[saved.track.id] = URL.createObjectURL(saved.cover);
    });
    setOfflineCoverUrls(next);
    return () => Object.values(next).forEach((url) => URL.revokeObjectURL(url));
  }, [offlineTracks]);

  useEffect(() => {
    if (isServerOnline === false) {
      setQueue(offlineTracks.map((item) => item.track));
      if (currentTrack) {
        const saved = offlineTracks.find((item) => item.track.id === currentTrack.id);
        if (saved) setLocalAudioUrl(URL.createObjectURL(saved.audio));
        else {
          setLocalAudioUrl(null);
          setCurrentTrack(null);
          setIsPlaying(false);
        }
      } else {
        setLocalAudioUrl(null);
      }
    } else {
      setLocalAudioUrl(null);
    }
  }, [currentTrack?.id, isServerOnline, offlineTracks]);

  const resetPlayback = () => {
    setCurrentTrack(null);
    setIsPlaying(false);
    setQueue([]);
    setLocalAudioUrl(null);
  };

  const handlePlayTrack = (track: Track, newQueue?: Track[]) => {
    setCurrentTrack(track);
    setIsPlaying(true);
    if (newQueue && newQueue.length > 0) setQueue(newQueue);
    else if (!queue.some((queuedTrack) => queuedTrack.id === track.id)) setQueue([track, ...queue]);
  };

  const handleTogglePlayPause = () => {
    const playableTracks = isServerOnline === false ? offlineTracks.map((item) => item.track) : tracks;
    if (!currentTrack && playableTracks.length > 0) {
      handlePlayTrack(playableTracks[0], playableTracks);
      return;
    }
    setIsPlaying(!isPlaying);
  };

  const handleNext = () => {
    if (!currentTrack || queue.length === 0) return;
    if (isShuffle) {
      const remainingTracks = queue.filter((track) => track.id !== currentTrack.id);
      if (remainingTracks.length > 0) {
        setCurrentTrack(remainingTracks[Math.floor(Math.random() * remainingTracks.length)]);
        setIsPlaying(true);
      }
      return;
    }
    const currentIndex = queue.findIndex((track) => track.id === currentTrack.id);
    if (currentIndex !== -1 && currentIndex < queue.length - 1) {
      setCurrentTrack(queue[currentIndex + 1]);
      setIsPlaying(true);
    } else if (repeatMode === 'all') {
      setCurrentTrack(queue[0]);
      setIsPlaying(true);
    }
  };

  const handlePrev = () => {
    if (!currentTrack || queue.length === 0) return;
    const currentIndex = queue.findIndex((track) => track.id === currentTrack.id);
    if (currentIndex > 0) {
      setCurrentTrack(queue[currentIndex - 1]);
      setIsPlaying(true);
    } else if (repeatMode === 'all') {
      setCurrentTrack(queue[queue.length - 1]);
      setIsPlaying(true);
    }
  };

  const handleCycleRepeat = () => {
    setRepeatMode((mode) => mode === 'off' ? 'all' : mode === 'all' ? 'one' : 'off');
  };

  return {
    currentTrack, setCurrentTrack, isPlaying, setIsPlaying, queue, setQueue,
    isShuffle, setIsShuffle, repeatMode, localAudioUrl, offlineCoverUrls,
    handlePlayTrack, handleTogglePlayPause, handleNext, handlePrev,
    handleTrackEnd: handleNext, handleCycleRepeat, resetPlayback,
  };
}
