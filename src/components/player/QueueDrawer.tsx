import React from 'react';
import { ListMusic, X, Trash2 } from 'lucide-react';
import { Track } from '../../types';

interface QueueDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  queue: Track[];
  currentTrack: Track | null;
  onPlayTrack: (track: Track) => void;
  onRemoveFromQueue: (index: number) => void;
  onClearQueue: () => void;
}

export const QueueDrawer: React.FC<QueueDrawerProps> = ({
  isOpen,
  onClose,
  queue,
  currentTrack,
  onPlayTrack,
  onRemoveFromQueue,
  onClearQueue,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-80 sm:w-96 bg-[#09090b]/95 border-l border-[#1e1e2e] z-50 shadow-2xl backdrop-blur-xl flex flex-col select-none">
      <div className="p-4 border-b border-[#1e1e2e] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ListMusic className="w-4 h-4 text-[#f27d26]" />
          <h3 className="text-sm font-bold text-[#fafafa]">Playback Queue</h3>
          <span className="text-xs text-[#52525b] font-mono">({queue.length})</span>
        </div>
        <div className="flex items-center gap-2">
          {queue.length > 0 && (
            <button
              onClick={onClearQueue}
              className="text-xs text-[#a1a1aa] hover:text-red-400 flex items-center gap-1 transition-colors"
              title="Clear queue"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1 rounded text-[#a1a1aa] hover:text-white"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {queue.map((track, idx) => {
          const isCurrent = currentTrack?.id === track.id;
          return (
            <div
              key={`${track.id}-${idx}`}
              className={`flex items-center justify-between p-2 rounded-lg transition-colors group ${
                isCurrent
                  ? 'bg-[#18181b] border border-[#f27d26]/40'
                  : 'hover:bg-[#18181b] border border-transparent'
              }`}
            >
              <div
                onClick={() => onPlayTrack(track)}
                className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
              >
                <img
                  src={
                    track.coverUrl ||
                    'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80'
                  }
                  alt={track.title}
                  className="w-10 h-10 rounded object-cover bg-[#18181b] border border-[#27272a] flex-shrink-0"
                  referrerPolicy="no-referrer"
                />
                <div className="min-w-0">
                  <p
                    className={`text-xs font-semibold truncate ${
                      isCurrent ? 'text-[#f27d26]' : 'text-[#fafafa]'
                    }`}
                  >
                    {track.title}
                  </p>
                  <p className="text-[11px] text-[#a1a1aa] truncate">{track.artist}</p>
                </div>
              </div>

              <button
                onClick={() => onRemoveFromQueue(idx)}
                className="opacity-0 group-hover:opacity-100 p-1 rounded text-[#52525b] hover:text-red-400 transition-opacity"
                title="Remove from queue"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}

        {queue.length === 0 && (
          <div className="text-center py-16 text-[#52525b] text-xs">Queue is empty</div>
        )}
      </div>
    </div>
  );
};
