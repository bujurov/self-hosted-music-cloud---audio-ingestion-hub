import { detectCurrentTrack } from './track.ts';
import { brandIcon, showCaptureNotice } from './ui.ts';

// Create floating quick-capture button
export function createFloatingButton(): void {
  if (document.getElementById('auracloud-quick-pill')) return;

  const host = window.location.hostname;
  const pill = document.createElement('div');
  pill.id = 'auracloud-quick-pill';
  pill.innerHTML = `
      <div class="auracloud-pill-inner">
        <span class="auracloud-icon">${brandIcon}</span>
        <span class="auracloud-label">Save to AuraCloud</span>
      </div>
    `;
  document.body.appendChild(pill);

  pill.addEventListener('click', function () {
    window.dispatchEvent(new CustomEvent('AURACLOUD_FORCE_SYNC'));

    setTimeout(function () {
      var track = detectCurrentTrack();
      if (!track.title && !track.yandexTrackId && !track.spotifyTrackId && !track.youtubeMusicVideoId) {
        if (host.includes('spotify.com')) {
          showCaptureNotice(pill, 'Select a track or start playback in Spotify.');
        } else if (host === 'music.youtube.com') {
          showCaptureNotice(pill, 'Select a track or start playback in YouTube Music.');
        } else if (host.includes('vk.com') || host.includes('vk.ru')) {
          showCaptureNotice(pill, 'Start playing a track on VK.');
        } else {
          showCaptureNotice(pill, 'Start playing a track on Yandex Music.');
        }
        return;
      }

      pill.classList.remove('success', 'error');
      pill.classList.add('loading');

      var label = pill.querySelector('.auracloud-label');
      if (track.source === 'extension_yandex' || track.yandexTrackId) {
        label.textContent = '⬇️ Downloading MP3 (320 kbps)...';
      } else if (track.source === 'extension_spotify' || track.spotifyTrackId) {
        label.textContent = '⬇️ Downloading from Spotify...';
      } else if (track.source === 'extension_youtube_music' || track.youtubeMusicVideoId) {
        label.textContent = '⬇️ Downloading from YouTube Music...';
      } else if (track.source === 'extension_vk') {
        label.textContent = '⬇️ Downloading from VK Music...';
      } else {
        label.textContent = '⚡ Capturing audio stream...';
      }

      console.log('[AuraCloud Ingester] Sending track capture payload:', track);

      chrome.runtime.sendMessage({
        type: 'INGEST_TRACK',
        payload: {
          title: track.title || 'Track #' + (track.spotifyTrackId || track.youtubeMusicVideoId || track.yandexTrackId || 'Unknown'),
          artist: track.artist || (track.source === 'extension_spotify' ? 'Spotify Artist' : (track.source === 'extension_youtube_music' ? 'YouTube Music Artist' : (track.source === 'extension_vk' ? 'VK Artist' : 'Yandex Music Artist'))),
          album: track.album || (track.source === 'extension_spotify' ? 'Spotify Web Capture' : (track.source === 'extension_youtube_music' ? 'YouTube Music Capture' : (track.source === 'extension_vk' ? 'VK Music Capture' : 'Yandex Web Capture'))),
          coverUrl: track.coverUrl,
          duration: track.duration || 180,
          source: track.source || (track.spotifyTrackId ? 'extension_spotify' : (track.youtubeMusicVideoId ? 'extension_youtube_music' : 'extension_yandex')),
          sourceUrl: track.sourceUrl,
          audioStreamUrl: track.audioStreamUrl,
          yandexTrackId: track.yandexTrackId,
          spotifyTrackId: track.spotifyTrackId,
          youtubeMusicVideoId: track.youtubeMusicVideoId,
        }
      }, function (response: any) {
        pill.classList.remove('loading');

        if (response && response.success) {
          pill.classList.add('success');
          label.textContent = '✅ Saved to AuraCloud!';
          setTimeout(function () {
            pill.classList.remove('success');
            label.textContent = 'Save to AuraCloud';
          }, 3500);
        } else {
          pill.classList.add('error');
          var errMsg = (response && response.error) ? response.error : 'Upload failed';
          console.error('[AuraCloud Ingester Error]', errMsg);
          label.textContent = '❌ ' + errMsg;
          setTimeout(function () {
            pill.classList.remove('error');
            label.textContent = 'Save to AuraCloud';
          }, 4000);
        }
      });
    }, 100);
  });
}
