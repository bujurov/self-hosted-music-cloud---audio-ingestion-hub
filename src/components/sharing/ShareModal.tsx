import React, { useEffect, useState } from 'react';
import {
  Share2,
  X,
  Copy,
  Check,
  Clock,
  Shield,
  ExternalLink,
} from 'lucide-react';
import { Track, Playlist } from '../../types';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  target: { type: 'track'; item: Track } | { type: 'playlist'; item: Playlist } | null;
}

export const ShareModal: React.FC<ShareModalProps> = ({ isOpen, onClose, target }) => {
  const [expiresInHours, setExpiresInHours] = useState<number>(24);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [createdShare, setCreatedShare] = useState<any>(null);

  useEffect(() => {
    if (!isOpen || !target) return;
    setShareUrl('');
    setCreatedShare(null);
    setCopied(false);
  }, [isOpen, target?.type, target?.item.id]);

  if (!isOpen || !target) return null;

  const isTrack = target.type === 'track';
  const itemName = isTrack ? target.item.title : target.item.name;

  const handleGenerateShare = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('auracloud_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/v1/tracks/share', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          type: target.type,
          targetId: target.item.id,
          title: itemName,
          expiresInHours: expiresInHours > 0 ? expiresInHours : null,
        }),
      });
      const data = await res.json();
      if (data.share) {
        setCreatedShare(data.share);
        const fullUrl = `${window.location.origin}/?share=${data.share.token}`;
        setShareUrl(fullUrl);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#18181b] border border-[#27272a] rounded-xl w-full max-w-md p-6 shadow-2xl space-y-5 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#a1a1aa] hover:text-white p-1 rounded-md hover:bg-[#27272a] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[#f27d26]" />
            <span className="text-[10px] uppercase font-bold tracking-widest text-[#f27d26]">
              Private Share
            </span>
          </div>
          <h2 className="text-xl font-bold text-[#fafafa] tracking-tight">
            Share {isTrack ? 'Track' : 'Playlist'}
          </h2>
          <p className="text-xs text-[#a1a1aa] mt-0.5 truncate">
            Generate a secure public stream link for "{itemName}"
          </p>
        </div>

        {!shareUrl ? (
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#f27d26]" />
                Link Expiration
              </label>
              <select
                value={expiresInHours}
                onChange={(e) => setExpiresInHours(Number(e.target.value))}
                className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26]"
              >
                <option value={1}>1 Hour (Temporary preview)</option>
                <option value={24}>24 Hours (Standard)</option>
                <option value={168}>7 Days (Weekly)</option>
                <option value={720}>30 Days (Monthly)</option>
                <option value={0}>No Expiration (Permanent link)</option>
              </select>
            </div>

            <div className="bg-[#09090b] p-3 rounded-lg border border-[#27272a] space-y-1.5 text-xs text-[#a1a1aa]">
              <div className="flex items-center gap-1.5 text-[#fafafa] font-semibold text-xs">
                <Shield className="w-3.5 h-3.5 text-[#f27d26]" />
                Secure Range Audio Proxy
              </div>
              <p className="text-[11px] leading-relaxed">
                Recipients can listen in real-time with full seeking support without needing an account or API token.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md text-xs font-semibold text-[#a1a1aa] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleGenerateShare}
                disabled={isLoading}
                className="px-5 py-2 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-2 shadow-sm transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                {isLoading ? 'Generating...' : 'Create Link'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 animate-fade-in">
            <div className="p-3 bg-[#09090b] border border-[#27272a] rounded-lg space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#52525b] block">
                Public Playback Link
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="w-full bg-[#18181b] border border-[#27272a] rounded px-3 py-1.5 text-xs font-mono text-[#f27d26] truncate"
                />
                <button
                  onClick={handleCopy}
                  className="px-3 py-1.5 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white text-xs font-semibold flex items-center gap-1 flex-shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[#a1a1aa]">
              <span>Expires: {expiresInHours ? `${expiresInHours}h` : 'Never'}</span>
              <a
                href={shareUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#f27d26] hover:underline flex items-center gap-1"
              >
                <span>Test Link in new tab</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={onClose}
                className="px-5 py-2 rounded-md bg-[#27272a] hover:bg-[#3f3f46] text-[#fafafa] font-semibold text-xs"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
