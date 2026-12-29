import type { DetectedTrack } from './types.ts';
import { brandIcon } from './ui.ts';

export function detectSpotifyTrack(track: DetectedTrack): void {
  track.source = 'extension_spotify';

  var state = getSpotifyInitialState();

  // A. Check bottom player bar (when track is currently playing or loaded)
  var playerBar = document.querySelector('[data-testid="now-playing-bar"], [data-testid="now-playing-widget"], footer');
  var pbTrackLink = playerBar ? playerBar.querySelector('a[href*="/track/"], [data-testid="context-item-link"]') : null;
  var pbHref = pbTrackLink ? (pbTrackLink.getAttribute('href') || '') : '';
  var pbMatch = pbHref.match(new RegExp('/track/([a-zA-Z0-9]+)'));

  if (pbMatch) {
    track.spotifyTrackId = pbMatch[1];
    var pbTitle = playerBar.querySelector('[data-testid="context-item-info-title"] a, [data-testid="context-item-link"]');
    if (pbTitle && pbTitle.textContent) track.title = pbTitle.textContent.trim();
    var pbArtist = playerBar.querySelector('[data-testid="context-item-info-artist"] a, [data-testid="track-info-artists"]');
    if (pbArtist && pbArtist.textContent) track.artist = pbArtist.textContent.trim();
    var pbCover = playerBar.querySelector('img[data-testid="cover-art-image"]');
    if (pbCover) track.coverUrl = pbCover.getAttribute('src') || '';
  }

  // B. MediaSession fallback
  if ((!track.title || !track.artist) && navigator.mediaSession && navigator.mediaSession.metadata) {
    var meta = navigator.mediaSession.metadata;
    if (meta.title && !track.title) track.title = meta.title;
    if (meta.artist && !track.artist) track.artist = meta.artist;
    if (meta.album && !track.album) track.album = meta.album;
    if (meta.artwork && meta.artwork.length > 0 && !track.coverUrl) {
      track.coverUrl = meta.artwork[meta.artwork.length - 1].src;
    }
  }

  // C. Look up details in initialState for active track
  if (track.spotifyTrackId && state) {
    var sData = getSpotifyDataFromEntities(state, track.spotifyTrackId);
    if (sData) {
      if (!track.title) track.title = sData.title;
      if (!track.artist) track.artist = sData.artist;
      if (!track.album) track.album = sData.album;
      if (!track.coverUrl) track.coverUrl = sData.coverUrl;
      if (!track.duration) track.duration = sData.duration;
    }
  }

  // D. If not playing, check if on a track, album, or playlist page
  if (!track.title || !track.spotifyTrackId) {
    var path = window.location.pathname;

    // Single track page: /track/4ANiXNtcLEPQao9t02qEJy
    var tm = path.match(new RegExp('/track/([a-zA-Z0-9]+)'));
    if (tm) {
      track.spotifyTrackId = tm[1];
      if (state) {
        var stData = getSpotifyDataFromEntities(state, track.spotifyTrackId);
        if (stData) {
          track.title = stData.title;
          track.artist = stData.artist;
          track.album = stData.album;
          track.coverUrl = stData.coverUrl;
          track.duration = stData.duration;
        }
      }
    }
    // Album or Playlist page: /album/0XcZTfFIXZOCdYoiqESnCJ
    else if (path.includes('/album/') || path.includes('/playlist/')) {
      // Check selected row or first row
      var selRow = document.querySelector('[data-testid="tracklist-row"][aria-selected="true"]') || document.querySelector('[data-testid="tracklist-row"]');
      if (selRow) {
        var rLink = selRow.querySelector('a[href*="/track/"]');
        var rm = rLink ? (rLink.getAttribute('href') || '').match(new RegExp('/track/([a-zA-Z0-9]+)')) : null;
        if (rm) track.spotifyTrackId = rm[1];
      }

      // Fetch from initialState
      if (state) {
        var albData = getSpotifyDataFromEntities(state, track.spotifyTrackId);
        if (albData) {
          if (!track.title) track.title = albData.title;
          if (!track.artist) track.artist = albData.artist;
          if (!track.album) track.album = albData.album;
          if (!track.coverUrl) track.coverUrl = albData.coverUrl;
          if (!track.duration) track.duration = albData.duration;
          if (!track.spotifyTrackId) track.spotifyTrackId = albData.id;
        }
      }

      // Fallback to DOM elements on the page
      if (!track.title && selRow) {
        var rTitle = selRow.querySelector('a[href*="/track/"] div, [data-testid="internal-track-link"] div, div[dir="auto"]');
        if (rTitle && rTitle.textContent) track.title = rTitle.textContent.trim();
      }
      if (!track.album) {
        var h1 = document.querySelector('h1[data-encore-id="text"], [data-testid="entityTitle"] h1, h1');
        if (h1 && h1.textContent) track.album = h1.textContent.trim();
      }
      if (!track.artist) {
        var art = document.querySelector('a[data-testid="creator-link"], header a[href*="/artist/"]');
        if (art && art.textContent) track.artist = art.textContent.trim();
      }
      if (!track.coverUrl) {
        var img = document.querySelector('img[data-testid="entity-image"], header img');
        if (img) track.coverUrl = img.getAttribute('src') || '';
      }
    }
  }
}

interface SpotifyEntityData {
  id: string;
  title: string;
  artist: string;
  album: string;
  coverUrl: string;
  duration: number;
  audioStreamUrl: string;
}

// Parse Spotify initialState script tag
function getSpotifyInitialState(): any | null {
  try {
    var el = document.getElementById('initialState');
    if (!el || !el.textContent) return null;
    var raw = el.textContent.trim();
    var jsonStr = atob(raw);
    return JSON.parse(jsonStr);
  } catch (e) {
    return null;
  }
}

// Extract track, album, artist, preview data from Spotify initialState
function getSpotifyDataFromEntities(state: any, targetId?: string): SpotifyEntityData | null {
  if (!state || !state.entities || !state.entities.items) return null;
  var items = state.entities.items;

  // 1. Direct track lookup by ID
  if (targetId) {
    var trackKey = 'spotify:track:' + targetId;
    var trk = items[trackKey];
    if (trk) {
      var artistName = '';
      if (trk.firstArtist && trk.firstArtist.profile) {
        artistName = trk.firstArtist.profile.name;
        if (trk.otherArtists && trk.otherArtists.length) {
          artistName += ', ' + trk.otherArtists.map(function (a: any) { return a.profile ? a.profile.name : a.name; }).join(', ');
        }
      } else if (trk.artists && trk.artists.items) {
        artistName = trk.artists.items.map(function (a: any) { return a.profile ? a.profile.name : a.name; }).join(', ');
      }
      var cov = '';
      if (trk.albumOfTrack && trk.albumOfTrack.coverArt && trk.albumOfTrack.coverArt.sources) {
        var srcArr = trk.albumOfTrack.coverArt.sources;
        cov = srcArr[srcArr.length - 1] ? srcArr[srcArr.length - 1].url : '';
      }
      return {
        id: targetId,
        title: trk.name || '',
        artist: artistName,
        album: (trk.albumOfTrack && trk.albumOfTrack.name) ? trk.albumOfTrack.name : '',
        coverUrl: cov,
        duration: trk.duration && trk.duration.totalMilliseconds ? Math.round(trk.duration.totalMilliseconds / 1000) : 0,
        audioStreamUrl: '' // Do not propagate 30s preview URL as audio stream
      };
    }
  }

  // 2. Lookup by album
  for (var k in items) {
    if (k.startsWith('spotify:album:')) {
      var alb = items[k];
      var albName = alb.name || '';
      var albArtist = (alb.artists && alb.artists.items) ? alb.artists.items.map(function (a: any) { return a.profile ? a.profile.name : a.name; }).join(', ') : '';
      var albCover = '';
      if (alb.coverArt && alb.coverArt.sources) {
        var sArr = alb.coverArt.sources;
        albCover = sArr[sArr.length - 1] ? sArr[sArr.length - 1].url : '';
      }

      var trkList = (alb.tracksV2 && alb.tracksV2.items) ? alb.tracksV2.items : ((alb.tracks && alb.tracks.items) ? alb.tracks.items : []);
      if (trkList.length > 0) {
        if (targetId) {
          for (var ti = 0; ti < trkList.length; ti++) {
            var itemTrk = trkList[ti].track || trkList[ti];
            var tid = itemTrk.id || (itemTrk.uri ? itemTrk.uri.replace('spotify:track:', '') : '');
            if (tid === targetId) {
              var art = (itemTrk.artists && itemTrk.artists.items) ? itemTrk.artists.items.map(function (a: any) { return a.profile ? a.profile.name : a.name; }).join(', ') : albArtist;
              return {
                id: tid,
                title: itemTrk.name || '',
                artist: art,
                album: albName,
                coverUrl: albCover,
                duration: (itemTrk.duration && itemTrk.duration.totalMilliseconds) ? Math.round(itemTrk.duration.totalMilliseconds / 1000) : 0,
                audioStreamUrl: '' // Do not propagate 30s preview URL as audio stream
              };
            }
          }
        } else {
          var fTrk = trkList[0].track || trkList[0];
          var fId = fTrk.id || (fTrk.uri ? fTrk.uri.replace('spotify:track:', '') : '');
          var fArt = (fTrk.artists && fTrk.artists.items) ? fTrk.artists.items.map(function (a: any) { return a.profile ? a.profile.name : a.name; }).join(', ') : albArtist;
          return {
            id: fId,
            title: fTrk.name || '',
            artist: fArt,
            album: albName,
            coverUrl: albCover,
            duration: (fTrk.duration && fTrk.duration.totalMilliseconds) ? Math.round(fTrk.duration.totalMilliseconds / 1000) : 0,
            audioStreamUrl: '' // Do not propagate 30s preview URL as audio stream
          };
        }
      }
    }
  }
  return null;
}

// In-row direct download button for Spotify album and playlist rows
export function injectSpotifyRowButtons(): void {
  if (!window.location.hostname.includes('spotify.com')) return;
  var rows = document.querySelectorAll('[data-testid="tracklist-row"]');
  if (!rows || rows.length === 0) return;

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (row.querySelector('.auracloud-row-dl-btn')) continue;

    var rowLink = row.querySelector('a[href*="/track/"]');
    var href = rowLink ? (rowLink.getAttribute('href') || '') : '';
    var m = href.match(new RegExp('/track/([a-zA-Z0-9]+)'));
    var trackId = m ? m[1] : '';

    var rowTitleEl = row.querySelector('a[href*="/track/"] div, [data-testid="internal-track-link"] div, div[dir="auto"]');
    var rowTitle = rowTitleEl && rowTitleEl.textContent ? rowTitleEl.textContent.trim() : ('Track ' + (i + 1));

    var btn = document.createElement('button');
    btn.className = 'auracloud-row-dl-btn';
    btn.setAttribute('title', 'Save “' + rowTitle + '” to AuraCloud');
    btn.innerHTML = brandIcon;
    btn.setAttribute('data-track-id', trackId);

    var targetCell = row.querySelector<HTMLElement>('div[data-encore-id="text"]:last-child') || (row.lastElementChild as HTMLElement | null);
    if (targetCell) {
      targetCell.style.display = 'inline-flex';
      targetCell.style.alignItems = 'center';
      targetCell.appendChild(btn);
    } else {
      row.appendChild(btn);
    }

    btn.addEventListener('click', (function (r: Element, b: HTMLButtonElement, tid: string, title: string) {
      return function (e: Event) {
        e.stopPropagation();
        e.preventDefault();
        captureSpotifyRow(r, b, tid, title);
      };
    })(row, btn, trackId, rowTitle));
  }
}

function captureSpotifyRow(row: Element, btn: HTMLButtonElement, trackId: string, title: string): void {
  var state = getSpotifyInitialState();
  var entityData = trackId ? getSpotifyDataFromEntities(state, trackId) : null;

  var artist = (entityData && entityData.artist) ? entityData.artist : '';
  if (!artist) {
    var artEl = row.querySelector('a[href*="/artist/"], span a');
    if (artEl && artEl.textContent) artist = artEl.textContent.trim();
    if (!artist) {
      var hdrArt = document.querySelector('a[data-testid="creator-link"], header a[href*="/artist/"]');
      if (hdrArt && hdrArt.textContent) artist = hdrArt.textContent.trim();
    }
  }

  var album = (entityData && entityData.album) ? entityData.album : '';
  if (!album) {
    var hdrAlb = document.querySelector('h1[data-encore-id="text"], [data-testid="entityTitle"] h1, h1');
    if (hdrAlb && hdrAlb.textContent) album = hdrAlb.textContent.trim();
  }

  var coverUrl = (entityData && entityData.coverUrl) ? entityData.coverUrl : '';
  if (!coverUrl) {
    var hdrImg = document.querySelector('img[data-testid="entity-image"], header img');
    if (hdrImg) coverUrl = hdrImg.getAttribute('src') || '';
  }

  var duration = (entityData && entityData.duration) ? entityData.duration : 0;

  btn.classList.remove('success', 'error');
  btn.classList.add('loading');
  btn.innerHTML = '⏳';

  var pill = document.getElementById('auracloud-quick-pill');
  var label = pill ? pill.querySelector('.auracloud-label') : null;
  if (pill && label) {
    pill.classList.add('loading');
    label.textContent = '⬇️ Downloading: ' + title + '...';
  }

  chrome.runtime.sendMessage({
    type: 'INGEST_TRACK',
    payload: {
      title: title,
      artist: artist || 'Spotify Artist',
      album: album || 'Spotify Web Capture',
      coverUrl: coverUrl,
      duration: duration || 180,
      source: 'extension_spotify',
      sourceUrl: window.location.href,
      spotifyTrackId: trackId,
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
        label.textContent = '❌ ' + errMsg;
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
