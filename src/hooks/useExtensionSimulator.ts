import { FormEvent, useState } from 'react';
import { Track } from '../types';

type ExtensionSource = 'extension_yandex' | 'extension_vk' | 'extension_spotify';
interface SimulatorPreset { source: ExtensionSource; title: string; artist: string; album: string; duration: number; cover: string }

const PRESETS: SimulatorPreset[] = [
  { source: 'extension_yandex', title: "Кукла Колдуна (Sorcerer's Doll)", artist: 'Король и Шут', album: 'Акустический альбом', duration: 215, cover: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&auto=format&fit=crop&q=80' },
  { source: 'extension_vk', title: 'Группа крови (Blood Type)', artist: 'КИНО / Виктор Цой', album: 'Группа крови (Remastered)', duration: 285, cover: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80' },
  { source: 'extension_spotify', title: 'Midnight City', artist: 'M83', album: "Hurry Up, We're Dreaming", duration: 243, cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80' },
];

function createSampleAudioBase64(seconds = 3): string {
  const sampleRate = 22050;
  const sampleCount = sampleRate * seconds;
  const buffer = new ArrayBuffer(44 + sampleCount * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index++) view.setUint8(offset + index, value.charCodeAt(index));
  };
  writeString(0, 'RIFF'); view.setUint32(4, 36 + sampleCount * 2, true); writeString(8, 'WAVE');
  writeString(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); writeString(36, 'data'); view.setUint32(40, sampleCount * 2, true);
  for (let index = 0; index < sampleCount; index++) {
    const time = index / sampleRate;
    const sample = Math.sin(2 * Math.PI * 440 * time) * Math.exp(-time * 0.5) * 0.25;
    view.setInt16(44 + index * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
  }
  return btoa(binary);
}

export function useExtensionSimulator(apiKey: string, onTrackIngested: (track: Track) => void) {
  const [source, setSource] = useState<ExtensionSource>('extension_yandex');
  const [title, setTitle] = useState('Звёзды (Stars) - Radio Edit');
  const [artist, setArtist] = useState('Дельфин (Dolphin)');
  const [album, setAlbum] = useState('Звезда (The Star)');
  const [duration, setDuration] = useState(195);
  const [cover, setCover] = useState('https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=600&auto=format&fit=crop&q=80');
  const [includeAudio, setIncludeAudio] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<unknown>(null);

  const applyPreset = (preset: SimulatorPreset) => {
    setSource(preset.source); setTitle(preset.title); setArtist(preset.artist);
    setAlbum(preset.album); setDuration(preset.duration); setCover(preset.cover);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setIsLoading(true); setResponse(null);
    try {
      const payload = {
        title, artist, album, duration, coverUrl: cover, source,
        sourceUrl: `https://${source.replace('extension_', '')}.com/track/stream`, format: 'wav', bitrate: 320,
        ...(includeAudio ? { audioBase64: createSampleAudioBase64() } : {}),
      };
      const result = await fetch('/api/v1/extension/ingest', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(payload),
      });
      const data = await result.json();
      setResponse(data);
      if (data.success && data.track) onTrackIngested(data.track as Track);
    } catch (error) {
      setResponse({ success: false, error: error instanceof Error ? error.message : String(error) });
    } finally { setIsLoading(false); }
  };

  return { source, setSource, title, setTitle, artist, setArtist, album, setAlbum, duration, setDuration,
    cover, setCover, includeAudio, setIncludeAudio, isLoading, response, presets: PRESETS, applyPreset, submit };
}
