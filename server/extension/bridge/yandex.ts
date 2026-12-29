import { YANDEX_TRACK_ATTRIBUTE } from '../shared/attributes.ts';

export function syncYandexTrack(): void {
  try {
    if (typeof window.externalAPI !== 'undefined' && typeof window.externalAPI.getCurrentTrack === 'function') {
      var cur = window.externalAPI.getCurrentTrack();
      if (cur && (cur.id || cur.title)) {
        var payload = {
          id: cur.id ? String(cur.id) : '',
          title: cur.title || '',
          artist: (cur.artists && cur.artists.length) ? cur.artists.map(function(a: any) { return a.name; }).join(', ') : '',
          album: cur.album ? cur.album.title : '',
          coverUrl: (cur.album && cur.album.cover) ? 'https://' + cur.album.cover.replace('%%', '400x400') : '',
          duration: cur.duration ? Math.round(cur.duration) : 0,
        };
        document.documentElement.setAttribute(YANDEX_TRACK_ATTRIBUTE, JSON.stringify(payload));
      }
    }
  } catch (e) {}
}

export function subscribeYandexEvents(): void {
  try {
    if (typeof window.externalAPI !== 'undefined') {
      window.externalAPI.on(window.externalAPI.EVENT_TRACK, syncYandexTrack);
      window.externalAPI.on(window.externalAPI.EVENT_STATE, syncYandexTrack);
    }
  } catch (e) {}
}
