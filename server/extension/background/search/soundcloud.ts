export interface SoundCloudMatch {
  url: string;
  duration: number;
  title: string;
  artist: string;
  coverUrl: string;
}

// Global SoundCloud client resolution & full audio search engine
let cachedSoundCloudClientId = 'Pb72ranhoyt6gw7hM7TkzUItXlMWSNSo';

async function getSoundCloudClientId(): Promise<string> {
  try {
    const res = await fetch('https://soundcloud.com');
    const html = await res.text();
    const scripts = [...html.matchAll(/src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)].map(m => m[1]);
    for (const s of scripts.slice(-3)) {
      const sRes = await fetch(s);
      const sText = await sRes.text();
      const cid = sText.match(/client_id[:=]["']([a-zA-Z0-9]{32})["']/);
      if (cid && cid[1]) {
        cachedSoundCloudClientId = cid[1];
        return cid[1];
      }
    }
  } catch (e) {}
  return cachedSoundCloudClientId;
}

export async function searchSoundCloudAudio(query: string): Promise<SoundCloudMatch | null> {
  try {
    const cid = await getSoundCloudClientId();
    const cleanQ = query.replace(/[()\[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanQ) return null;
    const url = 'https://api-v2.soundcloud.com/search/tracks?q=' + encodeURIComponent(cleanQ) + '&client_id=' + cid + '&limit=5';
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.collection || !data.collection.length) return null;

    for (const track of data.collection) {
      if (!track.media || !track.media.transcodings) continue;
      const transcodings = track.media.transcodings;
      const candidates = [
        transcodings.find((t: any) => t.format && t.format.protocol === 'progressive' && t.format.mime_type && t.format.mime_type.includes('audio/mpeg')),
        transcodings.find((t: any) => t.format && t.format.protocol === 'progressive'),
        transcodings.find((t: any) => t.format && t.format.protocol === 'hls' && t.format.mime_type && t.format.mime_type.includes('audio/mpeg')),
        transcodings.find((t: any) => t.format && t.format.protocol === 'hls')
      ].filter(Boolean);

      for (const cand of candidates) {
        try {
          const streamRes = await fetch(cand.url + '?client_id=' + cid);
          if (streamRes.ok) {
            const streamData = await streamRes.json();
            if (streamData.url) {
              return {
                url: streamData.url,
                duration: track.duration ? Math.round(track.duration / 1000) : 0,
                title: track.title,
                artist: track.user ? (track.user.username || track.user.full_name) : '',
                coverUrl: track.artwork_url || ''
              };
            }
          }
        } catch (e) {}
      }
    }
  } catch (err: any) {
    console.warn('[AuraCloud Engine] SoundCloud search error:', err.message);
  }
  return null;
}
