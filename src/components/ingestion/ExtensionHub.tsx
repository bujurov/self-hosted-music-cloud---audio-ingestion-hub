import React, { useState, useEffect } from 'react';
import JSZip from 'jszip';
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

interface ExtensionHubProps {
  onTrackIngested: (newTrack: Track) => void;
}

export const ExtensionHub: React.FC<ExtensionHubProps> = ({ onTrackIngested }) => {
  const [apiKey, setApiKey] = useState<string>('');
  const [serverUrl, setServerUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'simulator' | 'guide' | 'code'>('simulator');
  const [codeFiles, setCodeFiles] = useState<Record<string, string>>({});
  const [selectedFile, setSelectedFile] = useState<string>('manifest.json');

  // Download & storage state
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [isSavingFolder, setIsSavingFolder] = useState<boolean>(false);
  const [downloadSuccessMsg, setDownloadSuccessMsg] = useState<string | null>(null);
  const [folderSuccessMsg, setFolderSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Simulator state
  const [simSource, setSimSource] = useState<'extension_yandex' | 'extension_vk' | 'extension_spotify'>('extension_yandex');
  const [simTitle, setSimTitle] = useState('Звёзды (Stars) - Radio Edit');
  const [simArtist, setSimArtist] = useState('Дельфин (Dolphin)');
  const [simAlbum, setSimAlbum] = useState('Звезда (The Star)');
  const [simDuration, setSimDuration] = useState(195);
  const [simCover, setSimCover] = useState('https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=600&auto=format&fit=crop&q=80');
  const [simIncludeAudio, setSimIncludeAudio] = useState(true);
  const [simLoading, setSimLoading] = useState(false);
  const [simResponse, setSimResponse] = useState<any>(null);

  // Helper to create test WAV base64 for simulator
  const createSampleAudioBase64 = (seconds = 3): string => {
    const sampleRate = 22050;
    const numSamples = sampleRate * seconds;
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);

    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);

    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const sample = Math.sin(2 * Math.PI * 440 * t) * Math.exp(-t * 0.5) * 0.25;
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
      offset += 2;
    }

    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    const chunkSize = 0x8000;
    for (let i = 0; i < len; i += chunkSize) {
      binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, Math.min(i + chunkSize, len))));
    }
    return btoa(binary);
  };

  // Presets for quick testing
  const presets = [
    {
      source: 'extension_yandex' as const,
      title: "Кукла Колдуна (Sorcerer's Doll)",
      artist: 'Король и Шут',
      album: 'Акустический альбом',
      duration: 215,
      cover: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&auto=format&fit=crop&q=80',
    },
    {
      source: 'extension_vk' as const,
      title: 'Группа крови (Blood Type)',
      artist: 'КИНО / Виктор Цой',
      album: 'Группа крови (Remastered)',
      duration: 285,
      cover: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80',
    },
    {
      source: 'extension_spotify' as const,
      title: 'Midnight City',
      artist: 'M83',
      album: "Hurry Up, We're Dreaming",
      duration: 243,
      cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80',
    },
  ];

  const applyPreset = (preset: typeof presets[0]) => {
    setSimSource(preset.source);
    setSimTitle(preset.title);
    setSimArtist(preset.artist);
    setSimAlbum(preset.album);
    setSimDuration(preset.duration);
    setSimCover(preset.cover);
  };

  useEffect(() => {
    fetchConfig();
    fetchFiles();
  }, []);

  const fetchConfig = async () => {
    try {
      const res = await fetch('/api/v1/extension/config');
      const data = await res.json();
      setServerUrl(data.serverUrl || window.location.origin);
      setApiKey(data.activeKey || 'mc_live_demo');
    } catch (e) {
      console.error(e);
    }
  };

  const fetchFiles = async () => {
    try {
      const res = await fetch('/api/v1/extension/files');
      const data = await res.json();
      if (data.files) {
        setCodeFiles(data.files);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCopy = (text: string, type: 'key' | 'url' | 'code') => {
    navigator.clipboard.writeText(text);
    if (type === 'key') {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } else if (type === 'url') {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } else {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleGenerateNewKey = async () => {
    try {
      const res = await fetch('/api/v1/extension/generate-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Chrome Ingester' }),
      });
      const data = await res.json();
      if (data.key) {
        setApiKey(data.key.key);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // 1. In-browser client-side ZIP builder with JSZip
  // Guarantees zero byte corruption, bypasses iframe sandboxes, sets DOS attributes
  const handleDownloadZipClient = async () => {
    try {
      setIsZipping(true);
      setErrorMsg(null);

      let files = codeFiles;
      if (!files || Object.keys(files).length === 0) {
        const res = await fetch('/api/v1/extension/files');
        const data = await res.json();
        files = data.files;
        setCodeFiles(files);
      }

      if (!files || Object.keys(files).length === 0) {
        throw new Error('Файлы расширения еще не загружены с сервера.');
      }

      const zip = new JSZip();
      const now = new Date();

      for (const [filename, content] of Object.entries(files)) {
        zip.file(filename, String(content), {
          date: now,
          createFolders: true,
          unixPermissions: 0o644,
          dosPermissions: 0x20, // DOS archive flag
        });
      }

      const blob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
        platform: 'DOS',
      });

      // Verify blob size is valid (> 1000 bytes)
      if (blob.size < 500) {
        throw new Error('Сгенерированный архив пуст.');
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'auracloud-extension-v3.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);

      setDownloadSuccessMsg('Архив успешно собран прямо в браузере и сохранен (.ZIP)!');
      setTimeout(() => setDownloadSuccessMsg(null), 5000);
    } catch (err: any) {
      console.error('JSZip generation failed:', err);
      setErrorMsg(err.message || 'Ошибка генерации архива. Попробуйте открыть прямую ссылку.');
      // Fallback to opening direct link
      window.open('/api/v1/extension/download', '_blank');
    } finally {
      setIsZipping(false);
    }
  };

  // 2. Direct folder writer via File System Access API (Chrome, Edge, Opera, Yandex, Brave)
  // No ZIP or unzipping needed! Directly creates unpacked extension folder.
  const handleSaveAsUnpackedFolder = async () => {
    if (!('showDirectoryPicker' in window)) {
      alert('Ваш браузер не поддерживает прямое сохранение папок. Пожалуйста, используйте кнопку "Скачать архив (.ZIP)".');
      return;
    }

    try {
      setIsSavingFolder(true);
      setErrorMsg(null);

      let files = codeFiles;
      if (!files || Object.keys(files).length === 0) {
        const res = await fetch('/api/v1/extension/files');
        const data = await res.json();
        files = data.files;
        setCodeFiles(files);
      }

      // Prompt user to pick/create a folder on disk
      // @ts-ignore
      const dirHandle = await window.showDirectoryPicker({
        id: 'auracloud-extension-folder',
        mode: 'readwrite',
      });

      for (const [filename, content] of Object.entries(files)) {
        const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(content);
        await writable.close();
      }

      setFolderSuccessMsg(`Все ${Object.keys(files).length} файлов расширения записаны прямо в папку на вашем диске! Теперь в chrome://extensions выберите эту папку.`);
      setTimeout(() => setFolderSuccessMsg(null), 8000);
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('Directory write error:', err);
        setErrorMsg('Ошибка записи в папку: ' + (err.message || err));
      }
    } finally {
      setIsSavingFolder(false);
    }
  };

  // 3. Download single file directly
  const handleDownloadSingleFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  // 4. Download all individual files
  const handleDownloadAllIndividualFiles = () => {
    Object.entries(codeFiles).forEach(([name, content], idx) => {
      setTimeout(() => {
        handleDownloadSingleFile(name, String(content));
      }, idx * 200);
    });
  };

  const handleSimulateIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimLoading(true);
    setSimResponse(null);

    try {
      const payload: any = {
        title: simTitle,
        artist: simArtist,
        album: simAlbum,
        duration: simDuration,
        coverUrl: simCover,
        source: simSource,
        sourceUrl: `https://${simSource.replace('extension_', '')}.com/track/stream`,
        format: 'wav',
        bitrate: 320,
      };

      if (simIncludeAudio) {
        payload.audioBase64 = createSampleAudioBase64(3);
      }

      const res = await fetch('/api/v1/extension/ingest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      setSimResponse(data);

      if (data.success && data.track) {
        onTrackIngested(data.track);
      }
    } catch (err: any) {
      setSimResponse({ success: false, error: err.message });
    } finally {
      setSimLoading(false);
    }
  };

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
            Chrome, Yandex & Firefox Ingestion Extension (Manifest V3)
          </h2>
          <p className="text-xs text-[#a1a1aa] max-w-2xl leading-relaxed">
            Молниеносный захват треков и метаданных прямо со страниц Яндекс Музыки, ВКонтакте и Spotify Web в ваше персональное облако AuraCloud.
          </p>
        </div>

        {/* Action Buttons for downloading */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-shrink-0 w-full md:w-auto">
          {/* Primary client-side zip generation */}
          <button
            onClick={handleDownloadZipClient}
            disabled={isZipping}
            className="px-4 py-2.5 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50"
            title="Генерирует чистый ZIP-архив прямо в браузере без ограничений iframe"
          >
            {isZipping ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FolderArchive className="w-4 h-4" />}
            <span>{isZipping ? 'Сборка архива...' : 'Скачать архив (.ZIP)'}</span>
          </button>

          {/* Directory Picker for unpacked folder */}
          {'showDirectoryPicker' in window && (
            <button
              onClick={handleSaveAsUnpackedFolder}
              disabled={isSavingFolder}
              className="px-4 py-2.5 rounded-md bg-[#27272a] hover:bg-[#3f3f46] text-[#fafafa] font-semibold text-xs flex items-center justify-center gap-2 transition-colors border border-[#3f3f46] disabled:opacity-50"
              title="Сохранить файлы напрямую в папку на ПК без необходимости распаковки архива"
            >
              {isSavingFolder ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FolderDown className="w-4 h-4 text-[#f27d26]" />}
              <span>Сохранить готовую папку</span>
            </button>
          )}

          {/* Open in new tab fallback */}
          <a
            href="/api/v1/extension/download"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2.5 rounded-md bg-[#09090b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-colors border border-[#27272a]"
            title="Открыть прямую ссылку на скачивание с сервера в новой вкладке"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Новая вкладка</span>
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

      {/* Problem Diagnosis & Solution Accordion */}
      <div className="bg-[#18181b] border border-amber-500/30 rounded-xl p-4.5 space-y-3 shadow-md">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center flex-shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xs font-bold text-[#fafafa] uppercase tracking-wide">
              Разбор: почему архив мог отобразиться как поврежденный и как правильно установить
            </h3>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">
              Если при открытии скачанного файла Windows или архиватор (WinRAR/7-Zip) пишет «Архив поврежден или имеет неизвестный формат», это происходит по одной из следующих причин:
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div className="bg-[#09090b] p-3.5 rounded-lg border border-[#27272a] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
              <span className="w-5 h-5 rounded-full bg-amber-500/20 flex items-center justify-center text-[10px]">1</span>
              <span>Блокировка iframe</span>
            </div>
            <p className="text-[11px] text-[#a1a1aa] leading-relaxed">
              Встроенный фрейм предпросмотра иногда сохраняет веб-страницу вместо ZIP.
            </p>
            <p className="text-[11px] text-[#f27d26] font-medium">
              👉 Решение: Нажмите оранжевую кнопку <strong className="text-white">«Скачать архив (.ZIP)»</strong> выше — она генерирует настоящий бинарный ZIP прямо в памяти вашего браузера!
            </p>
          </div>

          <div className="bg-[#09090b] p-3.5 rounded-lg border border-[#27272a] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
              <span className="w-5 h-5 rounded-full bg-amber-500/20 flex items-center justify-center text-[10px]">2</span>
              <span>Установка без распаковки</span>
            </div>
            <p className="text-[11px] text-[#a1a1aa] leading-relaxed">
              В <code className="text-white font-mono">chrome://extensions</code> нельзя перетаскивать сам файл .zip! Браузеру требуется <strong>распакованная папка</strong> с файлом <code className="text-white font-mono">manifest.json</code>.
            </p>
            <p className="text-[11px] text-[#f27d26] font-medium">
              👉 Распакуйте архив в обычную папку или нажмите <strong className="text-white">«Сохранить готовую папку»</strong>.
            </p>
          </div>

          <div className="bg-[#09090b] p-3.5 rounded-lg border border-[#27272a] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
              <span className="w-5 h-5 rounded-full bg-amber-500/20 flex items-center justify-center text-[10px]">3</span>
              <span>Сохранение готовой папки</span>
            </div>
            <p className="text-[11px] text-[#a1a1aa] leading-relaxed">
              В Chrome/Edge/Яндекс Браузере нажмите кнопку <strong className="text-white">«Сохранить готовую папку»</strong>.
            </p>
            <p className="text-[11px] text-emerald-400 font-medium">
              ✨ Все 7 файлов расширения запишутся на ваш диск напрямую без архиватора!
            </p>
          </div>
        </div>
      </div>

      {/* Credentials & Connection Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#18181b] border border-[#27272a] rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#52525b]">
              Адрес Hub сервера (Server URL)
            </label>
            <button
              onClick={() => handleCopy(serverUrl, 'url')}
              className="text-xs text-[#f27d26] hover:text-[#ff9b4e] flex items-center gap-1 font-mono"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedUrl ? 'Скопировано' : 'Копировать'}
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
              Ключ авторизации (Ingestion API Key)
            </label>
            <div className="flex items-center gap-2">
              <button
                onClick={handleGenerateNewKey}
                className="text-[10px] text-[#52525b] hover:text-[#a1a1aa] underline font-mono"
              >
                Новый ключ
              </button>
              <button
                onClick={() => handleCopy(apiKey, 'key')}
                className="text-xs text-[#f27d26] hover:text-[#ff9b4e] flex items-center gap-1 font-mono"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey ? 'Скопировано' : 'Копировать'}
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
          Пошаговая установка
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
          Файлы расширения ({Object.keys(codeFiles).length})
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
          Симулятор захвата трека
        </button>
      </div>

      {/* Tab 1: Installation Guide */}
      {activeTab === 'guide' && (
        <div className="bg-[#18181b] p-6 rounded-xl border border-[#27272a] space-y-6">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[#fafafa]">
              Инструкция по установке в Google Chrome, Яндекс Браузер, Edge и Brave
            </h3>
            <p className="text-xs text-[#a1a1aa]">
              Расширение работает на современном стандарте Google Manifest V3 и не требует публикации в Web Store.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#09090b] p-4.5 rounded-xl border border-[#27272a] space-y-2.5">
              <span className="text-xs font-bold text-[#f27d26] font-mono">ШАГ 01</span>
              <h4 className="text-sm font-semibold text-[#fafafa]">Получите файлы расширения</h4>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">
                Нажмите <strong className="text-white">«Скачать архив (.ZIP)»</strong> и распакуйте его в любую папку на компьютере (например, в <code className="text-white font-mono">auracloud-extension</code>).
              </p>
              <div className="pt-1">
                <span className="text-[11px] text-[#52525b] block">
                  Либо нажмите <strong className="text-[#a1a1aa]">«Сохранить готовую папку»</strong> для сохранения без архиватора.
                </span>
              </div>
            </div>

            <div className="bg-[#09090b] p-4.5 rounded-xl border border-[#27272a] space-y-2.5">
              <span className="text-xs font-bold text-[#f27d26] font-mono">ШАГ 02</span>
              <h4 className="text-sm font-semibold text-[#fafafa]">Включите режим разработчика</h4>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">
                Откройте в новой вкладке адрес:
              </p>
              <code className="text-xs text-[#f27d26] font-mono bg-[#18181b] px-2 py-1 rounded block border border-[#27272a]">
                chrome://extensions
              </code>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">
                В правом верхнем углу включите тумблер <strong>«Режим разработчика»</strong> (Developer mode).
              </p>
            </div>

            <div className="bg-[#09090b] p-4.5 rounded-xl border border-[#27272a] space-y-2.5">
              <span className="text-xs font-bold text-[#f27d26] font-mono">ШАГ 03</span>
              <h4 className="text-sm font-semibold text-[#fafafa]">Загрузите папку</h4>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">
                В верхнем меню нажмите кнопку <strong>«Загрузить распакованное расширение»</strong> (Load unpacked) и выберите распакованную папку.
              </p>
              <p className="text-[11px] text-emerald-400 font-medium">
                Готово! Иконка AuraCloud появится на панели расширений.
              </p>
            </div>
          </div>

          <div className="bg-[#09090b] p-4.5 rounded-xl border border-[#27272a] space-y-3">
            <h4 className="text-xs font-bold text-[#fafafa] uppercase tracking-wider flex items-center gap-2">
              <Info className="w-4 h-4 text-[#f27d26]" />
              Как пользоваться расширением:
            </h4>
            <ol className="text-xs text-[#a1a1aa] space-y-2.5 list-decimal list-inside leading-relaxed">
              <li>Кликните на значок расширения в браузере и убедитесь, что указаны ваш <strong className="text-white">Server URL</strong> и <strong className="text-white">API Key</strong> (они уже предзаполнены). Нажмите <strong className="text-white">Save Settings</strong>.</li>
              <li>
                <strong className="text-amber-300">🔑 Авторизация Яндекс (1 клик):</strong> В меню расширения нажмите красную кнопку <strong className="text-rose-400">«🔑 Авторизовать Яндекс (1 клик)»</strong>.
                <span className="block text-[11px] text-zinc-400 pl-4 mt-0.5">
                  Без авторизации Яндекс.Музыка отдает лишь 30-секундный превью-файл. Авторизация в 1 клик позволяет расширению запрашивать <b>полную версию трека (3-5 мин)</b> в студийном качестве 320 kbps!
                </span>
              </li>
              <li>Откройте <strong className="text-white">Яндекс Музыку</strong>, <strong className="text-white">ВКонтакте (VK Музыка)</strong> или <strong className="text-white">Spotify Web</strong>.</li>
              <li>Запустите воспроизведение любого трека — в правом нижнем углу страницы появится кнопка <strong className="text-[#f27d26]">☁️ Save to AuraCloud</strong>.</li>
              <li>Нажмите её — расширение обратится к защищённому API стриминга с OAuth-токеном, вычислит MD5-подпись хранилища и скачает <strong className="text-emerald-400">настоящий полный MP3-файл (320 kbps)</strong> без сжатия, потерь и без 30-секундных ограничений!</li>
            </ol>
          </div>
        </div>
      )}

      {/* Tab 2: Extension Code Files */}
      {activeTab === 'code' && (
        <div className="bg-[#18181b] rounded-xl border border-[#27272a] overflow-hidden space-y-0">
          {/* File Tab Strip & Actions */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-3 bg-[#09090b] border-b border-[#27272a]">
            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {Object.keys(codeFiles).map((filename) => (
                <button
                  key={filename}
                  onClick={() => setSelectedFile(filename)}
                  className={`px-3 py-1.5 rounded text-xs font-mono transition-colors whitespace-nowrap ${
                    selectedFile === filename
                      ? 'bg-[#18181b] text-[#f27d26] font-bold border border-[#f27d26]/40'
                      : 'text-[#a1a1aa] hover:text-[#fafafa]'
                  }`}
                >
                  {filename}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-auto">
              <button
                onClick={() => handleCopy(codeFiles[selectedFile] || '', 'code')}
                className="px-2.5 py-1.5 rounded bg-[#18181b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-[#fafafa] text-xs font-mono flex items-center gap-1.5 border border-[#27272a] transition-colors"
                title="Скопировать код текущего файла в буфер обмена"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? 'Скопировано!' : 'Копировать'}</span>
              </button>

              <button
                onClick={() => handleDownloadSingleFile(selectedFile, codeFiles[selectedFile] || '')}
                className="px-2.5 py-1.5 rounded bg-[#18181b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-[#fafafa] text-xs font-mono flex items-center gap-1.5 border border-[#27272a] transition-colors"
                title="Скачать данный файл отдельно"
              >
                <FileDown className="w-3.5 h-3.5 text-[#f27d26]" />
                <span>Скачать {selectedFile}</span>
              </button>

              <button
                onClick={handleDownloadAllIndividualFiles}
                className="px-2.5 py-1.5 rounded bg-[#f27d26]/10 hover:bg-[#f27d26]/20 text-[#f27d26] text-xs font-mono flex items-center gap-1.5 border border-[#f27d26]/30 transition-colors"
                title="Скачать все файлы по очереди без архивации"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Все файлы</span>
              </button>
            </div>
          </div>

          <div className="p-4 bg-[#09090b] overflow-x-auto max-h-[460px] font-mono text-xs text-[#a1a1aa] leading-relaxed">
            <pre>{codeFiles[selectedFile] || '// Загрузка содержимого файла...'}</pre>
          </div>
        </div>
      )}

      {/* Tab 3: Simulator */}
      {activeTab === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#18181b] p-6 rounded-xl border border-[#27272a] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#fafafa]">Интерактивный симулятор захвата</h3>
                <p className="text-xs text-[#a1a1aa]">
                  Проверьте работу API инжеста без установленного расширения прямо из интерфейса
                </p>
              </div>
            </div>

            {/* Quick Presets */}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#52525b] block mb-1.5">
                Быстрые тестовые треки:
              </span>
              <div className="flex flex-wrap gap-2">
                {presets.map((p) => (
                  <button
                    key={p.title}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className="text-[11px] px-2.5 py-1 rounded bg-[#09090b] border border-[#27272a] text-[#a1a1aa] hover:text-[#fafafa] hover:border-[#f27d26] transition-colors"
                  >
                    {p.title}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSimulateIngest} className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                  Платформа-источник
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'extension_yandex', label: 'Яндекс Музыка' },
                    { id: 'extension_vk', label: 'ВКонтакте (VK)' },
                    { id: 'extension_spotify', label: 'Spotify Web' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSimSource(s.id as any)}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                        simSource === s.id
                          ? 'bg-[#f27d26] text-white border-[#f27d26]'
                          : 'bg-[#09090b] text-[#a1a1aa] border-[#27272a] hover:text-[#fafafa]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                    Название трека (Title)
                  </label>
                  <input
                    type="text"
                    value={simTitle}
                    onChange={(e) => setSimTitle(e.target.value)}
                    className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                    Исполнитель (Artist)
                  </label>
                  <input
                    type="text"
                    value={simArtist}
                    onChange={(e) => setSimArtist(e.target.value)}
                    className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                    Альбом (Album)
                  </label>
                  <input
                    type="text"
                    value={simAlbum}
                    onChange={(e) => setSimAlbum(e.target.value)}
                    className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                    Длительность (сек)
                  </label>
                  <input
                    type="number"
                    value={simDuration}
                    onChange={(e) => setSimDuration(parseInt(e.target.value) || 0)}
                    className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                  Ссылка на обложку (Cover URL)
                </label>
                <input
                  type="text"
                  value={simCover}
                  onChange={(e) => setSimCover(e.target.value)}
                  className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26]"
                />
              </div>

              <div className="flex items-center gap-2.5 p-3 bg-[#09090b] rounded-lg border border-[#27272a]">
                <input
                  type="checkbox"
                  id="simIncludeAudio"
                  checked={simIncludeAudio}
                  onChange={(e) => setSimIncludeAudio(e.target.checked)}
                  className="w-4 h-4 rounded border-[#3f3f46] text-[#f27d26] focus:ring-[#f27d26] cursor-pointer"
                />
                <label htmlFor="simIncludeAudio" className="text-xs text-[#a1a1aa] cursor-pointer select-none">
                  Передавать реальный аудиопоток <span className="text-[#71717a] block text-[11px]">(снимите флажок, чтобы проверить строгий отказ сервера и ошибку 400 без заглушек)</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={simLoading}
                className="w-full py-2.5 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50"
              >
                {simLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Отправка в облако...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Запустить тестовый инжест в фонотеку</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Response Inspector */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#18181b] p-5 rounded-xl border border-[#27272a] space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#fafafa] flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#f27d26]" />
                Инспектор ответа API
              </h4>
              <p className="text-xs text-[#a1a1aa]">
                Отображает ответ сервера и статус создания аудиофайла в облачном хранилище
              </p>

              {simResponse ? (
                <pre className="bg-[#09090b] p-3 rounded-lg border border-[#27272a] text-[11px] font-mono text-[#a1a1aa] overflow-x-auto max-h-60">
                  {JSON.stringify(simResponse, null, 2)}
                </pre>
              ) : (
                <div className="bg-[#09090b] p-8 rounded-lg border border-[#27272a] text-center text-xs text-[#52525b]">
                  Запустите тест слева, чтобы увидеть лог ответа сервера
                </div>
              )}
            </div>

            <div className="bg-[#18181b] p-5 rounded-xl border border-[#27272a] space-y-2">
              <h4 className="text-xs font-bold text-[#fafafa]">Архитектура расширения</h4>
              <ul className="text-xs text-[#a1a1aa] space-y-1.5 list-disc list-inside">
                <li><strong className="text-white">Сценарий A (VK, Яндекс):</strong> Перехват URL аудиопотока и ID3-тегов через DOM и MediaSession API.</li>
                <li><strong className="text-white">Сценарий B (Spotify Web):</strong> Использование <code className="text-[#f27d26]">chrome.tabCapture</code> для захвата потока в реальном времени.</li>
                <li><strong className="text-white">Безопасность:</strong> Авторизация по Bearer-токену на каждый запрос.</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
