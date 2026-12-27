import React, { useEffect, useState } from 'react';
import { Clock, ExternalLink, Link2, Share2, Trash2 } from 'lucide-react';
import { ShareLink } from '../../types';

interface SharedLinksViewProps {
  authToken: string | null;
  showToast: (message: string) => void;
}

export const SharedLinksView: React.FC<SharedLinksViewProps> = ({ authToken, showToast }) => {
  const [shares, setShares] = useState<ShareLink[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadShares = async () => {
      setIsLoading(true);
      try {
        const response = await fetch('/api/v1/shares', {
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        });
        if (!response.headers.get('content-type')?.includes('application/json')) {
          throw new Error(`Shared links API returned ${response.status} without JSON. Restart the server and reload.`);
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load shared links');
        if (active) setShares(data.shares || []);
      } catch (error) {
        if (active) showToast(error instanceof Error ? error.message : 'Could not load shared links');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void loadShares();
    return () => { active = false; };
  }, [authToken, showToast]);

  const revokeShare = async (share: ShareLink) => {
    try {
      const response = await fetch(`/api/v1/shares/${share.id}`, {
        method: 'DELETE',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      if (!response.ok) throw new Error('Could not revoke this link');
      setShares((current) => current.filter((item) => item.id !== share.id));
      showToast('Shared link revoked');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not revoke this link');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[#fafafa]">Public Shared Links</h1>
        <p className="text-xs text-[#a1a1aa] mt-0.5">Manage links you created for tracks and playlists</p>
      </div>

      <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3 p-4 rounded-lg bg-[#09090b] border border-[#27272a] text-xs text-[#a1a1aa]">
          <Link2 className="w-5 h-5 text-[#f27d26] flex-shrink-0" />
          <p>Links allow public streaming until their expiration time. Revoke a link here to disable it immediately.</p>
        </div>

        {isLoading ? <p className="text-center py-8 text-sm text-[#71717a]">Loading shared links...</p> : shares.length ? (
          <div className="divide-y divide-[#27272a]">
            {shares.map((share) => {
              const expired = Boolean(share.expiresAt && new Date(share.expiresAt).getTime() <= Date.now());
              const url = `${window.location.origin}/?share=${encodeURIComponent(share.token)}`;
              return (
                <div key={share.id} className="flex flex-col sm:flex-row sm:items-center gap-3 py-4 first:pt-1">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#fafafa] truncate">{share.title}</span>
                      <span className="text-[10px] uppercase text-[#f27d26]">{share.type}</span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[#71717a]">
                      <Clock className="w-3 h-3" />
                      <span>{expired ? 'Expired' : share.expiresAt ? `Expires ${new Date(share.expiresAt).toLocaleString()}` : 'Never expires'}</span>
                      <span>·</span><span>{share.accessCount} opens</span>
                    </div>
                    <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 mt-1 text-[11px] text-[#a1a1aa] hover:text-[#f27d26] truncate max-w-full">
                      {url}<ExternalLink className="w-3 h-3 flex-shrink-0" />
                    </a>
                  </div>
                  <button onClick={() => void revokeShare(share)} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs text-[#f87171] hover:bg-red-500/10 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" /> Revoke
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-10 text-[#52525b] space-y-2">
            <Share2 className="w-8 h-8 mx-auto opacity-40 text-[#f27d26]" />
            <p className="text-sm font-semibold text-[#fafafa]">No shared links yet</p>
            <p className="text-xs text-[#a1a1aa]">Use the Share action on a track or playlist to create one.</p>
          </div>
        )}
      </div>
    </div>
  );
};
