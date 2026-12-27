import { LogIn, LogOut, Menu, X } from 'lucide-react';
import { User } from '../../types';

interface WorkspaceHeaderProps {
  activeTab: string;
  isServerOnline: boolean | null;
  currentUser: User | null;
  onLogout: () => void;
  onLogin: () => void;
  isMobileNavOpen: boolean;
  onToggleMobileNav: () => void;
}

const TAB_LABELS: Record<string, string> = {
  tracks: 'Library / Collection', albums: 'Library / Albums', artists: 'Library / Artists',
  playlists: 'Library / Playlists', favorites: 'Library / Favorites',
  extension: 'Ingestion / Browser Extension', shares: 'Ingestion / Shared Links',
  settings: 'System / Cloud Storage', admin: 'Administration / User Management',
};

export function WorkspaceHeader({ activeTab, isServerOnline, currentUser, onLogout, onLogin, isMobileNavOpen, onToggleMobileNav }: WorkspaceHeaderProps) {
  return (
    <header className="h-16 border-b border-[#1e1e2e] px-8 flex items-center justify-between bg-[#09090b]/80 backdrop-blur-md sticky top-0 z-10 shrink-0">
      <button type="button" className="mobile-menu-toggle" onClick={onToggleMobileNav}
        aria-label={isMobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={isMobileNavOpen}>
        {isMobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      <span className="text-xs uppercase tracking-widest text-[#52525b] font-bold">
        {TAB_LABELS[activeTab]}
      </span>
      <div className="flex items-center gap-4">
        {isServerOnline === false && <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-300">offline</span>}
        {currentUser ? (
          <div className="flex items-center gap-3 bg-[#18181b] border border-[#27272a] rounded-xl px-3 py-1.5">
            <img src={currentUser.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${currentUser.username}`}
              alt={currentUser.username} className="w-6 h-6 rounded-full bg-[#27272a] object-cover" referrerPolicy="no-referrer" />
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-white">{currentUser.displayName || currentUser.username}</span>
              {currentUser.role === 'admin' ? (
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded bg-[#f27d26]/10 text-[#f27d26] border border-[#f27d26]/30">Admin</span>
              ) : <span className="text-[10px] uppercase font-semibold px-1.5 py-0.2 rounded bg-[#27272a] text-[#a1a1aa]">User</span>}
            </div>
            <button onClick={onLogout} title="Sign out" className="p-1 text-[#71717a] hover:text-red-400 rounded hover:bg-[#27272a] transition-colors ml-1">
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button onClick={onLogin} className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#18181b] hover:bg-[#27272a] border border-[#27272a] text-xs font-semibold text-white transition-colors">
            <LogIn className="w-3.5 h-3.5 text-[#f27d26]" /><span>Sign in</span>
          </button>
        )}
      </div>
    </header>
  );
}
