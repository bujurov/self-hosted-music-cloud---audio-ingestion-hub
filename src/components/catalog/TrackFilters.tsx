import { Search, SlidersHorizontal } from 'lucide-react';
import { User } from '../../types';

interface TrackFiltersProps {
  searchQuery: string;
  selectedFormat: string;
  selectedSource: string;
  onlyMine: boolean;
  currentUser?: Pick<User, 'id'>;
  onSearchChange: (value: string) => void;
  onFormatChange: (value: string) => void;
  onSourceChange: (value: string) => void;
  onOnlyMineChange: (value: boolean) => void;
}

const FORMATS = ['all', 'mp3', 'wav', 'flac', 'm4a'];
const SOURCES = ['all', 'extension_yandex', 'extension_vk', 'extension_spotify', 'manual_upload'];

export function TrackFilters({ searchQuery, selectedFormat, selectedSource, onlyMine, currentUser,
  onSearchChange, onFormatChange, onSourceChange, onOnlyMineChange }: TrackFiltersProps) {
  return (
    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-[#18181b] p-3 rounded-xl border border-[#27272a]">
      <div className="relative flex-1 max-w-md">
        <Search className="w-4 h-4 text-[#52525b] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input id="track-search-input" type="text" value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by title, artist, or album..."
          className="w-full bg-[#09090b] border border-[#27272a] rounded-full pl-9 pr-4 py-2 text-sm text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#f27d26] transition-colors" />
      </div>
      <div className="flex items-center gap-2 flex-wrap text-xs">
        <span className="text-[#52525b] font-medium flex items-center gap-1 text-[11px] uppercase tracking-wider">
          <SlidersHorizontal className="w-3.5 h-3.5" /> Codec:
        </span>
        {FORMATS.map((format) => <FilterButton key={format} value={format} selected={selectedFormat} onClick={onFormatChange} />)}
        <span className="text-[#52525b] font-medium ml-2 text-[11px] uppercase tracking-wider">Origin:</span>
        {SOURCES.map((source) => <FilterButton key={source} value={source} selected={selectedSource} onClick={onSourceChange} label={source === 'all' ? 'All' : source.replace('extension_', '').replace('manual_', '')} />)}
        {currentUser && (
          <button onClick={() => onOnlyMineChange(!onlyMine)}
            className={`ml-auto px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 ${onlyMine ? 'bg-[#f27d26] text-white shadow-sm' : 'bg-[#27272a] text-[#a1a1aa] hover:text-white'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${onlyMine ? 'bg-white' : 'bg-[#52525b]'}`} />
            <span>Только мои треки</span>
          </button>
        )}
      </div>
    </div>
  );
}

function FilterButton({ value, selected, onClick, label = value }: { key?: string; value: string; selected: string; onClick: (value: string) => void; label?: string }) {
  return <button onClick={() => onClick(value)}
    className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-colors ${selected === value ? 'bg-[#f27d26] text-white' : 'bg-[#27272a] text-[#a1a1aa] hover:text-white'}`}>
    {label}
  </button>;
}
