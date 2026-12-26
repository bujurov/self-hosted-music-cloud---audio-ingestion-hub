import React from 'react';
import { Share2, Link2 } from 'lucide-react';

export const SharedLinksView: React.FC = () => {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#fafafa]">Public Shared Links</h1>
          <p className="text-xs text-[#a1a1aa] mt-0.5">
            Active tokens allowing external streaming without login credentials
          </p>
        </div>
      </div>

      <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3 p-4 rounded-lg bg-[#09090b] border border-[#27272a] text-xs text-[#a1a1aa]">
          <Link2 className="w-5 h-5 text-[#f27d26] flex-shrink-0" />
          <p>
            You can share any track or playlist directly by clicking the <strong className="text-white">Share</strong> icon on
            any track row or playlist. Each link features full HTTP Range seeking support and can be
            configured to expire after 1 hour, 24 hours, or 7 days.
          </p>
        </div>

        <div className="text-center py-12 text-[#52525b] space-y-2">
          <Share2 className="w-8 h-8 mx-auto opacity-40 text-[#f27d26]" />
          <p className="text-sm font-semibold text-[#fafafa]">Instant Public Playback</p>
          <p className="text-xs text-[#a1a1aa] max-w-md mx-auto">
            Shared links render in a standalone, mobile-friendly audio player with Range streaming.
            Try generating one from the track table!
          </p>
        </div>
      </div>
    </div>
  );
};
