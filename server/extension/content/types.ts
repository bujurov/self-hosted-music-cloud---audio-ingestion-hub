export interface DetectedTrack {
  title: string;
  artist: string;
  album: string;
  duration: number;
  coverUrl: string;
  source: string;
  sourceUrl: string;
  audioStreamUrl: string;
  yandexTrackId: string;
  youtubeMusicVideoId: string;
  spotifyTrackId?: string;
  vkAudioId?: string;
  vkOwnerId?: string;
}

export function createBaseTrack(): DetectedTrack {
  return {
    title: '',
    artist: '',
    album: '',
    duration: 0,
    coverUrl: '',
    source: 'web',
    sourceUrl: window.location.href,
    audioStreamUrl: '',
    yandexTrackId: '',
    youtubeMusicVideoId: ''
  };
}
