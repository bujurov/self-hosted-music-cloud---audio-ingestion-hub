import { VK_TRACK_ATTRIBUTE, YANDEX_TRACK_ATTRIBUTE } from '../shared/attributes.ts';
import { detectSpotifyTrack } from './spotify.ts';
import { createBaseTrack, type DetectedTrack } from './types.ts';
import { detectVkTrack } from './vk.ts';
import { detectYandexTrack } from './yandex.ts';
import { detectYoutubeMusicTrack } from './youtubeMusic.ts';

export function detectCurrentTrack(): DetectedTrack {
  const host = window.location.hostname;
  const track = createBaseTrack();

  // 1. Force sync and read from MAIN world bridge (data-auracloud-yandex-track & data-auracloud-vk-track)
  try {
    window.dispatchEvent(new CustomEvent('AURACLOUD_FORCE_SYNC'));
    var rawBridge = document.documentElement.getAttribute(YANDEX_TRACK_ATTRIBUTE);
    if (rawBridge) {
      var extData = JSON.parse(rawBridge);
      if (extData.id) track.yandexTrackId = String(extData.id);
      if (extData.title && !track.title) track.title = extData.title;
      if (extData.artist && !track.artist) track.artist = extData.artist;
      if (extData.album && !track.album) track.album = extData.album;
      if (extData.coverUrl && !track.coverUrl) track.coverUrl = extData.coverUrl;
      if (extData.duration && !track.duration) track.duration = extData.duration;
      if (track.yandexTrackId) track.source = 'extension_yandex';
    }

    var rawVk = document.documentElement.getAttribute(VK_TRACK_ATTRIBUTE);
    if (rawVk) {
      var vkData = JSON.parse(rawVk);
      if (vkData.title && !track.title) track.title = vkData.title;
      if (vkData.artist && !track.artist) track.artist = vkData.artist;
      if (vkData.duration && !track.duration) track.duration = Number(vkData.duration);
      if (vkData.coverUrl && !track.coverUrl) track.coverUrl = vkData.coverUrl;
      if (vkData.streamUrl && vkData.streamUrl.startsWith('http') && !track.audioStreamUrl) {
        track.audioStreamUrl = vkData.streamUrl;
      } else if (vkData.url && vkData.url.startsWith('http') && !track.audioStreamUrl) {
        track.audioStreamUrl = vkData.url;
      }
      if (track.title || track.audioStreamUrl) track.source = 'extension_vk';
    }
  } catch (e) {}

  // 2. Check MediaSession API
  if ((!track.title || !track.artist) && navigator.mediaSession && navigator.mediaSession.metadata) {
    const meta = navigator.mediaSession.metadata;
    if (!track.title) track.title = meta.title || '';
    if (!track.artist) track.artist = meta.artist || '';
    if (!track.album) track.album = meta.album || '';
    if (!track.coverUrl && meta.artwork && meta.artwork.length > 0) {
      track.coverUrl = meta.artwork[meta.artwork.length - 1].src;
    }
  }

  // 3. Platform-specific DOM & page-state parsers
  if (host.includes('music.yandex')) {
    detectYandexTrack(track);
  } else if (host.includes('vk.com') || host.includes('vk.ru')) {
    detectVkTrack(track);
  } else if (host.includes('spotify.com')) {
    detectSpotifyTrack(track);
  } else if (host === 'music.youtube.com') {
    detectYoutubeMusicTrack(track);
  }

  // 4. Inspect direct audio elements only on Yandex and VK pages.
  if (host.includes('yandex.') || host.includes('vk.')) {
    var audioTags = document.querySelectorAll('audio');
    for (var k = 0; k < audioTags.length; k++) {
      var a = audioTags[k];
      if (!a.paused || a.currentTime > 0) {
        if (a.duration && !isNaN(a.duration) && track.duration === 0) {
          if (a.duration > 35) track.duration = Math.round(a.duration);
        }
        if (a.currentSrc && a.currentSrc.startsWith('http') && !track.audioStreamUrl) {
          var isSnippet = a.currentSrc.includes('p.scdn.co') ||
                          a.currentSrc.includes('mp3-preview') ||
                          a.currentSrc.includes('snippet') ||
                          a.currentSrc.includes('preview') ||
                          (a.duration && a.duration <= 35);
          if (!isSnippet) {
            track.audioStreamUrl = a.currentSrc;
          }
        }
        break;
      }
    }
  }

  return track;
}
