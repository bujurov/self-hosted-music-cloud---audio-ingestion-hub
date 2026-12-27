import { useEffect, useState } from 'react';
import JSZip from 'jszip';

type CopyTarget = 'key' | 'url' | 'code';

function extensionFileBlob(filename: string, content: string): Blob {
  if (filename.endsWith('.png')) {
    const bytes = Uint8Array.from(atob(content), char => char.charCodeAt(0));
    return new Blob([bytes], { type: 'image/png' });
  }
  return new Blob([content], { type: filename.endsWith('.svg') ? 'image/svg+xml' : 'text/plain;charset=utf-8' });
}

export function useExtensionAssets() {
  const [apiKey, setApiKey] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [codeFiles, setCodeFiles] = useState<Record<string, string>>({});
  const [selectedFile, setSelectedFile] = useState('manifest.json');
  const [isZipping, setIsZipping] = useState(false);
  const [isSavingFolder, setIsSavingFolder] = useState(false);
  const [downloadSuccessMsg, setDownloadSuccessMsg] = useState<string | null>(null);
  const [folderSuccessMsg, setFolderSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const fetchFiles = async () => {
    try {
      const response = await fetch('/api/v1/extension/files');
      const data = await response.json();
      if (data.files) setCodeFiles(data.files);
    } catch (error) { console.error(error); }
  };

  useEffect(() => {
    fetch('/api/v1/extension/config').then((response) => response.json()).then((data) => {
      setServerUrl(data.serverUrl || window.location.origin);
      setApiKey(data.activeKey || 'mc_live_demo');
    }).catch(console.error);
    void fetchFiles();
  }, []);

  const handleCopy = (text: string, type: CopyTarget) => {
    navigator.clipboard.writeText(text);
    const setters = { key: setCopiedKey, url: setCopiedUrl, code: setCopiedCode };
    setters[type](true);
    window.setTimeout(() => setters[type](false), 2000);
  };

  const handleGenerateNewKey = async () => {
    try {
      const response = await fetch('/api/v1/extension/generate-key', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Chrome Ingester' }),
      });
      const data = await response.json();
      if (data.key) setApiKey(data.key.key);
    } catch (error) { console.error(error); }
  };

  const getFiles = async (): Promise<Record<string, string>> => {
    if (Object.keys(codeFiles).length > 0) return codeFiles;
    const response = await fetch('/api/v1/extension/files');
    const data = await response.json();
    if (!data.files || Object.keys(data.files).length === 0) throw new Error('Extension files are not available on the server yet.');
    setCodeFiles(data.files);
    return data.files as Record<string, string>;
  };

  const handleDownloadZipClient = async () => {
    try {
      setIsZipping(true); setErrorMsg(null);
      const files = await getFiles();
      const zip = new JSZip();
      const now = new Date();
      for (const [filename, content] of Object.entries(files)) {
        zip.file(filename, extensionFileBlob(filename, content), { date: now, createFolders: true, unixPermissions: 0o644, dosPermissions: 0x20 });
      }
      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 }, platform: 'DOS' });
      if (blob.size < 500) throw new Error('The generated archive is empty.');
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = 'auracloud-extension-v3.zip';
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      setDownloadSuccessMsg('Archive created and downloaded.');
      window.setTimeout(() => setDownloadSuccessMsg(null), 5000);
    } catch (error) {
      console.error('JSZip generation failed:', error);
      setErrorMsg(error instanceof Error ? error.message : 'Could not create the archive. Try the direct download link.');
      window.open('/api/v1/extension/download', '_blank');
    } finally { setIsZipping(false); }
  };

  const handleSaveAsUnpackedFolder = async () => {
    const picker = (window as Window & { showDirectoryPicker?: (options: { id: string; mode: 'readwrite' }) => Promise<any> }).showDirectoryPicker;
    if (!picker) {
      setNoticeMsg('This browser cannot save folders directly. Download the ZIP archive instead.');
      return;
    }
    try {
      setIsSavingFolder(true); setErrorMsg(null);
      const files = await getFiles();
      const directory = await picker({ id: 'auracloud-extension-folder', mode: 'readwrite' });
      for (const [filename, content] of Object.entries(files)) {
        const file = await directory.getFileHandle(filename, { create: true });
        const writable = await file.createWritable();
        await writable.write(extensionFileBlob(filename, content)); await writable.close();
      }
      setFolderSuccessMsg(`Saved ${Object.keys(files).length} extension files. Select this folder in chrome://extensions.`);
      window.setTimeout(() => setFolderSuccessMsg(null), 8000);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        console.error('Directory write error:', error);
        setErrorMsg(`Could not save the folder: ${error instanceof Error ? error.message : String(error)}`);
      }
    } finally { setIsSavingFolder(false); }
  };

  const handleDownloadSingleFile = (filename: string, content: string) => {
    const url = URL.createObjectURL(extensionFileBlob(filename, content));
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = filename;
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const handleDownloadAllIndividualFiles = () => {
    Object.entries(codeFiles).forEach(([filename, content], index) => {
      window.setTimeout(() => handleDownloadSingleFile(filename, String(content)), index * 200);
    });
  };

  return { apiKey, serverUrl, copiedKey, copiedUrl, copiedCode, codeFiles, selectedFile, setSelectedFile,
    isZipping, isSavingFolder, downloadSuccessMsg, folderSuccessMsg, errorMsg, noticeMsg, setNoticeMsg, handleCopy,
    handleGenerateNewKey, handleDownloadZipClient, handleSaveAsUnpackedFolder,
    handleDownloadSingleFile, handleDownloadAllIndividualFiles };
}
