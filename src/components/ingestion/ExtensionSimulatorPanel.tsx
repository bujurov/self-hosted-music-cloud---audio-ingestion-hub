import React from 'react';
import { Terminal, RefreshCw, Send, Radio, Info, CheckCircle2 } from 'lucide-react';
interface ExtensionSimulatorPanelProps {
  activeTab: 'simulator' | 'guide' | 'code'; simSource: 'extension_yandex' | 'extension_vk' | 'extension_spotify';
  simTitle: string; simArtist: string; simAlbum: string; simDuration: number; simCover: string;
  simIncludeAudio: boolean; simLoading: boolean; simResponse: any;
  presets: Array<{ source: 'extension_yandex' | 'extension_vk' | 'extension_spotify'; title: string; artist: string; album: string; duration: number; cover: string }>;
  applyPreset: (preset: ExtensionSimulatorPanelProps['presets'][number]) => void;
  onTitleChange: (value: string) => void; onArtistChange: (value: string) => void; onAlbumChange: (value: string) => void;
  onDurationChange: (value: number) => void; onCoverChange: (value: string) => void;
  onSourceChange: (value: ExtensionSimulatorPanelProps['simSource']) => void; onIncludeAudioChange: (value: boolean) => void;
  onSubmit: (event: React.FormEvent) => void;
}
export function ExtensionSimulatorPanel(props: ExtensionSimulatorPanelProps) {
  const { activeTab, simSource, simTitle, simArtist, simAlbum, simDuration, simCover, simIncludeAudio, simLoading, simResponse, presets, applyPreset, onSourceChange, onTitleChange, onArtistChange, onAlbumChange, onDurationChange, onCoverChange, onIncludeAudioChange, onSubmit } = props;
  return (
    <>
      {activeTab === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#18181b] p-6 rounded-xl border border-[#27272a] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#fafafa]">Интерактивный симулятор захвата</h3>
                <p className="text-xs text-[#a1a1aa]">
                  Проверьте работу API инжеста без установленного расширения прямо из интерфейса
                </p>
              </div>
            </div>

            {/* Quick Presets */}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#52525b] block mb-1.5">
                Быстрые тестовые треки:
              </span>
              <div className="flex flex-wrap gap-2">
                {presets.map((p) => (
                  <button
                    key={p.title}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className="text-[11px] px-2.5 py-1 rounded bg-[#09090b] border border-[#27272a] text-[#a1a1aa] hover:text-[#fafafa] hover:border-[#f27d26] transition-colors"
                  >
                    {p.title}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={onSubmit} className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                  Платформа-источник
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'extension_yandex', label: 'Яндекс Музыка' },
                    { id: 'extension_vk', label: 'ВКонтакте (VK)' },
                    { id: 'extension_spotify', label: 'Spotify Web' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSourceChange(s.id as ExtensionSimulatorPanelProps['simSource'])}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                        simSource === s.id
                          ? 'bg-[#f27d26] text-white border-[#f27d26]'
                          : 'bg-[#09090b] text-[#a1a1aa] border-[#27272a] hover:text-[#fafafa]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                    Название трека (Title)
                  </label>
                  <input
                    type="text"
                    value={simTitle}
                    onChange={(e) => onTitleChange(e.target.value)}
                    className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                    Исполнитель (Artist)
                  </label>
                  <input
                    type="text"
                    value={simArtist}
                    onChange={(e) => onArtistChange(e.target.value)}
                    className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                    Альбом (Album)
                  </label>
                  <input
                    type="text"
                    value={simAlbum}
                    onChange={(e) => onAlbumChange(e.target.value)}
                    className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                    Длительность (сек)
                  </label>
                  <input
                    type="number"
                    value={simDuration}
                    onChange={(e) => onDurationChange(parseInt(e.target.value) || 0)}
                    className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b] mb-1">
                  Ссылка на обложку (Cover URL)
                </label>
                <input
                  type="text"
                  value={simCover}
                  onChange={(e) => onCoverChange(e.target.value)}
                  className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#fafafa] focus:outline-none focus:border-[#f27d26]"
                />
              </div>

              <div className="flex items-center gap-2.5 p-3 bg-[#09090b] rounded-lg border border-[#27272a]">
                <input
                  type="checkbox"
                  id="simIncludeAudio"
                  checked={simIncludeAudio}
                  onChange={(e) => onIncludeAudioChange(e.target.checked)}
                  className="w-4 h-4 rounded border-[#3f3f46] text-[#f27d26] focus:ring-[#f27d26] cursor-pointer"
                />
                <label htmlFor="simIncludeAudio" className="text-xs text-[#a1a1aa] cursor-pointer select-none">
                  Передавать реальный аудиопоток <span className="text-[#71717a] block text-[11px]">(снимите флажок, чтобы проверить строгий отказ сервера и ошибку 400 без заглушек)</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={simLoading}
                className="w-full py-2.5 rounded-md bg-[#f27d26] hover:bg-[#d96c1d] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50"
              >
                {simLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Отправка в облако...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Запустить тестовый инжест в фонотеку</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Response Inspector */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#18181b] p-5 rounded-xl border border-[#27272a] space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#fafafa] flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#f27d26]" />
                Инспектор ответа API
              </h4>
              <p className="text-xs text-[#a1a1aa]">
                Отображает ответ сервера и статус создания аудиофайла в облачном хранилище
              </p>

              {simResponse ? (
                <pre className="bg-[#09090b] p-3 rounded-lg border border-[#27272a] text-[11px] font-mono text-[#a1a1aa] overflow-x-auto max-h-60">
                  {JSON.stringify(simResponse, null, 2)}
                </pre>
              ) : (
                <div className="bg-[#09090b] p-8 rounded-lg border border-[#27272a] text-center text-xs text-[#52525b]">
                  Запустите тест слева, чтобы увидеть лог ответа сервера
                </div>
              )}
            </div>

            <div className="bg-[#18181b] p-5 rounded-xl border border-[#27272a] space-y-2">
              <h4 className="text-xs font-bold text-[#fafafa]">Архитектура расширения</h4>
              <ul className="text-xs text-[#a1a1aa] space-y-1.5 list-disc list-inside">
                <li><strong className="text-white">Сценарий A (VK, Яндекс):</strong> Перехват URL аудиопотока и ID3-тегов через DOM и MediaSession API.</li>
                <li><strong className="text-white">Сценарий B (Spotify Web):</strong> Использование <code className="text-[#f27d26]">chrome.tabCapture</code> для захвата потока в реальном времени.</li>
                <li><strong className="text-white">Безопасность:</strong> Авторизация по Bearer-токену на каждый запрос.</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </>
  );
}