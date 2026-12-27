import React, { useEffect, useState } from 'react';
import {
  HardDrive,
  Database,
  Key,
  Server,
  Activity,
  Plus,
  Copy,
  Check,
} from 'lucide-react';
import { ServerStats, ExtensionApiKey } from '../../types';

interface StorageSettingsProps {
  stats: ServerStats | null;
}

export const StorageSettings: React.FC<StorageSettingsProps> = ({ stats }) => {
  const [keys, setKeys] = useState<ExtensionApiKey[]>([]);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [newKeyName, setNewKeyName] = useState('');
  const [isCreatingKey, setIsCreatingKey] = useState(false);

  useEffect(() => {
    fetchKeys();
  }, []);

  const fetchKeys = async () => {
    try {
      const res = await fetch('/api/v1/extension/config');
      const data = await res.json();
      if (data.keys) setKeys(data.keys);
    } catch (e) {
      console.error(e);
    }
  };

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    try {
      const res = await fetch('/api/v1/extension/generate-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newKeyName.trim() }),
      });
      const data = await res.json();
      if (data.key) {
        setKeys([...keys, data.key]);
        setNewKeyName('');
        setIsCreatingKey(false);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCopy = (key: string, id: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  const formatBytes = (bytes: number) => {
    if (!bytes) return '0 MB';
    const mb = bytes / (1024 * 1024);
    if (mb < 1000) return `${mb.toFixed(2)} MB`;
    return `${(mb / 1024).toFixed(2)} GB`;
  };

  const formatMinutes = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const hours = Math.floor(mins / 60);
    if (hours > 0) return `${hours} hr ${mins % 60} min`;
    return `${mins} min`;
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#fafafa]">Cloud Storage & System</h1>
          <p className="text-xs text-[#a1a1aa] mt-0.5">
            Self-hosted media storage node, HTTP 206 streaming engine and authorization keys
          </p>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-4 space-y-1">
          <span className="text-[10px] font-bold text-[#52525b] uppercase tracking-wider flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-[#f27d26]" />
            Total Storage
          </span>
          <p className="text-2xl font-bold text-[#fafafa] font-mono">
            {formatBytes(stats?.totalStorageBytes || 0)}
          </p>
          <p className="text-[11px] text-[#a1a1aa]">Local FS / S3 Compatible</p>
        </div>

        <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-4 space-y-1">
          <span className="text-[10px] font-bold text-[#52525b] uppercase tracking-wider flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-[#f27d26]" />
            Media Tracks
          </span>
          <p className="text-2xl font-bold text-[#fafafa] font-mono">{stats?.totalTracks || 0}</p>
          <p className="text-[11px] text-[#a1a1aa]">In private database</p>
        </div>

        <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-4 space-y-1">
          <span className="text-[10px] font-bold text-[#52525b] uppercase tracking-wider flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            Total Playtime
          </span>
          <p className="text-2xl font-bold text-[#fafafa] font-mono">
            {formatMinutes(stats?.totalDurationSeconds || 0)}
          </p>
          <p className="text-[11px] text-[#a1a1aa]">Audio catalog duration</p>
        </div>

        <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-4 space-y-1">
          <span className="text-[10px] font-bold text-[#52525b] uppercase tracking-wider flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5 text-[#f27d26]" />
            Streaming Protocol
          </span>
          <p className="text-xl font-bold text-[#fafafa] font-mono">RFC 7233</p>
          <p className="text-[11px] text-emerald-400 font-medium">HTTP 206 Range Seeking</p>
        </div>
      </div>

      {/* Breakdown by Format & Sources */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#fafafa]">Audio Codecs & Formats</h3>
          <div className="space-y-2">
            {Object.entries(stats?.formatDistribution || { wav: 4 }).map(([fmt, count]) => (
              <div key={fmt} className="flex items-center justify-between text-xs">
                <span className="uppercase font-mono font-semibold text-[#f27d26]">{fmt}</span>
                <span className="text-[#a1a1aa] font-mono">{count} tracks</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#fafafa]">Ingestion Origin Sources</h3>
          <div className="space-y-2">
            {Object.entries(stats?.sourceDistribution || {}).map(([src, count]) => (
              <div key={src} className="flex items-center justify-between text-xs">
                <span className="text-[#fafafa] capitalize">
                  {src.replace('extension_', '').replace('manual_', '')}
                </span>
                <span className="text-[#a1a1aa] font-mono">{count} tracks</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Extension API Key Management */}
      <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#fafafa] flex items-center gap-2">
              <Key className="w-4 h-4 text-[#f27d26]" />
              Ingestion API Bearer Tokens
            </h3>
            <p className="text-xs text-[#a1a1aa] mt-0.5">
              Tokens used by the browser extension to authorize <code className="text-[#f27d26]">POST /api/v1/extension/ingest</code>
            </p>
          </div>
          <button
            onClick={() => setIsCreatingKey(!isCreatingKey)}
            className="px-3 py-1.5 rounded-md bg-[#27272a] hover:bg-[#3f3f46] text-[#fafafa] text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Token
          </button>
        </div>

        {isCreatingKey && (
          <form onSubmit={handleGenerateKey} className="flex items-center gap-2 pt-2">
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="e.g. Work Laptop Chrome"
              required
              className="flex-1 bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#f27d26]"
            />
            <button
              type="submit"
              className="px-4 py-1.5 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-xs"
            >
              Generate
            </button>
          </form>
        )}

        <div className="space-y-2">
          {keys.map((k) => (
            <div
              key={k.id}
              className="flex items-center justify-between p-3 rounded-lg bg-[#09090b] border border-[#27272a] text-xs"
            >
              <div className="space-y-0.5">
                <span className="font-semibold text-[#fafafa]">{k.name}</span>
                <p className="font-mono text-[11px] text-[#f27d26]">{k.key}</p>
              </div>
              <button
                onClick={() => handleCopy(k.key, k.id)}
                className="p-1.5 rounded bg-[#18181b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-white transition-colors border border-[#27272a]"
                title="Copy Token"
              >
                {copiedKeyId === k.id ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
