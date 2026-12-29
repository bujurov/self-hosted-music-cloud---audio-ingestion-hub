import { VK_TRACK_ATTRIBUTE } from '../shared/attributes.ts';

export function syncVkTrack(): void {
  try {
    if (!window.location.hostname.includes('vk.')) return;
    var vkData: any = null;

    // 1. Inspect window.ap (VK Audio Player)
    if (typeof window.ap !== 'undefined') {
      var a: any = null;
      if (typeof window.ap.getCurrentAudio === 'function') {
        a = window.ap.getCurrentAudio();
      } else if (window.ap._currentAudio) {
        a = window.ap._currentAudio;
      }

      if (a) {
        if (Array.isArray(a)) {
          var isSnip = (a[2] || '').includes('snippet') || (a[2] || '').includes('preview');
          vkData = {
            id: a[0] ? String(a[0]) : '',
            ownerId: a[1] ? String(a[1]) : '',
            url: isSnip ? '' : (a[2] || ''),
            title: a[3] || '',
            artist: a[4] || '',
            duration: a[5] ? Number(a[5]) : 0,
            coverUrl: a[14] || '',
            isSnippet: isSnip
          };
        } else if (typeof a === 'object') {
          var isObjSnip = (a.url || '').includes('snippet') || (a.url || '').includes('preview');
          vkData = {
            id: a.id ? String(a.id) : '',
            ownerId: a.ownerId ? String(a.ownerId) : '',
            url: isObjSnip ? '' : (a.url || ''),
            title: a.title || '',
            artist: a.performer || a.artist || '',
            duration: a.duration ? Number(a.duration) : 0,
            coverUrl: a.coverUrl_p || a.coverUrl_s || a.coverUrl || '',
            isSnippet: isObjSnip
          };
        }

        // If current stream is a snippet or missing, try reloading full audio via native VK AJAX
        if (window.ajax && vkData && vkData.id && vkData.ownerId && (!vkData.url || vkData.isSnippet)) {
          try {
            window.ajax.post('al_audio.php', {
              act: 'reload_audio',
              ids: vkData.ownerId + '_' + vkData.id
            }, {
              onDone: function(data: any) {
                if (data && Array.isArray(data) && data[0]) {
                  var rTrk = Array.isArray(data[0]) ? data[0] : (data[0][0] || null);
                  if (rTrk && rTrk[2] && rTrk[2].startsWith('http') && !rTrk[2].includes('snippet')) {
                    vkData.url = rTrk[2];
                    vkData.streamUrl = rTrk[2];
                    if (rTrk[5] && Number(rTrk[5]) > 35) vkData.duration = Number(rTrk[5]);
                    document.documentElement.setAttribute(VK_TRACK_ATTRIBUTE, JSON.stringify(vkData));
                  }
                }
              }
            });
          } catch (e) {}
        }
      }

      if (window.ap._impl && window.ap._impl._currentAudioEl) {
        var aEl = window.ap._impl._currentAudioEl;
        var aSrc = aEl.currentSrc || aEl.src;
        if (aSrc && aSrc.startsWith('http')) {
          var isElSnippet = aSrc.includes('snippet') || aSrc.includes('preview') || (aEl.duration && aEl.duration <= 35);
          if (!vkData) vkData = {};
          if (!isElSnippet && aEl.duration && aEl.duration > 35) {
            vkData.streamUrl = aSrc;
            if (!vkData.duration || vkData.duration <= 30) {
              vkData.duration = Math.round(aEl.duration);
            }
          }
        }
      }
    }

    // 2. Intercepted audio stream
    if (window.__auracloud_last_audio_src) {
      var isLastSnippet = window.__auracloud_last_audio_src.includes('snippet') ||
                          window.__auracloud_last_audio_src.includes('preview') ||
                          (window.__auracloud_last_audio_duration && window.__auracloud_last_audio_duration <= 35);
      if (!isLastSnippet && window.__auracloud_last_audio_duration && window.__auracloud_last_audio_duration > 35) {
        if (!vkData) vkData = {};
        if (!vkData.streamUrl || !vkData.streamUrl.startsWith('http')) {
          vkData.streamUrl = window.__auracloud_last_audio_src;
        }
        if (!vkData.duration || vkData.duration <= 30) {
          vkData.duration = window.__auracloud_last_audio_duration;
        }
      }
    }

    if (vkData && (vkData.title || vkData.streamUrl || vkData.url)) {
      document.documentElement.setAttribute(VK_TRACK_ATTRIBUTE, JSON.stringify(vkData));
    }
  } catch (e) {}
}
