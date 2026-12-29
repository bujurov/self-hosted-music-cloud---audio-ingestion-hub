export interface IngestPayload {
  title?: string;
  artist?: string;
  album?: string;
  coverUrl?: string;
  duration?: number;
  source?: string;
  sourceUrl?: string;
  audioStreamUrl?: string;
  audioBase64?: string;
  format?: string;
  bitrate?: number;
  yandexTrackId?: string;
  spotifyTrackId?: string;
  youtubeMusicVideoId?: string;
  vkAudioId?: string;
  vkOwnerId?: string;
}

export interface AudioResult {
  audioBase64: string;
  format: string;
  bitrate: number;
  size?: number;
  isFullTrack?: boolean;
  _duration?: number;
}
