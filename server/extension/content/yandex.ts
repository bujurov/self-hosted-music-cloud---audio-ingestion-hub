import type { DetectedTrack } from './types.ts';

export function detectYandexTrack(track: DetectedTrack): void {
  track.source = 'extension_yandex';

  // A. Track ID from window URL (e.g. /album/123/track/456 or /track/456)
  if (!track.yandexTrackId) {
    var urlMatch = window.location.pathname.match(/\/track\/(\d+)/);
    if (urlMatch) track.yandexTrackId = urlMatch[1];
  }

  // B. Track ID from canonical link
  if (!track.yandexTrackId) {
    var canEl = document.querySelector('link[rel="canonical"]');
    if (canEl) {
      var canMatch = (canEl.getAttribute('href') || '').match(/\/track\/(\d+)/);
      if (canMatch) track.yandexTrackId = canMatch[1];
    }
  }

  // C. Track ID from active player bar links
  if (!track.yandexTrackId) {
    var playerLinks = document.querySelectorAll(
      'footer a[href*="/track/"], [class*="player" i] a[href*="/track/"], [class*="bar" i] a[href*="/track/"], [data-testid*="player"] a[href*="/track/"], .player-controls a[href*="/track/"], .sidebar__track-title a[href*="/track/"]'
    );
    for (var i = 0; i < playerLinks.length; i++) {
      var m = (playerLinks[i].getAttribute('href') || '').match(/\/track\/(\d+)/);
      if (m) {
        track.yandexTrackId = m[1];
        break;
      }
    }
  }

  // D. Track ID from currently playing row in tracklists
  if (!track.yandexTrackId) {
    var playingEl = document.querySelector(
      '.track_type_playing, .d-track_playing, [class*="playing" i], [class*="active" i], [data-is-playing="true"], [data-state="playing"]'
    );
    if (playingEl) {
      var tid = playingEl.getAttribute('data-track-id') || playingEl.getAttribute('data-id');
      if (tid && /^\d+$/.test(tid)) {
        track.yandexTrackId = tid;
      } else {
        var rowLink = playingEl.querySelector('a[href*="/track/"]');
        if (rowLink) {
          var rm = (rowLink.getAttribute('href') || '').match(/\/track\/(\d+)/);
          if (rm) track.yandexTrackId = rm[1];
        }
      }
    }
  }

  // E. Check any a[href*="/track/"] whose text matches current title
  if (!track.yandexTrackId) {
    var allTrackLinks = document.querySelectorAll('a[href*="/track/"]');
    for (var j = 0; j < allTrackLinks.length; j++) {
      var link = allTrackLinks[j];
      var href = link.getAttribute('href') || '';
      var lm = href.match(/\/track\/(\d+)/);
      if (lm) {
        if (track.title && link.textContent && link.textContent.trim().toLowerCase() === track.title.toLowerCase()) {
          track.yandexTrackId = lm[1];
          break;
        }
      }
    }
    if (!track.yandexTrackId && allTrackLinks.length > 0) {
      var firstM = (allTrackLinks[0].getAttribute('href') || '').match(/\/track\/(\d+)/);
      if (firstM) track.yandexTrackId = firstM[1];
    }
  }

  // F. Text titles fallback if not yet populated
  if (!track.title) {
    var titleEl = document.querySelector('.track__title, .sidebar__track-title, .track__name, [class*="TrackTitle" i], [data-testid*="title"]');
    if (titleEl) track.title = titleEl.textContent ? titleEl.textContent.trim() : '';
  }
  if (!track.artist) {
    var artistEl = document.querySelector('.track__artists, .sidebar__track-artists, [class*="TrackArtists" i], [data-testid*="artist"]');
    if (artistEl) track.artist = artistEl.textContent ? artistEl.textContent.trim() : '';
  }
  if (!track.coverUrl) {
    var coverEl = document.querySelector('.track-cover__image, .sidebar__track-cover, [class*="TrackCover" i] img, [data-testid*="cover"] img');
    if (coverEl) {
      var src = coverEl.getAttribute('src') || coverEl.getAttribute('data-src') || '';
      track.coverUrl = src.startsWith('//') ? 'https:' + src : src;
    }
  }
}
