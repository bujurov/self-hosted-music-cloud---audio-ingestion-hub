import { AuraAnimation } from '../common/AuraAnimation';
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
  isMobileNavOpen: boolean;
  onCloseMobileNav: () => void;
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
  isMobileNavOpen,
  onCloseMobileNav,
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
      ? [{ id: 'admin', label: 'Access management', icon: ShieldCheck, highlight: true, highlightLabel: 'Admin' }]
      : []),
  ];

  return (
    <>
      {isMobileNavOpen && <button id="mobile-nav-backdrop" type="button" aria-label="Close navigation menu" onClick={onCloseMobileNav} />}
      <aside
      id="app-sidebar"
      className={`w-64 bg-[#09090b] border-r border-[#1e1e2e] flex flex-col h-[calc(100vh-6rem)] self-start select-none flex-shrink-0${isMobileNavOpen ? ' mobile-nav-open' : ''}`}
    >
      {/* Brand Header */}
      <div className="px-6 py-6 flex items-center justify-between border-b border-[#1e1e2e]">
        <div className=" flex items-center gap-3">
          <AuraAnimation className="size-14" />
          <div>
            <h1 className="relative font-bold text-lg tracking-tight uppercase text-[#fafafa] leading-none">
              AuraCloud
              <div class="text-[10px] text-[#f27d26] absolute -right-6 -rotate-45">
            + aura
          </div>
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
      <div className="flex-1 min-h-0 px-4 py-3 flex flex-col gap-6 overflow-hidden">
        <div className="shrink-0">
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
                  onClick={() => { setActiveTab(item.id); onCloseMobileNav(); }}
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
                    <span className="min-w-0 truncate">{item.id === 'admin' ? 'Access' : item.label}</span>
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
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="text-[10px] uppercase tracking-widest text-[#52525b] mb-2 px-2 font-semibold flex items-center justify-between">
            <span>Playlists</span>
            <span className="text-[10px] text-[#52525b] font-mono">{playlists.length}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto space-y-1 pr-1">
            {playlists.map((pl) => (
              <button
                key={pl.id}
                id={`playlist-nav-${pl.id}`}
                onClick={() => {
                  setActiveTab('playlists');
                  onSelectPlaylist(pl.id);
                  onCloseMobileNav();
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
    </aside>
    </>
  );
};
