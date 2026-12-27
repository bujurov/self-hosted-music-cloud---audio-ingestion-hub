import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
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
const SOURCES = ['all', 'extension_yandex', 'extension_vk', 'extension_spotify', 'extension_youtube_music', 'manual_upload'];

export function TrackFilters({ searchQuery, selectedFormat, selectedSource, onlyMine, currentUser,
  onSearchChange, onFormatChange, onSourceChange, onOnlyMineChange }: TrackFiltersProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilterCount = Number(selectedFormat !== 'all') + Number(selectedSource !== 'all') + Number(onlyMine);

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-[#111113] p-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
      <div className="flex items-center gap-3">
        <div className="relative min-w-0 flex-1">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input id="track-search-input" type="text" value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by title, artist, or album..."
          className="h-11 w-full rounded-xl border border-white/[0.06] bg-[#09090b] pl-11 pr-4 text-sm text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-[#f27d26]/50 focus:ring-2 focus:ring-[#f27d26]/10" />
        </div>
        <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen}
          className={`flex h-11 shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition ${filtersOpen || activeFilterCount ? 'border-[#f27d26]/30 bg-[#f27d26]/10 text-[#ffad70]' : 'border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'}`}>
          <SlidersHorizontal className="h-4 w-4" />
          <span>Filters</span>
          {activeFilterCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f27d26] px-1 text-[10px] font-bold text-white">{activeFilterCount}</span>}
        </button>
      </div>
      {filtersOpen && <div className="mt-2.5 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/[0.06] px-2 pb-1 pt-3">
        <FilterGroup label="Format" values={FORMATS} selected={selectedFormat} onChange={onFormatChange} />
        <FilterGroup label="Source" values={SOURCES} selected={selectedSource} onChange={onSourceChange}
          labelFor={(source) => source === 'all' ? 'All' : source.replace('extension_', '').replace('manual_', '').replace(/_/g, ' ')} />
        {currentUser && (
          <button onClick={() => onOnlyMineChange(!onlyMine)} aria-pressed={onlyMine}
            className={`ml-auto flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${onlyMine ? 'bg-[#f27d26]/10 text-[#ffad70]' : 'text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200'}`}>
            <span className={`h-2 w-2 rounded-full ${onlyMine ? 'bg-[#f27d26]' : 'bg-zinc-700'}`} /> My tracks only
          </button>
        )}
        {activeFilterCount > 0 && <button type="button" onClick={() => { onFormatChange('all'); onSourceChange('all'); onOnlyMineChange(false); }} className="flex items-center gap-1 text-xs text-zinc-500 transition hover:text-zinc-200"><X className="h-3.5 w-3.5" />Clear all</button>}
      </div>}
    </div>
  );
}

function FilterGroup({ label, values, selected, onChange, labelFor = (value) => value }: {
  label: string; values: string[]; selected: string; onChange: (value: string) => void; labelFor?: (value: string) => string;
}) {
  return <div className="flex flex-wrap items-center gap-1.5">
    <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">{label}</span>
    {values.map((value) => <button key={value} type="button" onClick={() => onChange(value)} aria-pressed={selected === value}
      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold capitalize transition ${selected === value ? 'bg-white/[0.11] text-white' : 'text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-200'}`}>
      {labelFor(value)}
    </button>)}
  </div>;
}
