import { subscribeYandexEvents, syncYandexTrack } from './yandex.ts';
import { syncVkTrack } from './vk.ts';

// AuraCloud Page World Bridge (Runs in MAIN world with direct access to window.externalAPI & window.ap)
var hostname = window.location.hostname;
var canInspectAudioElement = hostname.includes('yandex.') || hostname.includes('vk.');

// Hook HTMLAudioElement.prototype.play to capture direct streams
try {
  if (canInspectAudioElement) {
    var origPlay = HTMLAudioElement.prototype.play as any;
    HTMLAudioElement.prototype.play = function (this: HTMLAudioElement) {
      var s = this.currentSrc || this.src;
      if (s && s.startsWith('http')) {
        window.__auracloud_last_audio_src = s;
        if (this.duration && !isNaN(this.duration)) {
          window.__auracloud_last_audio_duration = Math.round(this.duration);
        }
      }
      setTimeout(syncVkTrack, 80);
      return origPlay.apply(this, arguments);
    };
  }
} catch (e) {}

subscribeYandexEvents();

setInterval(function () {
  syncYandexTrack();
  syncVkTrack();
}, 1000);

syncYandexTrack();
syncVkTrack();

window.addEventListener('AURACLOUD_FORCE_SYNC', function () {
  syncYandexTrack();
  syncVkTrack();
});
