import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  X,
  FileAudio,
  AlertCircle,
  Image as ImageIcon,
} from 'lucide-react';
import { Track } from '../../types';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTrackUploaded: (track: Track) => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  onClose,
  onTrackUploaded,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  // Form metadata
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [genre, setGenre] = useState('');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [duration, setDuration] = useState<number>(180);
  const [bitrate, setBitrate] = useState<number>(320);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const processAudioFile = (file: File) => {
    setAudioFile(file);
    setErrorMsg(null);

    const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
    if (nameWithoutExt.includes(' - ')) {
      const parts = nameWithoutExt.split(' - ');
      setArtist(parts[0].trim());
      setTitle(parts.slice(1).join(' - ').trim());
    } else {
      setTitle(nameWithoutExt);
      setArtist('Private Audio');
    }
    setAlbum('Master Library');

    try {
      const audioUrl = URL.createObjectURL(file);
      const audio = new Audio();
      audio.src = audioUrl;
      audio.onloadedmetadata = () => {
        if (audio.duration && !isNaN(audio.duration)) {
          setDuration(Math.round(audio.duration));
        }
        URL.revokeObjectURL(audioUrl);
      };
    } catch {
      setDuration(180);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const validExts = ['.mp3', '.flac', '.m4a', '.ogg', '.wav'];
      const isAudio = validExts.some((ext) => file.name.toLowerCase().endsWith(ext));
      if (isAudio) {
        processAudioFile(file);
      } else {
        setErrorMsg('Please upload a valid audio file (.mp3, .flac, .m4a, .ogg, .wav)');
      }
    }
  };

  const handleCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setCoverFile(file);
      const url = URL.createObjectURL(file);
      setCoverPreview(url);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!audioFile) {
      setErrorMsg('Please select an audio file to upload');
      return;
    }

    setIsUploading(true);
    setUploadProgress(20);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append('audio', audioFile);
      if (coverFile) {
        formData.append('cover', coverFile);
      }
      formData.append('title', title || audioFile.name);
      formData.append('artist', artist || 'Unknown Artist');
      formData.append('album', album || 'Single');
      formData.append('genre', genre || 'Music');
      formData.append('year', String(year));
      formData.append('duration', String(duration));
      formData.append('bitrate', String(bitrate));

      setUploadProgress(50);

      const token = localStorage.getItem('auracloud_token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/v1/tracks/upload', {
        method: 'POST',
        headers,
        body: formData,
      });

      setUploadProgress(90);

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Upload failed');
      }

      const data = await res.json();
      setUploadProgress(100);

      if (data.track) {
        onTrackUploaded(data.track);
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to upload audio');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      id="upload-modal-backdrop"
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-[#18181b] border border-[#27272a] rounded-xl w-full max-w-xl p-6 shadow-2xl space-y-5 relative my-8">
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
              Audio Ingest
            </span>
          </div>
          <h2 className="text-xl font-bold text-[#fafafa] tracking-tight">
            Upload Audio to Private Cloud
          </h2>
          <p className="text-xs text-[#a1a1aa]">
            Drag and drop audio files. Metadata and tags are parsed automatically.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-950/30 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Drag & Drop Area */}
        {!audioFile ? (
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => audioInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 ${
              dragActive
                ? 'border-[#f27d26] bg-[#f27d26]/10'
                : 'border-[#27272a] hover:border-[#52525b] bg-[#09090b]'
            }`}
          >
            <input
              ref={audioInputRef}
              type="file"
              accept=".mp3,.flac,.m4a,.ogg,.wav,audio/*"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  processAudioFile(e.target.files[0]);
                }
              }}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-lg bg-[#18181b] border border-[#27272a] text-[#f27d26] flex items-center justify-center">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#fafafa]">
                Click to browse or drag audio files here
              </p>
              <p className="text-xs text-[#52525b] mt-1 font-mono">
                Supports MP3, FLAC, M4A, OGG, WAV
              </p>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-[#09090b] border border-[#27272a] flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <FileAudio className="w-8 h-8 text-[#f27d26] flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#fafafa] truncate">{audioFile.name}</p>
                <p className="text-xs text-[#52525b] font-mono">
                  {(audioFile.size / (1024 * 1024)).toFixed(2)} MB • {duration}s
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setAudioFile(null);
                setTitle('');
              }}
              className="text-xs text-[#a1a1aa] hover:text-red-400 font-medium"
            >
              Change file
            </button>
          </div>
        )}

        {/* Metadata Editor Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                Track Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#f27d26]"
                placeholder="Track Title"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                Artist
              </label>
              <input
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                required
                className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#f27d26]"
                placeholder="Artist Name"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                Album
              </label>
              <input
                type="text"
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#f27d26]"
                placeholder="Album"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                Genre
              </label>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#f27d26]"
                placeholder="Electronic, Rock..."
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                Release Year
              </label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26] font-mono"
              />
            </div>
          </div>

          {/* Cover Art Upload */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
              Cover Art (Optional)
            </label>
            <div className="flex items-center gap-3">
              {coverPreview ? (
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#27272a] flex-shrink-0">
                  <img src={coverPreview} alt="Cover" className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="w-12 h-12 rounded-lg bg-[#09090b] border border-[#27272a] flex items-center justify-center text-[#52525b] flex-shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
              )}
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                onChange={handleCoverSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="px-3 py-1.5 rounded-md bg-[#27272a] hover:bg-[#3f3f46] text-xs text-[#fafafa] transition-colors"
              >
                {coverFile ? 'Change Cover' : 'Choose Cover Image'}
              </button>
            </div>
          </div>

          {/* Progress bar if uploading */}
          {isUploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[#a1a1aa] font-mono">
                <span>Saving to Storage & Parsing ID3 tags...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-[#27272a] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#f27d26] transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3 border-t border-[#27272a]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md text-xs font-semibold text-[#a1a1aa] hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUploading || !audioFile}
              className="px-5 py-2 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <UploadCloud className="w-4 h-4" />
              {isUploading ? 'Uploading...' : 'Save to Cloud'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
