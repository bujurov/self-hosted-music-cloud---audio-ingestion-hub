import React, { useEffect, useState } from 'react';
import { Download, Play, Trash2 } from 'lucide-react';
import { OfflineTrack } from '../offlineLibrary';

interface OfflineTracksViewProps {
  tracks: OfflineTrack[];
  onPlay: (savedTrack: OfflineTrack) => void;
  onRemove: (savedTrack: OfflineTrack) => void;
}

const formatBytes = (bytes: number) => bytes < 1024 ** 3
  ? `${(bytes / 1024 ** 2).toFixed(1)} MB`
  : `${(bytes / 1024 ** 3).toFixed(2)} GB`;

export const OfflineTracksView: React.FC<OfflineTracksViewProps> = ({ tracks, onPlay, onRemove }) => (
  <OfflineTracksContent tracks={tracks} onPlay={onPlay} onRemove={onRemove} />
);

const OfflineTracksContent: React.FC<OfflineTracksViewProps> = ({ tracks, onPlay, onRemove }) => {
  const [coverUrls, setCoverUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    const next: Record<string, string> = {};
    tracks.forEach((saved) => {
      if (saved.cover) next[saved.track.id] = URL.createObjectURL(saved.cover);
    });
    setCoverUrls(next);
    return () => Object.values(next).forEach((url) => URL.revokeObjectURL(url));
  }, [tracks]);

  return <section className="space-y-5">
    <header>
      <h1 className="text-3xl font-bold tracking-tight text-[#fafafa]">Доступно офлайн</h1>
      <p className="mt-1 text-sm text-[#a1a1aa]">{tracks.length} треков · {formatBytes(tracks.reduce((sum, item) => sum + item.size, 0))}</p>
    </header>
    {tracks.length === 0 ? (
      <div className="rounded-xl border border-[#27272a] bg-[#18181b] p-8 text-center text-[#a1a1aa]">
        <Download className="mx-auto mb-3 h-6 w-6 text-[#f27d26]" />
        Скачайте треки из меню библиотеки, чтобы слушать их без сети.
      </div>
    ) : (
      <ul className="divide-y divide-[#27272a] rounded-xl border border-[#27272a] bg-[#111113]">
        {tracks.map((saved) => (
          <li key={saved.track.id} className="flex items-center gap-3 p-3">
            <img src={coverUrls[saved.track.id] || '/icons/pwa-192.svg'} alt="" className="h-11 w-11 rounded object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-white">{saved.track.title}</p>
              <p className="truncate text-xs text-[#a1a1aa]">{saved.track.artist} · {formatBytes(saved.size)}</p>
            </div>
            <button onClick={() => onPlay(saved)} className="rounded p-2 text-[#f27d26] hover:bg-[#27272a]" title="Воспроизвести"><Play className="h-4 w-4" /></button>
            <button onClick={() => onRemove(saved)} className="rounded p-2 text-[#a1a1aa] hover:bg-[#27272a] hover:text-red-400" title="Удалить офлайн-копию"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
    )}
  </section>;
};
