import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical, Share2, ListPlus, Trash2, Edit3, Download, Heart } from 'lucide-react';
import { Track, Playlist } from '../../types';
import { Confirm } from '../common/Confirm';

interface TrackActionsMenuProps {
  track: Track; isOfflineMode: boolean; isSavedOffline: boolean; downloadProgress?: number;
  playlists: Playlist[]; onToggleFavorite: (trackId: string) => void; onShareTrack: (track: Track) => void;
  onRemoveOffline?: (track: Track) => void; onDownloadOffline?: (track: Track) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onEditTrack: (track: Track) => void; onDeleteTrack: (trackId: string) => void;
}

const SOURCE_LABELS: Record<Track['source'], string> = {
  extension_yandex: 'Yandex', extension_vk: 'VKontakte', extension_spotify: 'Spotify',
  extension_youtube_music: 'YouTube Music', manual_upload: 'Upload', seed: 'Cloud',
};

const menuItemClass = 'w-full px-3 py-2 text-left hover:bg-[#27272a] hover:text-white flex items-center gap-2';

export function TrackActionsMenu({ track, isOfflineMode, isSavedOffline, downloadProgress, playlists,
  onToggleFavorite, onShareTrack, onRemoveOffline, onDownloadOffline, onAddToPlaylist, onEditTrack,
  onDeleteTrack }: TrackActionsMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPlaylistMenuOpen, setIsPlaylistMenuOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const row = trigger.closest('tr');
    const scroller = trigger.closest('.track-table-scroll');
    const rowBounds = row?.getBoundingClientRect();
    const scrollBounds = scroller?.getBoundingClientRect();
    if (rowBounds && scrollBounds && (rowBounds.bottom <= scrollBounds.top || rowBounds.top >= scrollBounds.bottom)) {
      setIsMenuOpen(false);
      return;
    }
    const bounds = trigger.getBoundingClientRect();
    const menuHeight = menuRef.current?.offsetHeight ?? 320;
    const left = Math.max(8, Math.min(bounds.right - 224, window.innerWidth - 232));
    const top = bounds.bottom + menuHeight > window.innerHeight - 8
      ? Math.max(8, bounds.top - menuHeight - 4)
      : bounds.bottom + 4;
    setPosition({ top, left });
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    updatePosition();
    const handleOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node) && !triggerRef.current?.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isMenuOpen, updatePosition]);

  const closeMenu = () => { setIsMenuOpen(false); setIsPlaylistMenuOpen(false); };
  const menu = isMenuOpen && createPortal(
    <div ref={menuRef} onClick={(event) => event.stopPropagation()}
      style={{ position: 'fixed', top: position.top, left: position.left, width: 224, maxHeight: 'min(70vh, 520px)' }}
      className="overflow-y-auto bg-[#18181b] border border-[#27272a] rounded-lg shadow-2xl py-1 z-[100] text-xs text-[#a1a1aa]">
      <div className="px-3 py-2 border-b border-[#27272a] mb-1 text-[10px] leading-relaxed text-[#71717a]">
        <div><span className="text-[#52525b]">Source</span> · {SOURCE_LABELS[track.source]}</div>
        <div className="truncate"><span className="text-[#52525b]">Added by</span> · {track.uploader?.displayName || track.uploader?.username || '—'}</div>
      </div>
      {isOfflineMode ? (
        <button onClick={() => { onRemoveOffline?.(track); closeMenu(); }} className={`${menuItemClass} hover:text-red-400`}>
          <Trash2 className="w-3.5 h-3.5" /> Remove offline copy
        </button>
      ) : <>
        <button onClick={() => { isSavedOffline ? onRemoveOffline?.(track) : onDownloadOffline?.(track); closeMenu(); }}
          disabled={downloadProgress !== undefined} className={`${menuItemClass} disabled:opacity-60`}>
          <Download className="w-3.5 h-3.5 text-[#f27d26]" />
          {downloadProgress !== undefined ? `Downloading ${downloadProgress}%` : isSavedOffline ? 'Remove offline copy' : 'Save offline'}
        </button>
        <button onClick={() => setIsPlaylistMenuOpen(!isPlaylistMenuOpen)} className={menuItemClass}>
          <ListPlus className="w-3.5 h-3.5 text-[#f27d26]" /> Add to Playlist
        </button>
        {isPlaylistMenuOpen && <div className="bg-[#09090b] border-y border-[#27272a] py-1 max-h-32 overflow-y-auto">
          {playlists.map((playlist) => <button key={playlist.id} onClick={() => { onAddToPlaylist(playlist.id, track.id); closeMenu(); }}
            className="w-full px-4 py-1.5 text-left text-[11px] text-[#a1a1aa] hover:text-[#f27d26] truncate">+ {playlist.name}</button>)}
          {playlists.length === 0 && <span className="block px-4 py-1 text-[11px] text-[#52525b] italic">No playlists created</span>}
        </div>}
        <button onClick={() => { onEditTrack(track); closeMenu(); }} className={menuItemClass}><Edit3 className="w-3.5 h-3.5" /> Edit ID3 Tags</button>
        <a href={`/api/v1/tracks/stream/${track.id}`} download={`${track.artist} - ${track.title}.${track.format}`}
          onClick={closeMenu} className={menuItemClass}><Download className="w-3.5 h-3.5" /> Download File</a>
        <div className="my-1 border-t border-[#27272a]" />
        <button onClick={() => { setIsDeleteConfirmOpen(true); closeMenu(); }} className={`${menuItemClass} text-red-400 hover:bg-red-500/10`}>
          <Trash2 className="w-3.5 h-3.5" /> Delete Track
        </button>
      </>}
    </div>, document.body,
  );

  return <>
    <td className="py-3 px-4 text-center">
      <div className="flex items-center justify-center gap-1">
        {!isOfflineMode && <>
          <button onClick={(event) => { event.stopPropagation(); onToggleFavorite(track.id); }}
            className={`p-1.5 rounded hover:bg-[#27272a] transition-colors ${track.favorite ? 'text-[#f27d26]' : 'text-[#52525b] hover:text-[#a1a1aa]'}`}
            title={track.favorite ? 'Favorited' : 'Favorite'}><Heart className={`w-3.5 h-3.5 ${track.favorite ? 'fill-current' : ''}`} /></button>
          <button onClick={(event) => { event.stopPropagation(); onShareTrack(track); }}
            className="p-1.5 rounded hover:bg-[#27272a] text-[#52525b] hover:text-[#f27d26] transition-colors" title="Share track"><Share2 className="w-3.5 h-3.5" /></button>
        </>}
        <button ref={triggerRef} onClick={(event) => { event.stopPropagation(); setIsMenuOpen(!isMenuOpen); }}
          className="p-1.5 rounded hover:bg-[#27272a] text-[#52525b] hover:text-white transition-colors" title="More options" aria-expanded={isMenuOpen}>
          <MoreVertical className="w-3.5 h-3.5" />
        </button>
      </div>
    </td>
    {menu}
    <Confirm open={isDeleteConfirmOpen} title="Delete track?" message={`Delete “${track.title}” from your cloud library?`}
      confirmLabel="Delete track" onCancel={() => setIsDeleteConfirmOpen(false)}
      onConfirm={() => { onDeleteTrack(track.id); setIsDeleteConfirmOpen(false); }} />
  </>;
}
