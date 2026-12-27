import { Info } from 'lucide-react';

interface ExtensionGuidePanelProps { activeTab: 'simulator' | 'guide' | 'code' }

export function ExtensionGuidePanel({ activeTab }: ExtensionGuidePanelProps) {
  if (activeTab !== 'guide') return null;
  return (
    <div className="rounded-xl border border-[#27272a] bg-[#18181b] p-5 sm:p-6 space-y-5">
      <div>
        <h3 className="text-base font-bold text-[#fafafa]">Install the extension</h3>
        <p className="mt-1 text-xs text-[#a1a1aa]">Works in Chrome, Edge, Brave, and other Chromium browsers.</p>
      </div>
      <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <li className="rounded-lg border border-[#27272a] bg-[#09090b] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#f27d26]">1 · Download</span>
          <p className="mt-2 text-xs leading-relaxed text-[#a1a1aa]">Download the ZIP above and extract it. Or save the folder directly.</p>
        </li>
        <li className="rounded-lg border border-[#27272a] bg-[#09090b] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#f27d26]">2 · Open extensions</span>
          <p className="mt-2 text-xs text-[#a1a1aa]">Open this address and turn on <strong className="text-white">Developer mode</strong>.</p>
          <code className="mt-2 block rounded border border-[#27272a] bg-[#18181b] px-2 py-1 text-xs text-[#f27d26]">chrome://extensions</code>
        </li>
        <li className="rounded-lg border border-[#27272a] bg-[#09090b] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#f27d26]">3 · Add folder</span>
          <p className="mt-2 text-xs leading-relaxed text-[#a1a1aa]">Choose <strong className="text-white">Load unpacked</strong> and select the extracted folder.</p>
        </li>
      </ol>
      <div className="rounded-lg border border-[#27272a] bg-[#09090b] p-4">
        <h4 className="flex items-center gap-2 text-xs font-semibold text-[#fafafa]"><Info className="h-4 w-4 text-[#f27d26]" />Connect and save</h4>
        <p className="mt-2 text-xs leading-relaxed text-[#a1a1aa]">Open AuraCloud, check the prefilled server URL and API key, then save settings. Start a track on a supported music site and choose <strong className="text-[#f27d26]">Save to AuraCloud</strong>.</p>
      </div>
    </div>
  );
}
