import type { DetectedTrack } from './types.ts';

// YouTube Music metadata parser. It never reads the media element URL.
export function detectYoutubeMusicTrack(track: DetectedTrack): void {
  track.source = 'extension_youtube_music';
  try {
    var ytPageUrl = new URL(window.location.href);
    track.youtubeMusicVideoId = ytPageUrl.searchParams.get('v') || '';
    if (!track.youtubeMusicVideoId) {
      var ytPathMatch = ytPageUrl.pathname.match(new RegExp('/watch/([a-zA-Z0-9_-]+)'));
      if (ytPathMatch) track.youtubeMusicVideoId = ytPathMatch[1];
    }
  } catch (e) {}
  if (!track.youtubeMusicVideoId) {
    var ytCanonical = document.querySelector('link[rel="canonical"], meta[property="og:url"]');
    if (ytCanonical) {
      var ytCanonicalUrl = ytCanonical.getAttribute('href') || ytCanonical.getAttribute('content') || '';
      var ytCanonicalMatch = ytCanonicalUrl.match(new RegExp('[?&]v=([a-zA-Z0-9_-]+)'));
      if (ytCanonicalMatch) track.youtubeMusicVideoId = ytCanonicalMatch[1];
    }
  }
  if (!track.youtubeMusicVideoId) {
    var ytVideoEl = document.querySelector('ytmusic-player-bar[video-id], ytmusic-player[video-id]');
    if (ytVideoEl) track.youtubeMusicVideoId = ytVideoEl.getAttribute('video-id') || '';
  }

  var ytPlayerBar = document.querySelector('ytmusic-player-bar');
  var ytTitle = ytPlayerBar && ytPlayerBar.querySelector('.title');
  if (ytTitle && ytTitle.textContent) track.title = ytTitle.textContent.trim();

  var ytByline = ytPlayerBar && ytPlayerBar.querySelector('.byline');
  if (ytByline) {
    var ytCredits = Array.from(ytByline.querySelectorAll('a'))
      .map(function (link) { return (link.textContent || '').trim(); })
      .filter(Boolean);
    if (ytCredits.length > 0) track.artist = ytCredits[0];
    if (ytCredits.length > 1) track.album = ytCredits[ytCredits.length - 1];
  }

  var ytCover = ytPlayerBar && ytPlayerBar.querySelector<HTMLImageElement>('img.image, img');
  if (ytCover) track.coverUrl = ytCover.currentSrc || ytCover.getAttribute('src') || '';

  var ytTimeInfo = ytPlayerBar && ytPlayerBar.querySelector('.time-info');
  var ytTimeText = ytTimeInfo && ytTimeInfo.textContent ? ytTimeInfo.textContent : '';
  var ytTotalTime = ytTimeText.split('/').pop().trim();
  var ytTimeMatch = ytTotalTime.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$/);
  if (ytTimeMatch) {
    track.duration = Number(ytTimeMatch[1] || 0) * 3600 + Number(ytTimeMatch[2]) * 60 + Number(ytTimeMatch[3]);
  }

  if ((!track.title || !track.artist) && navigator.mediaSession && navigator.mediaSession.metadata) {
    var ytMeta = navigator.mediaSession.metadata;
    if (!track.title) track.title = ytMeta.title || '';
    if (!track.artist) track.artist = ytMeta.artist || '';
    if (!track.album) track.album = ytMeta.album || '';
    if (!track.coverUrl && ytMeta.artwork && ytMeta.artwork.length > 0) {
      track.coverUrl = ytMeta.artwork[ytMeta.artwork.length - 1].src;
    }
  }

  if (!track.title) {
    var ytMetaTitle = document.querySelector('meta[property="og:title"]');
    if (ytMetaTitle) track.title = ytMetaTitle.getAttribute('content') || '';
  }
}
