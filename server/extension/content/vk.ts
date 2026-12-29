import type { DetectedTrack } from './types.ts';
import { brandIcon } from './ui.ts';

export function detectVkTrack(track: DetectedTrack): void {
  track.source = 'extension_vk';

  // A. Check active/playing row in explore charts, playlists, my music
  var activeRow = document.querySelector(
    '.audio_row_current, .audio_row_playing, [class*="audio_row_current"], [class*="AudioRow_current"], [class*="audio_row__playing"], .audio_row[class*="playing"]'
  );
  if (activeRow) {
    var dAudio = activeRow.getAttribute('data-audio');
    if (dAudio) {
      try {
        var aData = JSON.parse(dAudio);
        if (Array.isArray(aData)) {
          if (aData[0]) track.vkAudioId = String(aData[0]);
          if (aData[1]) track.vkOwnerId = String(aData[1]);
          if (aData[3] && !track.title) track.title = aData[3];
          if (aData[4] && !track.artist) track.artist = aData[4];
          if (aData[5] && !track.duration) track.duration = Number(aData[5]);
          var isSnippetTrack = aData[2] && (aData[2].includes('snippet') || aData[2].includes('preview'));
          if (aData[2] && aData[2].startsWith('http') && !isSnippetTrack && !track.audioStreamUrl) {
            track.audioStreamUrl = aData[2];
          }
          if (aData[14] && !track.coverUrl) track.coverUrl = aData[14];
        }
      } catch (e) {}
    }
    if (!track.title) {
      var tEl = activeRow.querySelector('.audio_row__title_inner, [class*="AudioRow__title"]');
      if (tEl) track.title = tEl.textContent ? tEl.textContent.trim() : '';
    }
    if (!track.artist) {
      var aEl = activeRow.querySelector('.audio_row__performers, [class*="AudioRow__artists"]');
      if (aEl) track.artist = aEl.textContent ? aEl.textContent.trim() : '';
    }
    if (!track.coverUrl) {
      var cEl = activeRow.querySelector('.audio_row__cover, [class*="AudioRow__cover"] img, img');
      if (cEl) track.coverUrl = cEl.getAttribute('src') || '';
    }
  }

  // B. Check top/floating audio player bar
  var vkTopTitle = document.querySelector('.top_audio_player_title, [class*="TopAudioPlayer__title"]');
  var vkTopArtist = document.querySelector('.top_audio_player_artist, [class*="TopAudioPlayer__artists"]');
  if (vkTopTitle && !track.title) track.title = vkTopTitle.textContent ? vkTopTitle.textContent.trim() : '';
  if (vkTopArtist && !track.artist) track.artist = vkTopArtist.textContent ? vkTopArtist.textContent.trim() : '';
  var vkCover = document.querySelector('.top_audio_player_cover, [class*="TopAudioPlayer__cover"] img');
  if (vkCover && !track.coverUrl) track.coverUrl = vkCover.getAttribute('src') || '';

  // C. Fallback: if user clicked on a chart/playlist page without active player
  if (!track.title) {
    var firstRow = document.querySelector('.audio_row, [class*="AudioRow__root"]');
    if (firstRow) {
      var fTitle = firstRow.querySelector('.audio_row__title_inner, [class*="AudioRow__title"]');
      var fArtist = firstRow.querySelector('.audio_row__performers, [class*="AudioRow__artists"]');
      if (fTitle) track.title = fTitle.textContent ? fTitle.textContent.trim() : '';
      if (fArtist) track.artist = fArtist.textContent ? fArtist.textContent.trim() : '';
    }
  }
}

// In-row direct download button for VKontakte tracks (chart, explore, playlists)
export function injectVkRowButtons(): void {
  if (!window.location.hostname.includes('vk.')) return;
  var rows = document.querySelectorAll('.audio_row, [class*="AudioRow__root"], [class*="audio_row"]');
  if (!rows || rows.length === 0) return;

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (row.querySelector('.auracloud-row-dl-btn')) continue;

    var titleEl = row.querySelector('.audio_row__title_inner, [class*="AudioRow__title"]');
    var title = titleEl && titleEl.textContent ? titleEl.textContent.trim() : '';
    var artistEl = row.querySelector('.audio_row__performers, [class*="AudioRow__artists"]');
    var artist = artistEl && artistEl.textContent ? artistEl.textContent.trim() : '';

    var btn = document.createElement('button');
    btn.className = 'auracloud-row-dl-btn';
    btn.setAttribute('title', 'Save “' + (title || 'track') + '” to AuraCloud');
    btn.innerHTML = brandIcon;

    var actions = row.querySelector('.audio_row__actions, [class*="AudioRow__actions"]');
    if (actions) {
      actions.appendChild(btn);
    } else {
      row.appendChild(btn);
    }

    btn.addEventListener('click', (function (r: Element, b: HTMLButtonElement, t: string, a: string) {
      return function (e: Event) {
        e.stopPropagation();
        e.preventDefault();
        captureVkRow(r, b, t, a);
      };
    })(row, btn, title, artist));
  }
}

function captureVkRow(row: Element, btn: HTMLButtonElement, title: string, artist: string): void {
  btn.classList.remove('success', 'error');
  btn.classList.add('loading');
  btn.innerHTML = '⏳';

  var streamUrl = '';
  var duration = 0;
  var coverUrl = '';

  var dAudio = row.getAttribute('data-audio');
  if (dAudio) {
    try {
      var aData = JSON.parse(dAudio);
      if (Array.isArray(aData)) {
        if (aData[3] && !title) title = aData[3];
        if (aData[4] && !artist) artist = aData[4];
        if (aData[5]) duration = Number(aData[5]);
        if (aData[2] && aData[2].startsWith('http')) streamUrl = aData[2];
        if (aData[14]) coverUrl = aData[14];
      }
    } catch (e) {}
  }

  var coverEl = row.querySelector('.audio_row__cover, [class*="AudioRow__cover"] img, img');
  if (coverEl && !coverUrl) coverUrl = coverEl.getAttribute('src') || '';

  var pill = document.getElementById('auracloud-quick-pill');
  var label = pill ? pill.querySelector('.auracloud-label') : null;
  if (pill && label) {
    pill.classList.add('loading');
    label.textContent = '⬇️ Downloading: ' + (title || 'VK') + '...';
  }

  chrome.runtime.sendMessage({
    type: 'INGEST_TRACK',
    payload: {
      title: title || 'VK Track',
      artist: artist || 'VK Artist',
      album: 'VK Music',
      coverUrl: coverUrl,
      duration: duration || 180,
      source: 'extension_vk',
      sourceUrl: window.location.href,
      audioStreamUrl: streamUrl
    }
  }, function (res: any) {
    btn.classList.remove('loading');
    if (pill) pill.classList.remove('loading');

    if (res && res.success) {
      btn.classList.add('success');
      btn.innerHTML = '✅';
      if (pill && label) {
        pill.classList.add('success');
        label.textContent = '✅ Saved to AuraCloud!';
        setTimeout(function () {
          pill.classList.remove('success');
          label.textContent = 'Save to AuraCloud';
        }, 3500);
      }
      setTimeout(function () {
        btn.classList.remove('success');
        btn.innerHTML = brandIcon;
      }, 5000);
    } else {
      btn.classList.add('error');
      btn.innerHTML = '❌';
      var errMsg = (res && res.error) ? res.error : 'Upload failed';
      console.error('[AuraCloud Ingester Error]', errMsg);
      if (pill && label) {
        pill.classList.add('error');
        label.textContent = '❌ Error';
        setTimeout(function () {
          pill.classList.remove('error');
          label.textContent = 'Save to AuraCloud';
        }, 3500);
      }
      setTimeout(function () {
        btn.classList.remove('error');
        btn.innerHTML = brandIcon;
      }, 4000);
    }
  });
}
