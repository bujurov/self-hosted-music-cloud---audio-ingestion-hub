import { ChangeEvent, DragEvent, FormEvent, useRef, useState } from 'react';
import { Track } from '../types';

interface UploadControllerOptions { onClose: () => void; onTrackUploaded: (track: Track) => void }

export function useUploadController({ onClose, onTrackUploaded }: UploadControllerOptions) {
  const [dragActive, setDragActive] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [genre, setGenre] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [duration, setDuration] = useState(180);
  const [bitrate, setBitrate] = useState(320);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const processAudioFile = (file: File) => {
    setAudioFile(file); setErrorMsg(null);
    const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
    if (nameWithoutExt.includes(' - ')) {
      const [fileArtist, ...titleParts] = nameWithoutExt.split(' - ');
      setArtist(fileArtist.trim()); setTitle(titleParts.join(' - ').trim());
    } else { setTitle(nameWithoutExt); setArtist('Private Audio'); }
    setAlbum('Master Library');
    try {
      const audioUrl = URL.createObjectURL(file);
      const audio = new Audio(); audio.src = audioUrl;
      audio.onloadedmetadata = () => {
        if (audio.duration && !Number.isNaN(audio.duration)) setDuration(Math.round(audio.duration));
        URL.revokeObjectURL(audioUrl);
      };
    } catch { setDuration(180); }
  };

  const handleDrag = (event: DragEvent) => {
    event.preventDefault(); event.stopPropagation();
    if (event.type === 'dragenter' || event.type === 'dragover') setDragActive(true);
    else if (event.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault(); event.stopPropagation(); setDragActive(false);
    const file = event.dataTransfer.files[0];
    if (!file) return;
    const validExtensions = ['.mp3', '.flac', '.m4a', '.ogg', '.wav'];
    if (validExtensions.some((extension) => file.name.toLowerCase().endsWith(extension))) processAudioFile(file);
    else setErrorMsg('Please upload a valid audio file (.mp3, .flac, .m4a, .ogg, .wav)');
  };

  const handleCoverSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!audioFile) { setErrorMsg('Please select an audio file to upload'); return; }
    setIsUploading(true); setUploadProgress(20); setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('audio', audioFile);
      if (coverFile) formData.append('cover', coverFile);
      formData.append('title', title || audioFile.name);
      formData.append('artist', artist || 'Unknown Artist');
      formData.append('album', album || 'Single');
      formData.append('genre', genre || 'Music');
      formData.append('year', String(year));
      formData.append('duration', String(duration));
      formData.append('bitrate', String(bitrate));
      setUploadProgress(50);
      const token = localStorage.getItem('auracloud_token');
      const response = await fetch('/api/v1/tracks/upload', {
        method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: formData,
      });
      setUploadProgress(90);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }
      const data = await response.json();
      setUploadProgress(100);
      if (data.track) { onTrackUploaded(data.track as Track); onClose(); }
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Failed to upload audio');
    } finally { setIsUploading(false); }
  };

  return { dragActive, audioFile, coverFile, coverPreview, title, artist, album, genre, year, duration,
    bitrate, isUploading, uploadProgress, errorMsg, audioInputRef, coverInputRef,
    setTitle, setArtist, setAlbum, setGenre, setYear, setDuration, setBitrate,
    setAudioFile, processAudioFile, handleDrag, handleDrop, handleCoverSelect, handleSubmit };
}
