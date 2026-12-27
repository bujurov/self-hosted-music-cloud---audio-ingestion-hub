import React, { useState } from 'react';
import { useExtensionAssets } from '../../hooks/useExtensionAssets';
import { useExtensionSimulator } from '../../hooks/useExtensionSimulator';
import {
  Download,
  Key,
  Copy,
  Check,
  Send,
  Radio,
  FileCode,
  ShieldCheck,
  ExternalLink,
  Terminal,
  RefreshCw,
  FolderDown,
  FolderArchive,
  AlertTriangle,
  CheckCircle2,
  FileDown,
  Info,
} from 'lucide-react';
import { Track } from '../../types';
import { ExtensionSimulatorPanel } from './ExtensionSimulatorPanel';
import { ExtensionGuidePanel } from './ExtensionGuidePanel';
import { ExtensionCodePanel } from './ExtensionCodePanel';
import { Confirm } from '../common/Confirm';

interface ExtensionHubProps {
  onTrackIngested: (newTrack: Track) => void;
}

export const ExtensionHub: React.FC<ExtensionHubProps> = ({ onTrackIngested }) => {
  const [activeTab, setActiveTab] = useState<'simulator' | 'guide' | 'code'>('simulator');
  const assets = useExtensionAssets();
  const { apiKey, serverUrl, copiedKey, copiedUrl, copiedCode, codeFiles, selectedFile, setSelectedFile,
    isZipping, isSavingFolder, downloadSuccessMsg, folderSuccessMsg, errorMsg, noticeMsg, setNoticeMsg, handleCopy,
    handleGenerateNewKey, handleDownloadZipClient, handleSaveAsUnpackedFolder,
    handleDownloadSingleFile, handleDownloadAllIndividualFiles } = assets;  const simulator = useExtensionSimulator(apiKey, onTrackIngested);
  const { source: simSource, setSource: setSimSource, title: simTitle, setTitle: setSimTitle,
    artist: simArtist, setArtist: setSimArtist, album: simAlbum, setAlbum: setSimAlbum,
    duration: simDuration, setDuration: setSimDuration, cover: simCover, setCover: setSimCover,
    includeAudio: simIncludeAudio, setIncludeAudio: setSimIncludeAudio, isLoading: simLoading,
    response: simResponse, presets, applyPreset, submit: handleSimulateIngest } = simulator;
  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header Banner */}
      <div className="bg-[#18181b] p-6 rounded-xl border border-[#27272a] shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#f27d26] animate-pulse" />
            <span className="text-[10px] uppercase font-bold tracking-widest text-[#f27d26]">
              Browser Ingestion Plugin
            </span>
          </div>
          <h2 className="text-2xl font-bold text-[#fafafa] tracking-tight">
            Chromium Browser Extension
          </h2>
          <p className="text-xs text-[#a1a1aa] max-w-2xl leading-relaxed">
            Save tracks and metadata from Yandex Music, VK, Spotify Web, and YouTube Music to your AuraCloud library.
          </p>
        </div>

        {/* Action Buttons for downloading */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-shrink-0 w-full md:w-auto">
          {/* Primary client-side zip generation */}
          <button
            onClick={handleDownloadZipClient}
            disabled={isZipping}
            className="px-4 py-2.5 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50"
            title="Create and download the extension ZIP"
          >
            {isZipping ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FolderArchive className="w-4 h-4" />}
            <span>{isZipping ? 'Creating archive...' : 'Download ZIP'}</span>
          </button>

          {/* Directory Picker for unpacked folder */}
          {'showDirectoryPicker' in window && (
            <button
              onClick={handleSaveAsUnpackedFolder}
              disabled={isSavingFolder}
              className="px-4 py-2.5 rounded-md bg-[#27272a] hover:bg-[#3f3f46] text-[#fafafa] font-semibold text-xs flex items-center justify-center gap-2 transition-colors border border-[#3f3f46] disabled:opacity-50"
              title="Save extension files directly to a folder"
            >
              {isSavingFolder ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FolderDown className="w-4 h-4 text-[#f27d26]" />}
              <span>Save folder</span>
            </button>
          )}

          {/* Open in new tab fallback */}
          <a
            href="/api/v1/extension/download"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2.5 rounded-md bg-[#09090b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-colors border border-[#27272a]"
            title="Open the direct download link in a new tab"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Open link</span>
          </a>
        </div>
      </div>

      {/* Success / Error Banners */}
      {downloadSuccessMsg && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-3.5 rounded-lg text-xs flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{downloadSuccessMsg}</span>
        </div>
      )}

      {folderSuccessMsg && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-3.5 rounded-lg text-xs flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{folderSuccessMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3.5 rounded-lg text-xs flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      <Confirm open={Boolean(noticeMsg)} tone="info" title="Folder download unavailable" message={noticeMsg || ''} onCancel={() => setNoticeMsg(null)} onConfirm={() => setNoticeMsg(null)} />

      {/* Credentials & Connection Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#52525b]">
              Server URL
            </label>
            <button
              onClick={() => handleCopy(serverUrl, 'url')}
              className="text-xs text-[#f27d26] hover:text-[#ff9b4e] flex items-center gap-1 font-mono"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedUrl ? 'Copied' : 'Copy'}
            </button>
          </div>
          <input
            type="text"
            readOnly
            value={serverUrl}
            className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs font-mono text-[#fafafa]"
          />
        </div>

        <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#52525b] flex items-center gap-1.5">
              <Key className="w-3 h-3 text-[#f27d26]" />
              Ingestion API key
            </label>
            <div className="flex items-center gap-2">
              <button
                onClick={handleGenerateNewKey}
                className="text-[10px] text-[#52525b] hover:text-[#a1a1aa] underline font-mono"
              >
                New key
              </button>
              <button
                onClick={() => handleCopy(apiKey, 'key')}
                className="text-xs text-[#f27d26] hover:text-[#ff9b4e] flex items-center gap-1 font-mono"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
          <input
            type="text"
            readOnly
            value={apiKey}
            className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs font-mono text-[#f27d26]"
          />
        </div>
      </div>

      {/* Tabs Selection */}
      <div className="flex items-center gap-2 border-b border-[#27272a] pb-2">
        <button
          onClick={() => setActiveTab('guide')}
          className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors flex items-center gap-2 ${
            activeTab === 'guide'
              ? 'bg-[#27272a] text-[#fafafa]'
              : 'text-[#a1a1aa] hover:text-[#fafafa]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-[#f27d26]" />
          Install guide
        </button>
        <button
          onClick={() => setActiveTab('code')}
          className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors flex items-center gap-2 ${
            activeTab === 'code'
              ? 'bg-[#27272a] text-[#fafafa]'
              : 'text-[#a1a1aa] hover:text-[#fafafa]'
          }`}
        >
          <FileCode className="w-3.5 h-3.5 text-[#f27d26]" />
          Extension files ({Object.keys(codeFiles).length})
        </button>
        <button
          onClick={() => setActiveTab('simulator')}
          className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors flex items-center gap-2 ${
            activeTab === 'simulator'
              ? 'bg-[#27272a] text-[#fafafa]'
              : 'text-[#a1a1aa] hover:text-[#fafafa]'
          }`}
        >
          <Radio className="w-3.5 h-3.5 text-[#f27d26]" />
          Ingestion simulator
        </button>
      </div>

      <ExtensionGuidePanel activeTab={activeTab} />
      <ExtensionCodePanel activeTab={activeTab} codeFiles={codeFiles} selectedFile={selectedFile} copiedCode={copiedCode} onSelectFile={setSelectedFile} onCopyCode={(text) => handleCopy(text, 'code')} onDownloadFile={handleDownloadSingleFile} onDownloadAll={handleDownloadAllIndividualFiles} />
      {/* Tab 3: Simulator */}
      <ExtensionSimulatorPanel activeTab={activeTab} simSource={simSource} simTitle={simTitle} simArtist={simArtist} simAlbum={simAlbum} simDuration={simDuration} simCover={simCover} simIncludeAudio={simIncludeAudio} simLoading={simLoading} simResponse={simResponse} presets={presets} applyPreset={applyPreset} onSourceChange={setSimSource} onTitleChange={setSimTitle} onArtistChange={setSimArtist} onAlbumChange={setSimAlbum} onDurationChange={setSimDuration} onCoverChange={setSimCover} onIncludeAudioChange={setSimIncludeAudio} onSubmit={handleSimulateIngest} />
    </div>
  );
};
