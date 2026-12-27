import React from 'react';
import {
  Music2,
  Disc,
  Mic2,
  ListPlus,
  Heart,
  Chrome,
  UploadCloud,
  Share2,
  Database,
  HardDrive,
  Radio,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { Playlist, ServerStats, User } from '../../types';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  playlists: Playlist[];
  onSelectPlaylist: (playlistId: string) => void;
  onOpenUpload: () => void;
  stats: ServerStats | null;
  currentUser?: User | null;
  isOfflineMode?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  playlists,
  onSelectPlaylist,
  onOpenUpload,
  stats,
  currentUser,
  isOfflineMode = false,
}) => {
  const formatBytes = (bytes: number) => {
    if (!bytes) return '0 MB';
    const mb = bytes / (1024 * 1024);
    if (mb < 1000) return `${mb.toFixed(1)} MB`;
    return `${(mb / 1024).toFixed(2)} GB`;
  };

  const navItems = [
    { id: 'tracks', label: 'All Tracks', icon: Music2, badge: stats?.totalTracks },
    { id: 'artists', label: 'Artists', icon: Mic2 },
    { id: 'albums', label: 'Albums', icon: Disc },
    { id: 'playlists', label: 'Playlists', icon: ListPlus, badge: playlists.length },
    { id: 'favorites', label: 'Favorites', icon: Heart },
    { id: 'extension', label: 'Browser Extension', icon: Chrome, highlight: true },
    { id: 'shares', label: 'Shared Links', icon: Share2 },
    { id: 'settings', label: 'Cloud Storage', icon: HardDrive },
    ...(currentUser?.role === 'admin'
      ? [{ id: 'admin', label: 'Управление доступом', icon: ShieldCheck, highlight: true, highlightLabel: 'Admin' }]
      : []),
  ];

  return (
    <aside
      id="app-sidebar"
      className="w-64 bg-[#09090b] border-r border-[#1e1e2e] flex flex-col h-full select-none flex-shrink-0"
    >
      {/* Brand Header */}
      <div className="px-6 py-6 flex items-center justify-between border-b border-[#1e1e2e]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-[#f27d26] rounded-lg flex items-center justify-center text-white shadow-sm flex-shrink-0">
            <Radio className="w-4 h-4 stroke-[2.4]" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight uppercase text-[#fafafa] leading-none">
              AuraCloud
            </h1>
            <span className="text-[10px] text-[#52525b] uppercase tracking-widest font-semibold">
              Music Hub
            </span>
          </div>
        </div>
      </div>

      {/* Upload Call-to-action */}
      {!isOfflineMode && <div className="px-4 pt-4 pb-2">
        <button
          id="sidebar-upload-btn"
          onClick={onOpenUpload}
          className="w-full py-2.5 px-4 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          <UploadCloud className="w-4 h-4 text-white" />
          <span>Upload Track</span>
        </button>
      </div>}

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-6">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-[#52525b] mb-2 px-2 font-semibold">
            Library
          </div>
          <nav className="space-y-1">
            {navItems.filter((item) => !isOfflineMode || ['tracks', 'albums', 'playlists', 'favorites'].includes(item.id)).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-btn-${item.id}`}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#1e1e2e] text-white'
                      : 'text-[#a1a1aa] hover:text-white hover:bg-[#18181b]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 ${
                        isActive ? 'text-[#f27d26]' : 'text-[#71717a]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.highlight && (
                    <span className="text-[10px] text-[#f27d26] border border-[#f27d26]/30 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
                      {item.highlightLabel || 'V3'}
                    </span>
                  )}
                  {item.badge !== undefined && !item.highlight && (
                    <span className="px-1.5 py-0.5 rounded bg-[#27272a] text-[10px] font-bold text-[#a1a1aa] font-mono">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Playlists quick list */}
        <div>
          <div className="text-[10px] uppercase tracking-widest text-[#52525b] mb-2 px-2 font-semibold flex items-center justify-between">
            <span>Playlists</span>
            <span className="text-[10px] text-[#52525b] font-mono">{playlists.length}</span>
          </div>
          <div className="space-y-1">
            {playlists.map((pl) => (
              <button
                key={pl.id}
                id={`playlist-nav-${pl.id}`}
                onClick={() => {
                  setActiveTab('playlists');
                  onSelectPlaylist(pl.id);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md text-xs text-[#a1a1aa] hover:text-white hover:bg-[#18181b] transition-colors text-left truncate"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#f27d26] flex-shrink-0" />
                <span className="truncate">{pl.name}</span>
                <span className="text-[10px] text-[#52525b] ml-auto font-mono">
                  {pl.trackIds.length}
                </span>
              </button>
            ))}
            {playlists.length === 0 && (
              <p className="px-2 text-xs text-[#52525b] italic">No playlists yet</p>
            )}
          </div>
        </div>
      </div>

      {/* Storage stats card matching design */}
      {!isOfflineMode && <div className="px-4 pb-4 mt-auto">
        <div className="bg-[#18181b] p-4 rounded-xl border border-[#27272a] space-y-2">
          <div className="text-xs text-[#a1a1aa] flex items-center justify-between">
            <span>Storage: {formatBytes(stats?.totalStorageBytes || 0)}</span>
            <span className="text-[10px] text-[#52525b]">/ 100 GB</span>
          </div>

          <div className="w-full bg-[#27272a] h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-[#f27d26] h-full rounded-full transition-all"
              style={{
                width: `${Math.min(100, Math.max(12, ((stats?.totalStorageBytes || 0) / (100 * 1024 * 1024 * 1024)) * 100))}%`,
              }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-[#52525b] pt-1">
            <span className="flex items-center gap-1 text-[#f27d26]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#f27d26] animate-pulse" />
              RFC 7233 Stream
            </span>
            <span className="text-[#a1a1aa]">Private Cloud</span>
          </div>
        </div>
      </div>}
    </aside>
  );
};
